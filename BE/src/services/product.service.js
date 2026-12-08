import { Op } from 'sequelize';
import { INTERACTION_TYPES, INTERACTION_WEIGHTS } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import slugifyVietnamese from '../utils/slugify.js';
import {
  Product,
  Category,
  Crop,
  HarvestBatch,
  FarmZone,
  Season,
  Review,
  User,
  UserInteraction,
} from '../models/index.js';

export const listProducts = async (query = {}, options = { includeInactive: false }) => {
  const { page, limit, offset } = parsePagination(query, 12);
  const where = {};

  if (!options.includeInactive) {
    where.is_active = true;
  } else if (query.is_active !== undefined) {
    where.is_active = query.is_active;
  }

  if (query.category_id) {
    where.category_id = query.category_id;
  }
  if (query.crop_id) {
    where.crop_id = query.crop_id;
  }
  if (query.is_organic !== undefined) {
    where.is_organic = query.is_organic;
  }
  if (query.in_stock === true) {
    where.stock_quantity = { [Op.gt]: 0 };
  }
  if (query.min_price !== undefined || query.max_price !== undefined) {
    where.price = {};
    if (query.min_price !== undefined) where.price[Op.gte] = query.min_price;
    if (query.max_price !== undefined) where.price[Op.lte] = query.max_price;
  }
  if (query.search) {
    const keyword = `%${query.search.trim()}%`;
    where[Op.or] = [
      { name: { [Op.iLike]: keyword } },
      { sku: { [Op.iLike]: keyword } },
      { description: { [Op.iLike]: keyword } },
    ];
  }
  if (query.season) {
    where.season_tags = { [Op.contains]: [query.season] };
  }
  if (query.tag) {
    where.tags = { [Op.contains]: [query.tag] };
  }

  let order = [['created_at', 'DESC']];
  switch (query.sort) {
    case 'price_asc':
      order = [['price', 'ASC']];
      break;
    case 'price_desc':
      order = [['price', 'DESC']];
      break;
    case 'popular':
      order = [['sold_count', 'DESC'], ['view_count', 'DESC']];
      break;
    case 'rating':
      order = [['rating_avg', 'DESC'], ['review_count', 'DESC']];
      break;
    default:
      order = [['created_at', 'DESC']];
  }

  const { rows, count } = await Product.findAndCountAll({
    where,
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name', 'slug'] },
      { model: Crop, as: 'crop', attributes: ['id', 'code', 'name', 'variety'] },
    ],
    order,
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getProductDetail = async (idOrSlug, viewer = {}) => {
  const isNumeric = /^\d+$/.test(String(idOrSlug));
  const where = isNumeric ? { id: Number(idOrSlug) } : { slug: String(idOrSlug) };

  const product = await Product.findOne({
    where,
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name', 'slug'] },
      { model: Crop, as: 'crop', attributes: ['id', 'code', 'name', 'variety', 'care_guide'] },
      {
        model: HarvestBatch,
        as: 'harvestBatches',
        where: { status: 'available', remaining_quantity: { [Op.gt]: 0 } },
        required: false,
        include: [
          { model: FarmZone, as: 'farmZone', attributes: ['id', 'code', 'name', 'soil_type'] },
          { model: Season, as: 'season', attributes: ['id', 'code', 'name', 'season_type'] },
        ],
        order: [['expiry_date', 'ASC']],
      },
      {
        model: Review,
        as: 'reviews',
        limit: 10,
        order: [['created_at', 'DESC']],
        include: [{ model: User, as: 'user', attributes: ['id', 'full_name'] }],
      },
    ],
  });

  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404, 'PRODUCT_NOT_FOUND');
  }

  // Increment view count and log interaction asynchronously without failing read
  await product.increment('view_count', { by: 1 });
  if (viewer.userId || viewer.sessionId) {
    await UserInteraction.create({
      user_id: viewer.userId || null,
      session_id: viewer.sessionId || null,
      product_id: product.id,
      interaction_type: INTERACTION_TYPES.VIEW,
      weight: INTERACTION_WEIGHTS.view,
      metadata: { source: 'product_detail' },
    });
  }

  return product;
};

export const createProduct = async (payload) => {
  const category = await Category.findByPk(payload.category_id);
  if (!category) {
    throw new AppError('Danh mục sản phẩm không tồn tại', 404, 'CATEGORY_NOT_FOUND');
  }

  if (payload.crop_id) {
    const crop = await Crop.findByPk(payload.crop_id);
    if (!crop) {
      throw new AppError('Cây trồng liên kết không tồn tại', 404, 'CROP_NOT_FOUND');
    }
  }

  const slug = payload.slug ? slugifyVietnamese(payload.slug) : slugifyVietnamese(payload.name);
  const existingSlug = await Product.findOne({ where: { slug } });
  if (existingSlug) {
    throw new AppError('Slug sản phẩm đã tồn tại', 409, 'PRODUCT_SLUG_EXISTS');
  }

  const product = await Product.create({
    ...payload,
    slug,
  });

  return product;
};

export const updateProduct = async (id, payload) => {
  const product = await Product.findByPk(id);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404, 'PRODUCT_NOT_FOUND');
  }

  if (payload.category_id) {
    const category = await Category.findByPk(payload.category_id);
    if (!category) {
      throw new AppError('Danh mục sản phẩm không tồn tại', 404, 'CATEGORY_NOT_FOUND');
    }
  }

  if (payload.crop_id) {
    const crop = await Crop.findByPk(payload.crop_id);
    if (!crop) {
      throw new AppError('Cây trồng liên kết không tồn tại', 404, 'CROP_NOT_FOUND');
    }
  }

  const updateData = { ...payload };
  if (payload.slug) {
    updateData.slug = slugifyVietnamese(payload.slug);
  }

  await product.update(updateData);
  return product;
};

export const deleteProduct = async (id) => {
  const product = await Product.findByPk(id);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404, 'PRODUCT_NOT_FOUND');
  }

  await product.update({ is_active: false });
  return { id: product.id, is_active: false };
};

export default {
  listProducts,
  getProductDetail,
  createProduct,
  updateProduct,
  deleteProduct,
};
