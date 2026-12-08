import dotenv from 'dotenv';

dotenv.config();

export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  MANAGER: 'manager',
  ADMIN: 'admin',
});

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  PACKING: 'packing',
  SHIPPING: 'shipping',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

export const ORDER_STATUS_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.CONFIRMED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.CONFIRMED]: [ORDER_STATUS.PACKING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PACKING]: [ORDER_STATUS.SHIPPING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.SHIPPING]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

export const INTERACTION_TYPES = Object.freeze({
  VIEW: 'view',
  CLICK: 'click',
  SEARCH: 'search',
  ADD_TO_CART: 'add_to_cart',
  PURCHASE: 'purchase',
  REVIEW: 'review',
});

export const INTERACTION_WEIGHTS = Object.freeze({
  view: 1.0,
  click: 1.5,
  search: 2.0,
  add_to_cart: 3.5,
  review: 4.0,
  purchase: 6.0,
});

export const RECOMMENDATION_WEIGHTS = Object.freeze({
  history: 0.35,
  content: 0.25,
  season: 0.20,
  stock: 0.10,
  popularity: 0.10,
});

export const DECISION_WEIGHTS = Object.freeze({
  seasonFit: 0.25,
  soilFit: 0.20,
  profitability: 0.25,
  cycleEfficiency: 0.10,
  marketDemand: 0.20,
});

const appConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,
  jwt: {
    secret: process.env.JWT_SECRET || 'smart_farm_default_jwt_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'smart_farm_default_refresh_secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  chatbot: {
    actionTtlMinutes: Number(process.env.CHATBOT_ACTION_TTL_MINUTES) || 15,
  },
  ai: {
    groqApiKey: process.env.GROQ_API_KEY || '',
    groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20000,
  },
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  vnpay: {
    tmnCode: process.env.VNP_TMNCODE || '',
    hashSecret: process.env.VNP_HASHSECRET || '',
    url: process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    returnUrl: process.env.VNP_RETURNURL || 'http://localhost:5000/api/orders/vnpay-return',
    apiUrl: process.env.VNP_API_URL || 'https://sandbox.vnpayment.vn/merchant_webapi/api.html',
  },
};

export default appConfig;
