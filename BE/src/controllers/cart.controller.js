import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import cartService from '../services/cart.service.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.id);
  return sendSuccess(res, {
    message: 'Lấy thông tin giỏ hàng thành công',
    data: cart,
  });
});

export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addItemToCart(req.user.id, req.body);
  return sendSuccess(res, {
    message: 'Đã thêm sản phẩm vào giỏ hàng',
    data: cart,
  });
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateCartItem(
    req.user.id,
    req.params.itemId,
    req.body.quantity
  );
  return sendSuccess(res, {
    message: 'Đã cập nhật số lượng sản phẩm trong giỏ hàng',
    data: cart,
  });
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCartItem(req.user.id, req.params.itemId);
  return sendSuccess(res, {
    message: 'Đã xóa sản phẩm khỏi giỏ hàng',
    data: cart,
  });
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(req.user.id);
  return sendSuccess(res, {
    message: 'Đã làm trống giỏ hàng',
    data: cart,
  });
});

export default {
  getCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
};
