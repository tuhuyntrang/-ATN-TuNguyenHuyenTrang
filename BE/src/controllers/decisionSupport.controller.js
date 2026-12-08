import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import decisionSupportService from '../services/decisionSupport.service.js';

export const rankCrops = asyncHandler(async (req, res) => {
  const result = await decisionSupportService.rankCropsForCultivation(req.query);
  return sendSuccess(res, {
    message: 'Xếp hạng cây trồng đề xuất thành công',
    data: result,
  });
});

export const getSupplyAdvice = asyncHandler(async (req, res) => {
  const result = await decisionSupportService.getSupplyAdvice(req.query);
  return sendSuccess(res, {
    message: 'Lấy tư vấn định mức vật tư canh tác thành công',
    data: result,
  });
});

export const getInventoryForecast = asyncHandler(async (req, res) => {
  const result = await decisionSupportService.getInventoryReplenishmentForecast(req.query);
  return sendSuccess(res, {
    message: 'Lấy dự báo bổ sung kho thành công',
    data: result,
  });
});

export const getAiAdvice = asyncHandler(async (req, res) => {
  const result = await decisionSupportService.generateCultivationAIAdvice(req.body || req.query);
  return sendSuccess(res, {
    message: 'Lập bản tư vấn canh tác chuyên sâu thành công',
    data: result,
  });
});

export default {
  rankCrops,
  getSupplyAdvice,
  getInventoryForecast,
  getAiAdvice,
};
