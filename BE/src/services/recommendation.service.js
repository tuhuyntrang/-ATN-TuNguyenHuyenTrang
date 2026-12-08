import { Op } from 'sequelize';
import {
  INTERACTION_WEIGHTS,
  RECOMMENDATION_WEIGHTS,
} from '../config/app.config.js';
import AppError from '../utils/appError.js';
import {
  Product,
  Category,
  Season,
  UserInteraction,
} from '../models/index.js';

const toArray = (val) => (Array.isArray(val) ? val : []);

const jaccardSimilarity = (arrA, arrB) => {
  const setA = new Set(toArray(arrA).map((s) => String(s).toLowerCase()));
  const setB = new Set(toArray(arrB).map((s) => String(s).toLowerCase()));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

const getActiveSeasonTypes = async (explicitSeason) => {
  if (explicitSeason) return [explicitSeason];

  const activeSeasons = await Season.findAll({
    where: { status: 'active' },
    attributes: ['season_type'],
    raw: true,
  });

  if (activeSeasons.length > 0) {
    return [...new Set(activeSeasons.map((s) => s.season_type))];
  }

  // Fallback based on current month in Vietnam climate
  const month = new Date().getMonth() + 1;
  if (month >= 2 && month <= 4) return ['xuan', 'dong_xuan'];
  if (month >= 5 && month <= 7) return ['ha', 'he_thu'];
  if (month >= 8 && month <= 10) return ['thu', 'he_thu'];
  return ['dong', 'dong_xuan'];
};

export const trackInteraction = async ({
  userId = null,
  sessionId = null,
  product_id,
  interaction_type,
  metadata = {},
}) => {
  const product = await Product.findByPk(product_id);
  if (!product) {
    throw new AppError('Sản phẩm không tồn tại', 404, 'PRODUCT_NOT_FOUND');
  }

  const weight = INTERACTION_WEIGHTS[interaction_type] || 1.0;

  return UserInteraction.create({
    user_id: userId,
    session_id: sessionId || null,
    product_id,
    interaction_type,
    weight,
    metadata,
  });
};

export const getRecommendations = async ({
  userId = null,
  sessionId = null,
  limit = 8,
  season = null,
  category_id = null,
}) => {
  const activeSeasons = await getActiveSeasonTypes(season);

  const productWhere = {
    is_active: true,
    stock_quantity: { [Op.gt]: 0 },
  };
  if (category_id) {
    productWhere.category_id = category_id;
  }

  const candidateProducts = await Product.findAll({
    where: productWhere,
    include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
  });

  if (candidateProducts.length === 0) {
    return {
      strategy: 'empty_inventory',
      active_seasons: activeSeasons,
      items: [],
    };
  }

  // Load recent user/session interaction history (60 days)
  let interactions = [];
  if (userId || sessionId) {
    const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const interactionWhere = {
      created_at: { [Op.gte]: cutoff },
    };
    if (userId) {
      interactionWhere.user_id = userId;
    } else {
      interactionWhere.session_id = sessionId;
    }

    interactions = await UserInteraction.findAll({
      where: interactionWhere,
      include: [{ model: Product, as: 'product' }],
      order: [['created_at', 'DESC']],
      limit: 200,
    });
  }

  const maxSold = Math.max(...candidateProducts.map((p) => Number(p.sold_count) || 0), 1);
  const maxViews = Math.max(...candidateProducts.map((p) => Number(p.view_count) || 0), 1);
  const maxStock = Math.max(...candidateProducts.map((p) => Number(p.stock_quantity) || 0), 1);

  const hasHistory = interactions.length > 0;

  // Build user preference profile if history exists
  const directProductAffinity = new Map();
  const categoryAffinity = new Map();
  const tagAffinity = new Map();
  let organicWeightSum = 0;
  let totalAffinityWeight = 0;
  let weightedPriceSum = 0;
  const interactedProductList = [];

  if (hasHistory) {
    const nowMs = Date.now();
    for (const inter of interactions) {
      if (!inter.product) continue;
      const daysAgo = Math.max(0, (nowMs - new Date(inter.created_at).getTime()) / (24 * 60 * 60 * 1000));
      const decay = Math.exp(-daysAgo / 30);
      const effectiveWeight = Number(inter.weight || 1) * decay;

      directProductAffinity.set(
        inter.product_id,
        (directProductAffinity.get(inter.product_id) || 0) + effectiveWeight
      );
      categoryAffinity.set(
        inter.product.category_id,
        (categoryAffinity.get(inter.product.category_id) || 0) + effectiveWeight
      );

      for (const tag of toArray(inter.product.tags)) {
        const key = String(tag).toLowerCase();
        tagAffinity.set(key, (tagAffinity.get(key) || 0) + effectiveWeight);
      }

      if (inter.product.is_organic) {
        organicWeightSum += effectiveWeight;
      }
      weightedPriceSum += Number(inter.product.price) * effectiveWeight;
      totalAffinityWeight += effectiveWeight;
      interactedProductList.push({ product: inter.product, weight: effectiveWeight });
    }
  }

  const maxDirectAff = Math.max(...directProductAffinity.values(), 1);
  const maxCategoryAff = Math.max(...categoryAffinity.values(), 1);
  const maxTagAff = Math.max(...tagAffinity.values(), 1);
  const avgPreferredPrice = totalAffinityWeight > 0 ? weightedPriceSum / totalAffinityWeight : 0;
  const prefersOrganic = totalAffinityWeight > 0 && organicWeightSum / totalAffinityWeight >= 0.45;

  const scored = candidateProducts.map((product) => {
    const pSeasonTags = toArray(product.season_tags);
    const pTags = toArray(product.tags);
    const reasons = [];

    // 1. Season score
    const exactSeasonMatch = pSeasonTags.some((s) => activeSeasons.includes(s));
    const yearRoundMatch = pSeasonTags.includes('quanh_nam');
    const seasonScore = exactSeasonMatch ? 1.0 : yearRoundMatch ? 0.72 : 0.25;
    if (exactSeasonMatch) {
      reasons.push('Đúng mùa vụ đang thu hoạch');
    } else if (yearRoundMatch) {
      reasons.push('Sản phẩm tươi ngon quanh năm');
    }

    // 2. Stock score (healthy inventory preferred)
    const stockRatio = Number(product.stock_quantity) / Math.max(Number(product.min_stock_threshold) || 10, 1);
    const stockScore = Math.min(1.0, 0.4 + 0.35 * Math.min(stockRatio, 2) / 2 + 0.25 * (Number(product.stock_quantity) / maxStock));
    if (product.stock_quantity > product.min_stock_threshold) {
      reasons.push(`Tồn kho dồi dào (${product.stock_quantity} ${product.unit})`);
    }

    // 3. Popularity score
    const soldNorm = (Number(product.sold_count) || 0) / maxSold;
    const viewNorm = (Number(product.view_count) || 0) / maxViews;
    const ratingNorm = (Number(product.rating_avg) || 4.0) / 5.0;
    const popularityScore = 0.5 * soldNorm + 0.3 * ratingNorm + 0.2 * viewNorm;
    if (soldNorm >= 0.55 || Number(product.rating_avg) >= 4.5) {
      reasons.push('Được nhiều khách hàng yêu thích và đánh giá cao');
    }

    let historyScore = 0;
    let contentScore = 0;
    let finalScore = 0;

    if (hasHistory) {
      // 4. Direct & category history affinity
      const directPart = (directProductAffinity.get(product.id) || 0) / maxDirectAff;
      const catPart = (categoryAffinity.get(product.category_id) || 0) / maxCategoryAff;
      historyScore = 0.45 * directPart + 0.55 * catPart;

      if (directPart > 0.2) {
        reasons.push('Phù hợp với sản phẩm bạn đã quan tâm gần đây');
      } else if (catPart > 0.35) {
        reasons.push(`Thuộc danh mục "${product.category?.name || ''}" bạn thường xem`);
      }

      // 5. Content similarity (tags + organic preference + price band)
      let tagMatchScore = 0;
      if (pTags.length > 0 && tagAffinity.size > 0) {
        const sumTagScore = pTags.reduce((acc, t) => acc + (tagAffinity.get(String(t).toLowerCase()) || 0) / maxTagAff, 0);
        tagMatchScore = Math.min(1, sumTagScore / pTags.length);
      }

      let maxPairwiseJaccard = 0;
      for (const item of interactedProductList.slice(0, 20)) {
        const sim = jaccardSimilarity(pTags, item.product.tags);
        if (sim > maxPairwiseJaccard) maxPairwiseJaccard = sim;
      }

      const organicScore = prefersOrganic ? (product.is_organic ? 1.0 : 0.35) : 0.65;
      const priceDiffRatio =
        avgPreferredPrice > 0
          ? Math.abs(Number(product.price) - avgPreferredPrice) / Math.max(avgPreferredPrice, 1)
          : 0.3;
      const priceScore = Math.max(0, 1 - Math.min(priceDiffRatio, 1));

      contentScore = 0.45 * Math.max(tagMatchScore, maxPairwiseJaccard) + 0.25 * organicScore + 0.30 * priceScore;
      if (contentScore >= 0.65) {
        reasons.push('Đặc tính nông sản tương đồng với gu mua sắm của bạn');
      }

      finalScore =
        RECOMMENDATION_WEIGHTS.history * historyScore +
        RECOMMENDATION_WEIGHTS.content * contentScore +
        RECOMMENDATION_WEIGHTS.season * seasonScore +
        RECOMMENDATION_WEIGHTS.stock * stockScore +
        RECOMMENDATION_WEIGHTS.popularity * popularityScore;
    } else {
      // Cold-start fallback: popular + in-season + healthy stock
      finalScore = 0.45 * popularityScore + 0.35 * seasonScore + 0.20 * stockScore;
      if (reasons.length === 0) {
        reasons.push('Gợi ý nổi bật cho khách hàng mới');
      }
    }

    return {
      product,
      score: Number((finalScore * 100).toFixed(2)),
      score_breakdown: {
        history: Number((historyScore * 100).toFixed(1)),
        content: Number((contentScore * 100).toFixed(1)),
        season: Number((seasonScore * 100).toFixed(1)),
        stock: Number((stockScore * 100).toFixed(1)),
        popularity: Number((popularityScore * 100).toFixed(1)),
      },
      reasons: reasons.slice(0, 3),
    };
  });

  scored.sort((a, b) => b.score - a.score);

  return {
    strategy: hasHistory ? 'personalized_hybrid' : 'cold_start_popular',
    interaction_count_used: interactions.length,
    active_seasons: activeSeasons,
    items: scored.slice(0, limit),
  };
};

export const getSimilarProducts = async (productId, limit = 6) => {
  const target = await Product.findByPk(productId, {
    include: [{ model: Category, as: 'category', attributes: ['id', 'name'] }],
  });

  if (!target) {
    throw new AppError('Không tìm thấy sản phẩm gốc', 404, 'PRODUCT_NOT_FOUND');
  }

  const others = await Product.findAll({
    where: {
      id: { [Op.ne]: target.id },
      is_active: true,
      stock_quantity: { [Op.gt]: 0 },
    },
    include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
  });

  const targetPrice = Number(target.price) || 1;
  const scored = others.map((candidate) => {
    const sameCategory = candidate.category_id === target.category_id ? 1 : 0;
    const tagSim = jaccardSimilarity(target.tags, candidate.tags);
    const seasonSim = jaccardSimilarity(target.season_tags, candidate.season_tags);
    const organicMatch = candidate.is_organic === target.is_organic ? 1 : 0;
    const priceProx = Math.max(0, 1 - Math.abs(Number(candidate.price) - targetPrice) / targetPrice);

    const score =
      0.35 * sameCategory +
      0.30 * tagSim +
      0.15 * seasonSim +
      0.10 * organicMatch +
      0.10 * priceProx;

    const reasons = [];
    if (sameCategory) reasons.push('Cùng danh mục nông sản');
    if (tagSim > 0.25) reasons.push('Chung nhóm đặc tính/chứng nhận');
    if (seasonSim > 0.25) reasons.push('Cùng mùa vụ thu hoạch');

    return {
      product: candidate,
      similarity_score: Number((score * 100).toFixed(2)),
      reasons,
    };
  });

  scored.sort((a, b) => b.similarity_score - a.similarity_score);

  return {
    target_product: { id: target.id, name: target.name, category: target.category },
    items: scored.slice(0, limit),
  };
};

export default {
  trackInteraction,
  getRecommendations,
  getSimilarProducts,
};
