import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import seasonService from '../services/season.service.js';

export const listSeasons = asyncHandler(async (req, res) => {
  const { items, meta } = await seasonService.listSeasons(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách mùa vụ thành công',
    data: items,
    meta,
  });
});

export const getSeasonById = asyncHandler(async (req, res) => {
  const item = await seasonService.getSeasonById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết mùa vụ thành công',
    data: item,
  });
});

export const createSeason = asyncHandler(async (req, res) => {
  const item = await seasonService.createSeason(req.body);
  return sendCreated(res, {
    message: 'Tạo mùa vụ mới thành công',
    data: item,
  });
});

export const updateSeason = asyncHandler(async (req, res) => {
  const item = await seasonService.updateSeason(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật mùa vụ thành công',
    data: item,
  });
});

export const deleteSeason = asyncHandler(async (req, res) => {
  const result = await seasonService.deleteSeason(req.params.id);
  return sendSuccess(res, {
    message: 'Xóa mùa vụ thành công',
    data: result,
  });
});

export default {
  listSeasons,
  getSeasonById,
  createSeason,
  updateSeason,
  deleteSeason,
};
