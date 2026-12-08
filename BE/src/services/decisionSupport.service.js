import { Op } from 'sequelize';
import { DECISION_WEIGHTS } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import aiProviderService from './aiProvider.service.js';
import {
  sequelize,
  Crop,
  FarmZone,
  Season,
  Supply,
  CropSupplyNorm,
  SupplyUsageLog,
  Product,
  OrderItem,
  Order,
  HarvestBatch,
  UserInteraction,
} from '../models/index.js';

const toArray = (val) => (Array.isArray(val) ? val : []);

const SEASON_VN_LABELS = {
  xuan: 'Vụ Xuân',
  ha: 'Vụ Hạ',
  thu: 'Vụ Thu',
  dong: 'Vụ Đông',
  dong_xuan: 'Đông Xuân',
  he_thu: 'Hè Thu',
  quanh_nam: 'Quanh năm',
};

const SOIL_VN_LABELS = {
  nha_mang_gia_the: 'Nhà màng giá thể',
  dat_do_bazan: 'Đất đỏ bazan',
  dat_phu_sa: 'Đất phù sa',
  dat_thit: 'Đất thịt',
  dat_cat_pha: 'Đất cát pha',
};

const seasonLabel = (code) => SEASON_VN_LABELS[code] || code;
const soilLabel = (code) => SOIL_VN_LABELS[code] || code;

