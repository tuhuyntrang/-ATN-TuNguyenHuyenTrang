import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import categoryService from '../services/category.service.js';

export const listCategories = asyncHandler(async (req, res) => {
  const items = await categoryService.listCategories(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách danh mục thành công',
    data: items,
  });
});

export const getCategoryById = asyncHandler(async (req, res) => {
  const item = await categoryService.getCategoryById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết danh mục thành công',
    data: item,
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const item = await categoryService.createCategory(req.body);
  return sendCreated(res, {
    message: 'Tạo danh mục sản phẩm thành công',
    data: item,
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const item = await categoryService.updateCategory(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật danh mục thành công',
    data: item,
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const result = await categoryService.deleteCategory(req.params.id);
  return sendSuccess(res, {
    message: 'Xóa danh mục thành công',
    data: result,
  });
});

export default {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
