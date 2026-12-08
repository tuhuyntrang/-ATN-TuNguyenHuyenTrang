import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import supplyService from '../services/supply.service.js';

export const listSupplies = asyncHandler(async (req, res) => {
  const { items, meta } = await supplyService.listSupplies(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách vật tư nông nghiệp thành công',
    data: items,
    meta,
  });
});

export const getSupplyById = asyncHandler(async (req, res) => {
  const item = await supplyService.getSupplyById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết vật tư thành công',
    data: item,
  });
});

export const createSupply = asyncHandler(async (req, res) => {
  const item = await supplyService.createSupply(req.body);
  return sendCreated(res, {
    message: 'Tạo vật tư nông nghiệp mới thành công',
    data: item,
  });
});

export const updateSupply = asyncHandler(async (req, res) => {
  const item = await supplyService.updateSupply(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật vật tư thành công',
    data: item,
  });
});

export const deleteSupply = asyncHandler(async (req, res) => {
  const result = await supplyService.deleteSupply(req.params.id);
  return sendSuccess(res, {
    message: 'Đã ngừng hoạt động vật tư thành công',
    data: result,
  });
});

export const logSupplyUsage = asyncHandler(async (req, res) => {
  const result = await supplyService.logSupplyUsage(req.params.id, req.body, req.user.id);
  return sendCreated(res, {
    message: 'Ghi nhận xuất/nhập kho vật tư thành công',
    data: result,
  });
});

export default {
  listSupplies,
  getSupplyById,
  createSupply,
  updateSupply,
  deleteSupply,
  logSupplyUsage,
};