export const rankCropsForCultivation = async (query = {}) => {
  let zone = null;
  let season = null;

  if (query.farm_zone_id) {
    zone = await FarmZone.findByPk(query.farm_zone_id);
    if (!zone) throw new AppError('Không tìm thấy khu vực canh tác', 404, 'FARM_ZONE_NOT_FOUND');
  }

  if (query.season_id) {
    season = await Season.findByPk(query.season_id);
    if (!season) throw new AppError('Không tìm thấy mùa vụ', 404, 'SEASON_NOT_FOUND');
  } else if (!query.season_type) {
    season = await Season.findOne({ where: { status: 'active' }, order: [['start_date', 'DESC']] });
  }

  const soilType = query.soil_type || zone?.soil_type || null;
  const soilPh = query.soil_ph !== undefined ? Number(query.soil_ph) : zone ? Number(zone.soil_ph) : 6.5;
  const seasonType = query.season_type || season?.season_type || 'quanh_nam';
  const areaSqm = Number(query.area_sqm || zone?.area_sqm || 500);
  const limit = Number(query.limit || 10);

  const cropWhere = { is_active: true };
  if (query.max_growth_days) {
    cropWhere.growth_days = { [Op.lte]: Number(query.max_growth_days) };
  }

  const crops = await Crop.findAll({
    where: cropWhere,
    include: [{ model: Product, as: 'products', attributes: ['id', 'sold_count', 'stock_quantity'] }],
  });

  if (crops.length === 0) {
    return {
      context: { soil_type: soilType, soil_ph: soilPh, season_type: seasonType, area_sqm: areaSqm },
      rankings: [],
    };
  }

  // Real-time 30-day market demand signal from Orders & Interactions linked to each crop
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentOrderItems = await OrderItem.findAll({
    include: [
      { model: Order, as: 'order', where: { status: { [Op.ne]: 'cancelled' }, created_at: { [Op.gte]: since30d } }, attributes: [] },
      { model: Product, as: 'product', attributes: ['crop_id'] },
    ],
    attributes: ['quantity'],
  });

  const recentInteractions = await UserInteraction.findAll({
    where: { created_at: { [Op.gte]: since30d } },
    include: [{ model: Product, as: 'product', attributes: ['crop_id'] }],
    attributes: ['weight'],
  });

  const salesByCrop = new Map();
  for (const oi of recentOrderItems) {
    const cid = oi.product?.crop_id;
    if (!cid) continue;
    salesByCrop.set(cid, (salesByCrop.get(cid) || 0) + Number(oi.quantity || 0));
  }

  const interactionByCrop = new Map();
  for (const inter of recentInteractions) {
    const cid = inter.product?.crop_id;
    if (!cid) continue;
    interactionByCrop.set(cid, (interactionByCrop.get(cid) || 0) + Number(inter.weight || 1));
  }

  const maxSales = Math.max(...salesByCrop.values(), 1);
  const maxInter = Math.max(...interactionByCrop.values(), 1);

  // Pre-calculate economic metrics for normalization
  const metrics = crops.map((crop) => {
    const yieldPerSqm = Number(crop.expected_yield_kg_per_sqm);
    const costPerSqm = Number(crop.estimated_cost_per_sqm);
    const pricePerKg = Number(crop.expected_price_per_kg);
    const revenuePerSqm = yieldPerSqm * pricePerKg;
    const profitPerSqm = revenuePerSqm - costPerSqm;
    const profitPerDayPerSqm = profitPerSqm / Math.max(Number(crop.growth_days), 1);

    return {
      crop,
      revenuePerSqm,
      costPerSqm,
      profitPerSqm,
      profitPerDayPerSqm,
    };
  });

  const maxProfitSqm = Math.max(...metrics.map((m) => m.profitPerSqm), 1);
  const minGrowthDays = Math.min(...crops.map((c) => Number(c.growth_days)), 30);
  const maxGrowthDays = Math.max(...crops.map((c) => Number(c.growth_days)), 120);

  const rankings = metrics.map(({ crop, revenuePerSqm, costPerSqm, profitPerSqm }) => {
    const reasons = [];
    const warnings = [];

    // 1. Season Fit (0..1)
    const suitableSeasons = toArray(crop.suitable_seasons);
    let seasonFit = 0.2;
    if (suitableSeasons.includes(seasonType)) {
      seasonFit = 1.0;
      reasons.push(`Phù hợp mùa vụ ${seasonLabel(seasonType)}`);
    } else if (suitableSeasons.includes('quanh_nam')) {
      seasonFit = 0.8;
      reasons.push('Canh tác linh hoạt quanh năm');
    } else {
      warnings.push(`Trái mùa vụ hiện tại (${seasonLabel(seasonType)}); cần che phủ/nhà màng nếu trồng`);
    }

    // 2. Soil Fit (soil_type + pH suitability)
    const suitableSoils = toArray(crop.suitable_soil_types);
    let soilTypeScore = 0.7;
    if (soilType) {
      if (suitableSoils.includes(soilType)) {
        soilTypeScore = 1.0;
        reasons.push(`Tương thích tốt với ${soilLabel(soilType)}`);
      } else {
        soilTypeScore = 0.3;
        warnings.push(
          `${soilLabel(soilType)} không phải loại đất tối ưu (khuyến nghị: ${suitableSoils.map(soilLabel).join(', ')})`
        );
      }
    }

    const minPh = Number(crop.min_ph);
    const maxPh = Number(crop.max_ph);
    let phScore = 1.0;
    if (soilPh < minPh || soilPh > maxPh) {
      const distance = soilPh < minPh ? minPh - soilPh : soilPh - maxPh;
      phScore = Math.max(0.15, 1 - distance * 0.45);
      warnings.push(`Độ pH đất (${soilPh}) lệch khỏi ngưỡng tối ưu [${minPh} - ${maxPh}], cần cải tạo vôi/hữu cơ`);
    }
    const soilFit = 0.65 * soilTypeScore + 0.35 * phScore;

    // 3. Profitability (0..1)
    const profitability = Math.max(0, Math.min(1, profitPerSqm / maxProfitSqm));
    const projectedRevenue = Math.round(revenuePerSqm * areaSqm);
    const projectedCost = Math.round(costPerSqm * areaSqm);
    const projectedProfit = projectedRevenue - projectedCost;
    const roiPercent = projectedCost > 0 ? Number(((projectedProfit / projectedCost) * 100).toFixed(1)) : 0;

    if (profitability >= 0.7) {
      reasons.push(`Biên lợi nhuận cao (ROI dự kiến ${roiPercent}%)`);
    }

    // 4. Cycle Efficiency (shorter cycle = faster harvest & capital return)
    const cycleRange = Math.max(maxGrowthDays - minGrowthDays, 1);
    const cycleEfficiency = Math.max(0.15, 1 - (Number(crop.growth_days) - minGrowthDays) / cycleRange);
    if (crop.growth_days <= 45) {
      reasons.push(`Chu kỳ thu hoạch ngắn (${crop.growth_days} ngày), quay vòng vốn nhanh`);
    }

    // 5. Market Demand (static index 50% + real-time 30-day orders 30% + interactions 20%)
    const sold30d = salesByCrop.get(crop.id) || 0;
    const baseDemandNorm = Math.min(1, Number(crop.market_demand_index || 70) / 100);
    const orderDemandNorm = sold30d / maxSales;
    const interDemandNorm = (interactionByCrop.get(crop.id) || 0) / maxInter;
    const marketDemand = 0.5 * baseDemandNorm + 0.3 * orderDemandNorm + 0.2 * interDemandNorm;
    if (marketDemand >= 0.65) {
      reasons.push(
        sold30d > 0
          ? `Nhu cầu thị trường tốt (${sold30d} đơn vị bán ra trong 30 ngày qua)`
          : 'Chỉ số nhu cầu thị trường cao'
      );
    }

    const totalScore =
      DECISION_WEIGHTS.seasonFit * seasonFit +
      DECISION_WEIGHTS.soilFit * soilFit +
      DECISION_WEIGHTS.profitability * profitability +
      DECISION_WEIGHTS.cycleEfficiency * cycleEfficiency +
      DECISION_WEIGHTS.marketDemand * marketDemand;

    return {
      crop_id: crop.id,
      code: crop.code,
      name: crop.name,
      variety: crop.variety,
      growth_days: crop.growth_days,
      water_need_level: crop.water_need_level,
      total_score: Number((totalScore * 100).toFixed(2)),
      score_breakdown: {
        season_fit: Number((seasonFit * 100).toFixed(1)),
        soil_fit: Number((soilFit * 100).toFixed(1)),
        profitability: Number((profitability * 100).toFixed(1)),
        cycle_efficiency: Number((cycleEfficiency * 100).toFixed(1)),
        market_demand: Number((marketDemand * 100).toFixed(1)),
      },
      financial_projection: {
        area_sqm: areaSqm,
        expected_yield_kg: Number((Number(crop.expected_yield_kg_per_sqm) * areaSqm).toFixed(1)),
        projected_revenue_vnd: projectedRevenue,
        projected_cost_vnd: projectedCost,
        projected_profit_vnd: projectedProfit,
        roi_percent: roiPercent,
      },
      reasons,
      warnings,
    };
  });

  rankings.sort((a, b) => b.total_score - a.total_score);

  return {
    context: {
      farm_zone: zone ? { id: zone.id, code: zone.code, name: zone.name } : null,
      season: season ? { id: season.id, code: season.code, name: season.name, season_type: season.season_type } : null,
      soil_type: soilType,
      soil_ph: soilPh,
      season_type: seasonType,
      area_sqm: areaSqm,
    },
    rankings: rankings.slice(0, limit).map((item, idx) => ({ rank: idx + 1, ...item })),
  };
};

