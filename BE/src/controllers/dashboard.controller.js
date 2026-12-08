import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import dashboardService from '../services/dashboard.service.js';

export const getOverview = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAdminOverview();
  return sendSuccess(res, {
    message: 'Lấy dữ liệu tổng quan quản trị thành công',
    data,
  });
});

export const getTrends = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDailyTrends({
    days: req.query.days,
    from_date: req.query.from_date,
    to_date: req.query.to_date,
  });
  return sendSuccess(res, {
    message: 'Lấy xu hướng đơn hàng và tương tác theo ngày thành công',
    data,
  });
});

export default {
  getOverview,
  getTrends,
};
