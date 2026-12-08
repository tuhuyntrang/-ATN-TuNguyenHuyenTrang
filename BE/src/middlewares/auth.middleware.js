import jwt from 'jsonwebtoken';
import appConfig from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { User } from '../models/index.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim();
};

export const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(
        new AppError('Vui lòng đăng nhập để truy cập tài nguyên này', 401, 'UNAUTHORIZED')
      );
    }

    const decoded = jwt.verify(token, appConfig.jwt.secret);
    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password_hash'] },
    });

    if (!user) {
      return next(new AppError('Tài khoản không tồn tại hoặc đã bị xóa', 401, 'USER_NOT_FOUND'));
    }

    if (!user.is_active) {
      return next(new AppError('Tài khoản của bạn đã bị khóa', 403, 'ACCOUNT_DISABLED'));
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401, 'TOKEN_EXPIRED'));
    }
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Token xác thực không hợp lệ', 401, 'INVALID_TOKEN'));
    }
    return next(error);
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, appConfig.jwt.secret);
    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password_hash'] },
    });

    req.user = user && user.is_active ? user : null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
};

export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        'Bạn không có quyền thực hiện thao tác này',
        403,
        'FORBIDDEN'
      )
    );
  }

  return next();
};

export default {
  authenticate,
  optionalAuth,
  authorize,
};
