import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import farmZoneService from '../services/farmZone.service.js';

export const listFarmZones = asyncHandler(async (req, res) => {
  const { items, meta } = await farmZoneService.listFarmZones(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách khu vực canh tác thành công',
    data: items,
    meta,
  });
});

export const getFarmZoneById = asyncHandler(async (req, res) => {
  const item = await farmZoneService.getFarmZoneById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết khu vực canh tác thành công',
    data: item,
  });
});

export const createFarmZone = asyncHandler(async (req, res) => {
  const item = await farmZoneService.createFarmZone(req.body);
  return sendCreated(res, {
    message: 'Tạo khu vực canh tác thành công',
    data: item,
  });
});

export const updateFarmZone = asyncHandler(async (req, res) => {
  const item = await farmZoneService.updateFarmZone(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật khu vực canh tác thành công',
    data: item,
  });
});

export const deleteFarmZone = asyncHandler(async (req, res) => {
  const result = await farmZoneService.deleteFarmZone(req.params.id);
  return sendSuccess(res, {
    message: 'Xóa khu vực canh tác thành công',
    data: result,
  });
});

export default {
  listFarmZones,
  getFarmZoneById,
  createFarmZone,
  updateFarmZone,
  deleteFarmZone,
};
