import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { ROLES } from '../config/app.config.js';
import productService from '../services/product.service.js';

export const listProducts = asyncHandler(async (req, res) => {
  const isStaff = req.user && [ROLES.ADMIN, ROLES.MANAGER].includes(req.user.role);
  const { items, meta } = await productService.listProducts(req.query, {
    includeInactive: isStaff,
  });
  return sendSuccess(res, {
    message: 'Lấy danh sách sản phẩm thành công',
    data: items,
    meta,
  });
});

export const getProductDetail = asyncHandler(async (req, res) => {
  const viewer = {
    userId: req.user?.id || null,
    sessionId: req.headers['x-session-id'] || req.query.session_id || null,
  };
  const product = await productService.getProductDetail(req.params.idOrSlug, viewer);
  return sendSuccess(res, {
    message: 'Lấy chi tiết sản phẩm thành công',
    data: product,
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  return sendCreated(res, {
    message: 'Tạo sản phẩm mới thành công',
    data: product,
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật sản phẩm thành công',
    data: product,
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const result = await productService.deleteProduct(req.params.id);
  return sendSuccess(res, {
    message: 'Đã ngừng kinh doanh sản phẩm thành công',
    data: result,
  });
});

export default {
  listProducts,
  getProductDetail,
  createProduct,
  updateProduct,
  deleteProduct,
};
