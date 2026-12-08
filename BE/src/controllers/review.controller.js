import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import reviewService from '../services/review.service.js';

export const listProductReviews = asyncHandler(async (req, res) => {
  const { items, meta } = await reviewService.listProductReviews(req.params.productId, req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách đánh giá sản phẩm thành công',
    data: items,
    meta,
  });
});

export const upsertReview = asyncHandler(async (req, res) => {
  const review = await reviewService.upsertReview(req.user.id, req.body);
  return sendCreated(res, {
    message: 'Gửi đánh giá sản phẩm thành công',
    data: review,
  });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const result = await reviewService.deleteReview(req.params.id, req.user);
  return sendSuccess(res, {
    message: 'Xóa đánh giá thành công',
    data: result,
  });
});

export default {
  listProductReviews,
  upsertReview,
  deleteReview,
};
