import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import harvestBatchService from '../services/harvestBatch.service.js';

export const listHarvestBatches = asyncHandler(async (req, res) => {
  const { items, meta } = await harvestBatchService.listHarvestBatches(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách lô thu hoạch thành công',
    data: items,
    meta,
  });
});

export const getHarvestBatchById = asyncHandler(async (req, res) => {
  const item = await harvestBatchService.getHarvestBatchById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết lô thu hoạch thành công',
    data: item,
  });
});

export const traceByBatchCode = asyncHandler(async (req, res) => {
  const trace = await harvestBatchService.traceByBatchCode(req.params.batchCode);
  return sendSuccess(res, {
    message: 'Truy xuất nguồn gốc lô thu hoạch thành công',
    data: trace,
  });
});

export const createHarvestBatch = asyncHandler(async (req, res) => {
  const item = await harvestBatchService.createHarvestBatch(req.body);
  return sendCreated(res, {
    message: 'Tạo lô thu hoạch mới thành công',
    data: item,
  });
});

export const updateHarvestBatch = asyncHandler(async (req, res) => {
  const item = await harvestBatchService.updateHarvestBatch(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật lô thu hoạch thành công',
    data: item,
  });
});

export const deleteHarvestBatch = asyncHandler(async (req, res) => {
  const result = await harvestBatchService.deleteHarvestBatch(req.params.id);
  return sendSuccess(res, {
    message: 'Đã xóa lô thu hoạch và đồng bộ lại tồn kho thành công',
    data: result,
  });
});

export default {
  listHarvestBatches,
  getHarvestBatchById,
  traceByBatchCode,
  createHarvestBatch,
  updateHarvestBatch,
  deleteHarvestBatch,
};