export const getSupplyAdvice = async ({ crop_id, farm_zone_id = null, area_sqm = null }) => {
  const crop = await Crop.findByPk(crop_id);
  if (!crop) {
    throw new AppError('Không tìm thấy cây trồng', 404, 'CROP_NOT_FOUND');
  }

  let zone = null;
  if (farm_zone_id) {
    zone = await FarmZone.findByPk(farm_zone_id);
    if (!zone) throw new AppError('Không tìm thấy khu vực canh tác', 404, 'FARM_ZONE_NOT_FOUND');
  }

  const effectiveArea = Number(area_sqm || zone?.area_sqm || 500);
  const scaleFactor = effectiveArea / 100;

  const norms = await CropSupplyNorm.findAll({
    where: { crop_id },
    include: [{ model: Supply, as: 'supply' }],
    order: [['id', 'ASC']],
  });

  let totalEstimatedCost = 0;
  let totalProcurementCost = 0;

  const supplyPlan = norms.map((norm) => {
    const supply = norm.supply;
    const requiredQty = Number((Number(norm.quantity_per_100sqm) * scaleFactor).toFixed(2));
    const currentStock = Number(supply?.stock_quantity || 0);
    const shortfallQty = Number(Math.max(0, requiredQty - currentStock).toFixed(2));
    const unitCost = Number(supply?.unit_cost || 0);
    const estimatedCost = Math.round(requiredQty * unitCost);
    const procurementCost = Math.round(shortfallQty * unitCost);

    totalEstimatedCost += estimatedCost;
    totalProcurementCost += procurementCost;

    return {
      supply_id: supply?.id,
      sku: supply?.sku,
      supply_name: supply?.name,
      supply_type: supply?.supply_type,
      unit: supply?.unit,
      application_stage: norm.application_stage,
      quantity_per_100sqm: Number(norm.quantity_per_100sqm),
      required_quantity: requiredQty,
      current_stock: currentStock,
      shortfall_quantity: shortfallQty,
      status: shortfallQty > 0 ? 'need_restock' : 'sufficient',
      lead_time_days: supply?.lead_time_days || 5,
      estimated_cost_vnd: estimatedCost,
      procurement_cost_vnd: procurementCost,
      notes: norm.notes,
    };
  });

  return {
    crop: {
      id: crop.id,
      code: crop.code,
      name: crop.name,
      variety: crop.variety,
      growth_days: crop.growth_days,
      care_guide: crop.care_guide,
    },
    farm_zone: zone ? { id: zone.id, code: zone.code, name: zone.name, area_sqm: Number(zone.area_sqm) } : null,
    area_sqm: effectiveArea,
    summary: {
      total_supply_items: supplyPlan.length,
      items_needing_restock: supplyPlan.filter((s) => s.status === 'need_restock').length,
      total_estimated_supply_cost_vnd: totalEstimatedCost,
      total_procurement_needed_vnd: totalProcurementCost,
    },
    supply_plan: supplyPlan,
  };
};

