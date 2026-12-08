import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import appConfig, { ROLES } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { User, Cart } from '../models/index.js';

const sanitizeUser = (user) => {
  const plain = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  delete plain.password_hash;
  return plain;
};

const generateTokens = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, appConfig.jwt.secret, {
    expiresIn: appConfig.jwt.expiresIn,
  });

  const refreshToken = jwt.sign(payload, appConfig.jwt.refreshSecret, {
    expiresIn: appConfig.jwt.refreshExpiresIn,
  });

  return { accessToken, refreshToken };
};

export const register = async ({ full_name, email, password, phone, address }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('Email này đã được đăng ký', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const password_hash = await bcrypt.hash(password, appConfig.bcryptSaltRounds);
  const user = await User.create({
    full_name,
    email: normalizedEmail,
    password_hash,
    phone: phone || null,
    address: address || null,
    role: ROLES.CUSTOMER,
    is_active: true,
    last_login_at: new Date(),
  });

  await Cart.create({ user_id: user.id });

  const tokens = generateTokens(user);
  return {
    user: sanitizeUser(user),
    ...tokens,
  };
};

export const login = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ where: { email: normalizedEmail } });

  if (!user) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError('Tài khoản đã bị vô hiệu hóa, vui lòng liên hệ quản trị viên', 403, 'ACCOUNT_DISABLED');
  }

  const isPasswordMatch = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordMatch) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'INVALID_CREDENTIALS');
  }

  await user.update({ last_login_at: new Date() });

  const tokens = generateTokens(user);
  return {
    user: sanitizeUser(user),
    ...tokens,
  };
};

export const refreshAccessToken = async (refreshToken) => {
  try {
    const decoded = jwt.verify(refreshToken, appConfig.jwt.refreshSecret);
    const user = await User.findByPk(decoded.id);

    if (!user || !user.is_active) {
      throw new AppError('Tài khoản không hợp lệ hoặc đã bị khóa', 401, 'INVALID_REFRESH_TOKEN');
    }

    const tokens = generateTokens(user);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Refresh token không hợp lệ hoặc đã hết hạn', 401, 'INVALID_REFRESH_TOKEN');
  }
};

export const getProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: { exclude: ['password_hash'] },
  });
  if (!user) {
    throw new AppError('Không tìm thấy thông tin người dùng', 404, 'USER_NOT_FOUND');
  }
  return user;
};

export const updateProfile = async (userId, payload) => {
  const user = await User.findByPk(userId);
  if (!user) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  await user.update({
    ...(payload.full_name !== undefined ? { full_name: payload.full_name } : {}),
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.address !== undefined ? { address: payload.address } : {}),
  });

  return sanitizeUser(user);
};

export const changePassword = async (userId, { current_password, new_password }) => {
  const user = await User.findByPk(userId);
  if (!user) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(current_password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Mật khẩu hiện tại không chính xác', 400, 'WRONG_CURRENT_PASSWORD');
  }

  const password_hash = await bcrypt.hash(new_password, appConfig.bcryptSaltRounds);
  await user.update({ password_hash });

  return { updated: true };
};

export default {
  register,
  login,
  refreshAccessToken,
  getProfile,
  updateProfile,
  changePassword,
};
