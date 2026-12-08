import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import appConfig, { ORDER_STATUS } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { Order } from '../models/index.js';
import orderService from '../services/order.service.js';
import vnpayService from '../services/vnpay.service.js';

export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.user.id, req.body);
  return sendCreated(res, {
    message: 'Đặt đơn hàng thành công',
    data: order,
  });
});

export const listOrders = asyncHandler(async (req, res) => {
  const { items, meta } = await orderService.listOrders(req.query, req.user);
  return sendSuccess(res, {
    message: 'Lấy danh sách đơn hàng thành công',
    data: items,
    meta,
  });
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id, req.user);
  return sendSuccess(res, {
    message: 'Lấy chi tiết đơn hàng thành công',
    data: order,
  });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật trạng thái đơn hàng thành công',
    data: order,
  });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrderByCustomer(
    req.params.id,
    req.user.id,
    req.body.reason
  );
  return sendSuccess(res, {
    message: 'Đã hủy đơn hàng thành công',
    data: order,
  });
});

export const createVnpayPaymentUrl = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id, req.user);

  if (order.status === ORDER_STATUS.CANCELLED) {
    throw new AppError('Không thể thanh toán đơn hàng đã bị hủy', 400, 'ORDER_CANCELLED');
  }
  if (order.payment_status === 'paid') {
    throw new AppError('Đơn hàng này đã được thanh toán', 400, 'ORDER_ALREADY_PAID');
  }

  if (order.payment_method !== 'vnpay') {
    await Order.update({ payment_method: 'vnpay' }, { where: { id: order.id } });
  }

  const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '127.0.0.1';
  const result = vnpayService.createPaymentUrl({
    order,
    ipAddr: clientIp,
    locale: req.body?.locale || 'vn',
    bankCode: req.body?.bank_code || '',
  });

  return sendSuccess(res, {
    message: 'Tạo liên kết thanh toán VNPay thành công',
    data: {
      order_id: order.id,
      order_code: order.order_code,
      amount: result.amount,
      txn_ref: result.txn_ref,
      payment_url: result.payment_url,
    },
  });
});

export const handleVnpayReturn = asyncHandler(async (req, res) => {
  const verification = vnpayService.verifyReturnUrl(req.query);
  const frontendBase = appConfig.frontendUrl.replace(/\/$/, '');

  let order = null;
  if (verification.orderId) {
    order = await Order.findByPk(verification.orderId);
  }

  if (verification.isSuccess && order) {
    const expectedAmount = Math.round(Number(order.total_amount));
    if (verification.amountVnd === expectedAmount) {
      if (order.payment_status !== 'paid') {
        const updatePayload = {
          payment_status: 'paid',
          payment_method: 'vnpay',
        };
        if (order.status === ORDER_STATUS.PENDING) {
          updatePayload.status = ORDER_STATUS.CONFIRMED;
          updatePayload.confirmed_at = new Date();
        }
        await order.update(updatePayload);
      }

      const params = new URLSearchParams({
        vnpay: 'success',
        order_id: String(order.id),
        order_code: order.order_code,
        amount: String(expectedAmount),
        txn: verification.transactionNo || verification.txnRef,
        bank: verification.bankCode || '',
      });
      return res.redirect(`${frontendBase}/cart?${params.toString()}`);
    }
  }

  const failParams = new URLSearchParams({
    vnpay: 'failed',
    code: verification.isValid ? verification.responseCode : '97',
    message: verification.isValid ? verification.message : 'Chữ ký xác thực giao dịch không hợp lệ',
    ...(order ? { order_id: String(order.id), order_code: order.order_code } : {}),
  });
  return res.redirect(`${frontendBase}/cart?${failParams.toString()}`);
});

export default {
  createOrder,
  listOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  createVnpayPaymentUrl,
  handleVnpayReturn,
};