export const getInventoryReplenishmentForecast = async ({ lookback_days = 30, forecast_days = 14 } = {}) => {
  const lookbackDays = Number(lookback_days) || 30;
  const forecastDays = Number(forecast_days) || 14;
  const sinceDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const sinceDateOnly = sinceDate.toISOString().slice(0, 10);

  // 1. Forecast for Agricultural Supplies (vật tư canh tác)
  const [supplies, supplyUsageRows] = await Promise.all([
    Supply.findAll({ where: { is_active: true }, order: [['name', 'ASC']] }),
    SupplyUsageLog.findAll({
      where: {
        action_type: 'usage',
        usage_date: { [Op.gte]: sinceDateOnly },
      },
      attributes: [
        'supply_id',
        [sequelize.fn('SUM', sequelize.col('quantity')), 'total_used'],
      ],
      group: ['supply_id'],
      raw: true,
    }),
  ]);

  const usageMap = new Map(supplyUsageRows.map((r) => [Number(r.supply_id), Number(r.total_used || 0)]));

  const supplyForecasts = supplies
    .map((supply) => {
      const currentStock = Number(supply.stock_quantity);
      const minThreshold = Number(supply.min_stock_threshold);
      const totalUsed = usageMap.get(supply.id) || 0;
      const avgDailyUsage = Number((totalUsed / lookbackDays).toFixed(3));
      const daysOfStockLeft =
        avgDailyUsage > 0 ? Number((currentStock / avgDailyUsage).toFixed(1)) : null;

      const leadTime = Number(supply.lead_time_days || 5);
      const projectedNeed = avgDailyUsage * (forecastDays + leadTime);
      const targetStock = Math.max(minThreshold * 1.5, projectedNeed);
      const recommendedReorderQty = Number(Math.max(0, targetStock - currentStock).toFixed(2));

      let urgency = 'healthy';
      if (currentStock <= minThreshold || (daysOfStockLeft !== null && daysOfStockLeft <= leadTime)) {
        urgency = 'critical';
      } else if (
        currentStock <= minThreshold * 1.5 ||
        (daysOfStockLeft !== null && daysOfStockLeft <= forecastDays)
      ) {
        urgency = 'warning';
      }

      return {
        supply_id: supply.id,
        sku: supply.sku,
        name: supply.name,
        supply_type: supply.supply_type,
        unit: supply.unit,
        current_stock: currentStock,
        min_stock_threshold: minThreshold,
        avg_daily_usage: avgDailyUsage,
        lead_time_days: leadTime,
        days_of_stock_left: daysOfStockLeft,
        urgency,
        recommended_reorder_qty: recommendedReorderQty,
        estimated_reorder_cost_vnd: Math.round(recommendedReorderQty * Number(supply.unit_cost || 0)),
        supplier_name: supply.supplier_name,
      };
    })
    .sort((a, b) => {
      const order = { critical: 0, warning: 1, healthy: 2 };
      return order[a.urgency] - order[b.urgency];
    });

  // 2. Forecast for Store Products (nông sản bán trên cửa hàng)
  const [products, productSalesRows, expiringBatches] = await Promise.all([
    Product.findAll({ where: { is_active: true }, order: [['name', 'ASC']] }),
    OrderItem.findAll({
      include: [
        {
          model: Order,
          as: 'order',
          where: { status: { [Op.ne]: 'cancelled' }, created_at: { [Op.gte]: sinceDate } },
          attributes: [],
        },
      ],
      attributes: [
        'product_id',
        [sequelize.fn('SUM', sequelize.col('OrderItem.quantity')), 'total_sold'],
      ],
      group: ['OrderItem.product_id'],
      raw: true,
    }),
    HarvestBatch.findAll({
      where: {
        status: 'available',
        remaining_quantity: { [Op.gt]: 0 },
        expiry_date: {
          [Op.between]: [
            new Date().toISOString().slice(0, 10),
            new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          ],
        },
      },
      attributes: ['product_id', 'batch_code', 'remaining_quantity', 'expiry_date'],
      raw: true,
    }),
  ]);

  const salesMap = new Map(productSalesRows.map((r) => [Number(r.product_id), Number(r.total_sold || 0)]));
  const expiringMap = new Map();
  for (const b of expiringBatches) {
    if (!b.product_id) continue;
    const list = expiringMap.get(Number(b.product_id)) || [];
    list.push(b);
    expiringMap.set(Number(b.product_id), list);
  }

  const productForecasts = products
    .map((product) => {
      const currentStock = Number(product.stock_quantity);
      const minThreshold = Number(product.min_stock_threshold);
      const totalSold = salesMap.get(product.id) || 0;
      const avgDailySales = Number((totalSold / lookbackDays).toFixed(2));
      const daysOfStockLeft =
        avgDailySales > 0 ? Number((currentStock / avgDailySales).toFixed(1)) : null;

      const targetStock = Math.ceil(Math.max(minThreshold * 1.5, avgDailySales * forecastDays));
      const recommendedReplenishQty = Math.max(0, targetStock - currentStock);

      let urgency = 'healthy';
      if (currentStock === 0 || currentStock <= minThreshold || (daysOfStockLeft !== null && daysOfStockLeft <= 4)) {
        urgency = 'critical';
      } else if (
        currentStock <= minThreshold * 1.5 ||
        (daysOfStockLeft !== null && daysOfStockLeft <= forecastDays)
      ) {
        urgency = 'warning';
      }

      return {
        product_id: product.id,
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        current_stock: currentStock,
        min_stock_threshold: minThreshold,
        avg_daily_sales: avgDailySales,
        days_of_stock_left: daysOfStockLeft,
        urgency,
        recommended_replenish_qty: recommendedReplenishQty,
        expiring_soon_batches: expiringMap.get(product.id) || [],
      };
    })
    .sort((a, b) => {
      const order = { critical: 0, warning: 1, healthy: 2 };
      return order[a.urgency] - order[b.urgency];
    });

  return {
    parameters: {
      lookback_days: lookbackDays,
      forecast_days: forecastDays,
    },
    summary: {
      supplies_critical: supplyForecasts.filter((s) => s.urgency === 'critical').length,
      supplies_warning: supplyForecasts.filter((s) => s.urgency === 'warning').length,
      products_critical: productForecasts.filter((p) => p.urgency === 'critical').length,
      products_warning: productForecasts.filter((p) => p.urgency === 'warning').length,
    },
    supply_replenishment: supplyForecasts,
    product_replenishment: productForecasts,
  };
};

