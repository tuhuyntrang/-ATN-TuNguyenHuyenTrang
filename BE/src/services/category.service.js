import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import slugifyVietnamese from '../utils/slugify.js';
import { Category, Product } from '../models/index.js';

export const listCategories = async (query = {}) => {
  const where = {};
  if (query.is_active !== undefined) {
    where.is_active = query.is_active === true || query.is_active === 'true';
  }
  if (query.search) {
    where.name = { [Op.iLike]: `%${query.search.trim()}%` };
  }

  return Category.findAll({
    where,
    order: [['name', 'ASC']],
  });
};

export const getCategoryById = async (id) => {
  const category = await Category.findByPk(id);
  if (!category) {
    throw new AppError('Không tìm thấy danh mục sản phẩm', 404, 'CATEGORY_NOT_FOUND');
  }
  return category;
};

export const createCategory = async (payload) => {
  const slug = payload.slug ? slugifyVietnamese(payload.slug) : slugifyVietnamese(payload.name);
  const existing = await Category.findOne({ where: { slug } });
  if (existing) {
    throw new AppError('Đường dẫn (slug) danh mục đã tồn tại', 409, 'CATEGORY_SLUG_EXISTS');
  }

  return Category.create({
    ...payload,
    slug,
  });
};

export const updateCategory = async (id, payload) => {
  const category = await Category.findByPk(id);
  if (!category) {
    throw new AppError('Không tìm thấy danh mục sản phẩm', 404, 'CATEGORY_NOT_FOUND');
  }

  const updateData = { ...payload };
  if (payload.slug) {
    updateData.slug = slugifyVietnamese(payload.slug);
  } else if (payload.name && !payload.slug) {
    updateData.slug = slugifyVietnamese(payload.name);
  }

  if (updateData.slug && updateData.slug !== category.slug) {
    const duplicate = await Category.findOne({ where: { slug: updateData.slug } });
    if (duplicate) {
      throw new AppError('Slug danh mục đã được sử dụng', 409, 'CATEGORY_SLUG_EXISTS');
    }
  }

  await category.update(updateData);
  return category;
};

export const deleteCategory = async (id) => {
  const category = await Category.findByPk(id);
  if (!category) {
    throw new AppError('Không tìm thấy danh mục sản phẩm', 404, 'CATEGORY_NOT_FOUND');
  }

  const productCount = await Product.count({ where: { category_id: id } });
  if (productCount > 0) {
    throw new AppError(
      `Không thể xóa danh mục vì đang có ${productCount} sản phẩm thuộc danh mục này`,
      400,
      'CATEGORY_IN_USE'
    );
  }

  await category.destroy();
  return { deleted: true, id: Number(id) };
};

export default {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
