import crypto from 'crypto';
import appConfig from '../config/app.config.js';
import AppError from '../utils/appError.js';

const VNPAY_RESPONSE_MESSAGES = {
  '00': 'Giao dịch thành công',
  '07': 'Trừ tiền thành công nhưng giao dịch bị nghi ngờ',
  '09': 'Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking',
  '10': 'Xác thực thông tin thẻ/tài khoản không đúng quá 3 lần',
  '11': 'Đã hết hạn chờ thanh toán. Vui lòng thực hiện lại giao dịch',
  '12': 'Thẻ/Tài khoản của khách hàng bị khóa',
  '13': 'Nhập sai mật khẩu xác thực giao dịch (OTP)',
  '24': 'Khách hàng đã hủy giao dịch thanh toán',
  '51': 'Tài khoản không đủ số dư để thực hiện giao dịch',
  '65': 'Tài khoản đã vượt quá hạn mức giao dịch trong ngày',
  '75': 'Ngân hàng thanh toán đang bảo trì',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định',
  '99': 'Giao dịch không thành công. Vui lòng thử lại',
};

const pad = (n) => (n < 10 ? `0${n}` : `${n}`);

// Format YYYYMMDDHHmmss strictly in Vietnam timezone (UTC+7)
const formatVnDate = (date = new Date()) => {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return (
    vnTime.getUTCFullYear() +
    pad(vnTime.getUTCMonth() + 1) +
    pad(vnTime.getUTCDate()) +
    pad(vnTime.getUTCHours()) +
    pad(vnTime.getUTCMinutes()) +
    pad(vnTime.getUTCSeconds())
  );
};

const sortObject = (obj) => {
  const sorted = {};
  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      sorted[key] = obj[key];
    }
  }
  return sorted;
};

const buildQueryString = (params) =>
  Object.keys(params)
    .map((key) => `${key}=${encodeURIComponent(String(params[key])).replace(/%20/g, '+')}`)
    .join('&');

const normalizeIpAddress = (rawIp) => {
  const ip = String(rawIp || '').split(',')[0].trim();
  if (!ip || ip === '::1' || ip === '::ffff:127.0.0.1') return '127.0.0.1';
  if (ip.startsWith('::ffff:')) return ip.replace('::ffff:', '');
  return ip;
};

export const createPaymentUrl = ({ order, ipAddr, locale = 'vn', bankCode = '' }) => {
  const tmnCode = appConfig.vnpay.tmnCode;
  const secretKey = appConfig.vnpay.hashSecret;
  const vnpUrl = appConfig.vnpay.url;
  const returnUrl = appConfig.vnpay.returnUrl;

  if (!tmnCode || !secretKey || !vnpUrl || !returnUrl) {
    throw new AppError('Chưa cấu hình đầy đủ thông số thanh toán VNPay', 500, 'VNPAY_CONFIG_MISSING');
  }

  const amountVnd = Math.round(Number(order.total_amount));
  if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
    throw new AppError('Số tiền thanh toán không hợp lệ', 400, 'INVALID_PAYMENT_AMOUNT');
  }

  const now = new Date();
  const createDate = formatVnDate(now);
  const expireDate = formatVnDate(new Date(now.getTime() + 15 * 60 * 1000));
  // Unique alphanumeric TxnRef encoding order.id so retries never collide on VNPay
  const txnRef = `${order.id}T${Date.now().toString().slice(-6)}`;

  let vnpParams = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: tmnCode,
    vnp_Locale: locale === 'en' ? 'en' : 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: `Thanh toan don hang ${order.order_code}`,
    vnp_OrderType: 'other',
    vnp_Amount: amountVnd * 100,
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: normalizeIpAddress(ipAddr),
    vnp_CreateDate: createDate,
    vnp_ExpireDate: expireDate,
  };

  if (bankCode) {
    vnpParams.vnp_BankCode = bankCode;
  }

  vnpParams = sortObject(vnpParams);
  const signData = buildQueryString(vnpParams);
  const signed = crypto
    .createHmac('sha512', secretKey)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');

  vnpParams.vnp_SecureHash = signed;
  const finalQuery = buildQueryString(vnpParams);

  return {
    payment_url: `${vnpUrl}?${finalQuery}`,
    txn_ref: txnRef,
    amount: amountVnd,
  };
};

export const verifyReturnUrl = (queryParams) => {
  const secretKey = appConfig.vnpay.hashSecret;
  const cloned = { ...queryParams };
  const secureHash = String(cloned.vnp_SecureHash || '');

  delete cloned.vnp_SecureHash;
  delete cloned.vnp_SecureHashType;

  const sortedParams = sortObject(cloned);
  const signData = buildQueryString(sortedParams);
  const signed = crypto
    .createHmac('sha512', secretKey)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');

  const isValid =
    secureHash.length === signed.length &&
    crypto.timingSafeEqual(Buffer.from(secureHash.toLowerCase()), Buffer.from(signed.toLowerCase()));

  const txnRef = String(queryParams.vnp_TxnRef || '');
  const orderId = Number.parseInt(txnRef.split('T')[0], 10);
  const responseCode = String(queryParams.vnp_ResponseCode || '99');
  const transactionStatus = String(queryParams.vnp_TransactionStatus || responseCode);

  return {
    isValid,
    isSuccess: isValid && responseCode === '00' && transactionStatus === '00',
    orderId: Number.isInteger(orderId) && orderId > 0 ? orderId : null,
    txnRef,
    transactionNo: String(queryParams.vnp_TransactionNo || ''),
    bankCode: String(queryParams.vnp_BankCode || ''),
    amountVnd: Math.round(Number(queryParams.vnp_Amount || 0) / 100),
    responseCode,
    message: VNPAY_RESPONSE_MESSAGES[responseCode] || VNPAY_RESPONSE_MESSAGES['99'],
  };
};

export default {
  createPaymentUrl,
  verifyReturnUrl,
};