export const generateCultivationAIAdvice = async (params = {}) => {
  const ranking = await rankCropsForCultivation({ ...params, limit: 5 });
  if (!ranking.rankings || ranking.rankings.length === 0) {
    throw new AppError('Không có dữ liệu cây trồng để phân tích tư vấn', 400, 'NO_CROPS_TO_ANALYZE');
  }

  const top1 = ranking.rankings[0];
  const topCropRecord = await Crop.findByPk(top1.crop_id, {
    attributes: ['id', 'name', 'variety', 'care_guide', 'min_ph', 'max_ph', 'water_need_level'],
    raw: true,
  });

  const supplyAdvice = await getSupplyAdvice({
    crop_id: top1.crop_id,
    farm_zone_id: params.farm_zone_id || null,
    area_sqm: ranking.context.area_sqm,
  }).catch(() => null);

  const payloadForAi = {
    context: {
      farm_zone: ranking.context.farm_zone?.name || 'Khu vực tùy chỉnh',
      soil_type: soilLabel(ranking.context.soil_type || 'Chưa xác định'),
      soil_ph: ranking.context.soil_ph,
      season: seasonLabel(ranking.context.season_type),
      area_sqm: ranking.context.area_sqm,
    },
    top_ranked_crops: ranking.rankings.slice(0, 3).map((r) => ({
      rank: r.rank,
      name: r.name,
      variety: r.variety,
      total_score: r.total_score,
      growth_days: r.growth_days,
      expected_yield_kg: r.financial_projection.expected_yield_kg,
      projected_profit_vnd: r.financial_projection.projected_profit_vnd,
      roi_percent: r.financial_projection.roi_percent,
      reasons: r.reasons,
      warnings: r.warnings,
    })),
    top1_care_guide: topCropRecord?.care_guide || '',
    top1_supply_plan: supplyAdvice
      ? {
          total_cost_vnd: supplyAdvice.summary.total_estimated_supply_cost_vnd,
          need_restock_vnd: supplyAdvice.summary.total_procurement_needed_vnd,
          items_need_restock: supplyAdvice.supply_plan
            .filter((s) => s.status === 'need_restock')
            .map((s) => `${s.supply_name} (thiếu ${s.shortfall_quantity} ${s.unit})`),
        }
      : null,
  };

  const systemPrompt = `Bạn là Kỹ sư Nông nghiệp trưởng của Dat Farm. Dựa 100% trên dữ liệu phân tích thực tế bên dưới, hãy viết một bản Tư vấn canh tác ngắn gọn, thực chiến, dễ đọc bằng tiếng Việt gồm 4 mục đánh số (trình bày dạng gạch đầu dòng sạch sẽ, KHÔNG dùng bảng Markdown và KHÔNG dùng thẻ HTML như <br>):
1. Kết luận nên trồng cây gì (so sánh nhanh Top 1 và phương án dự phòng Top 2 theo lợi nhuận vs tốc độ quay vòng vốn).
2. Hướng dẫn chuẩn bị đất/pH và quy trình chăm sóc trọng điểm cho cây Top 1.
3. Kế hoạch chuẩn bị vật tư trước khi xuống giống (nêu rõ vật tư nào đang thiếu kho nếu có).
4. Lưu ý rủi ro mùa vụ & cách phòng tránh.
Tuyệt đối không bịa thêm số liệu ngoài JSON cung cấp.`;

  const aiRes = await aiProviderService.generateAIResponse({
    systemPrompt,
    history: [],
    userMessage: `Hãy lập bản tư vấn canh tác chi tiết từ dữ liệu sau:\n${JSON.stringify(payloadForAi)}`,
  });

  if (aiRes?.text) {
    return {
      provider: aiRes.provider,
      model: aiRes.model,
      context: ranking.context,
      top_crop: top1.name,
      advice: aiRes.text,
    };
  }

  // Deterministic fallback if AI unavailable
  const top2 = ranking.rankings[1];
  const fallbackLines = [
    `1. Khuyến nghị chính: Ưu tiên trồng **${top1.name}** (${top1.total_score}/100 điểm, lợi nhuận dự kiến ${top1.financial_projection.projected_profit_vnd.toLocaleString('vi-VN')}đ, ROI ${top1.financial_projection.roi_percent}%).${top2 ? ` Phương án thay thế tối ưu là **${top2.name}** (chu kỳ ${top2.growth_days} ngày, ROI ${top2.financial_projection.roi_percent}%).` : ''}`,
    `2. Kỹ thuật chăm sóc: ${topCropRecord?.care_guide || 'Kiểm soát pH đất ổn định, tưới tiêu đều và theo dõi sâu bệnh định kỳ.'}`,
    `3. Vật tư cần chuẩn bị: ${supplyAdvice ? `Tổng chi phí vật tư dự toán ${supplyAdvice.summary.total_estimated_supply_cost_vnd.toLocaleString('vi-VN')}đ (${supplyAdvice.summary.items_needing_restock} hạng mục cần nhập bổ sung).` : 'Kiểm tra tab Tư vấn vật tư theo giống để xem định mức chi tiết.'}`,
  ];

  return {
    provider: 'local_fallback',
    model: 'rule-engine',
    context: ranking.context,
    top_crop: top1.name,
    advice: fallbackLines.join('\n\n'),
  };
};

export default {
  rankCropsForCultivation,
  getSupplyAdvice,
  getInventoryReplenishmentForecast,
  generateCultivationAIAdvice,
};
