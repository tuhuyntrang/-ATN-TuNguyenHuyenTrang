import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import recommendationService from '../services/recommendation.service.js';

export const trackInteraction = asyncHandler(async (req, res) => {
  const interaction = await recommendationService.trackInteraction({
    userId: req.user?.id || null,
    sessionId: req.body.session_id || req.headers['x-session-id'] || null,
    product_id: req.body.product_id,
    interaction_type: req.body.interaction_type,
    metadata: req.body.metadata,
  });

  return sendCreated(res, {
    message: 'Đã ghi nhận tương tác người dùng',
    data: interaction,
  });
});

export const getRecommendations = asyncHandler(async (req, res) => {
  const result = await recommendationService.getRecommendations({
    userId: req.user?.id || null,
    sessionId: req.query.session_id || req.headers['x-session-id'] || null,
    limit: req.query.limit,
    season: req.query.season,
    category_id: req.query.category_id,
  });

  return sendSuccess(res, {
    message: 'Lấy danh sách gợi ý sản phẩm thành công',
    data: result,
  });
});

export const getSimilarProducts = asyncHandler(async (req, res) => {
  const result = await recommendationService.getSimilarProducts(
    req.params.productId,
    req.query.limit ? Number(req.query.limit) : 6
  );

  return sendSuccess(res, {
    message: 'Lấy danh sách sản phẩm tương tự thành công',
    data: result,
  });
});

export default {
  trackInteraction,
  getRecommendations,
  getSimilarProducts,
};
