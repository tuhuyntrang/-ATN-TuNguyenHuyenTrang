import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import cropService from '../services/crop.service.js';

export const listCrops = asyncHandler(async (req, res) => {
  const { items, meta } = await cropService.listCrops(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách cây trồng thành công',
    data: items,
    meta,
  });
});

export const getCropById = asyncHandler(async (req, res) => {
  const item = await cropService.getCropById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết cây trồng thành công',
    data: item,
  });
});

export const createCrop = asyncHandler(async (req, res) => {
  const item = await cropService.createCrop(req.body);
  return sendCreated(res, {
    message: 'Tạo cây trồng mới thành công',
    data: item,
  });
});

export const updateCrop = asyncHandler(async (req, res) => {
  const item = await cropService.updateCrop(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật thông tin cây trồng thành công',
    data: item,
  });
});

export const deleteCrop = asyncHandler(async (req, res) => {
  const result = await cropService.deleteCrop(req.params.id);
  return sendSuccess(res, {
    message: 'Đã ngừng sử dụng giống cây trồng',
    data: result,
  });
});

export const upsertCropSupplyNorm = asyncHandler(async (req, res) => {
  const norm = await cropService.upsertCropSupplyNorm(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật định mức vật tư cho cây trồng thành công',
    data: norm,
  });
});

export const suggestCropProfile = asyncHandler(async (req, res) => {
  const result = await cropService.suggestCropProfileWithAI(req.body);
  return sendSuccess(res, {
    message: 'AI đã gợi ý thông số nông học cho cây trồng thành công',
    data: result,
  });
});

export default {
  listCrops,
  getCropById,
  createCrop,
  updateCrop,
  deleteCrop,
  upsertCropSupplyNorm,
  suggestCropProfile,
};
