import appConfig from '../config/app.config.js';
import { sendError } from '../utils/apiResponse.js';

export const notFoundHandler = (req, res) =>
  sendError(res, {
    statusCode: 404,
    message: `Không tìm thấy đường dẫn API: ${req.method} ${req.originalUrl}`,
    errorCode: 'ROUTE_NOT_FOUND',
  });

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Đã xảy ra lỗi nội bộ máy chủ';
  let errorCode = err.errorCode || 'INTERNAL_SERVER_ERROR';
  let details = err.details || null;

  // Sequelize validation error
  if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    errorCode = 'DB_VALIDATION_ERROR';
    message = 'Dữ liệu không thỏa mãn ràng buộc cơ sở dữ liệu';
    details = err.errors.map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    errorCode = 'DUPLICATE_RESOURCE';
    message = 'Dữ liệu đã tồn tại trong hệ thống';
    details = err.errors.map((e) => ({
      field: e.path,
      value: e.value,
      message: `${e.path} đã được sử dụng`,
    }));
  } else if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 400;
    errorCode = 'FOREIGN_KEY_CONSTRAINT';
    message = 'Dữ liệu tham chiếu không tồn tại hoặc đang được sử dụng ở bản ghi khác';
  } else if (err.name === 'SequelizeDatabaseError') {
    statusCode = 400;
    errorCode = 'DATABASE_ERROR';
    if (err.parent?.code === '22P02') {
      message = 'Định dạng dữ liệu truy vấn không hợp lệ (invalid input syntax)';
    } else if (err.parent?.code === '23514') {
      message = 'Dữ liệu vi phạm điều kiện kiểm tra (CHECK constraint)';
    } else if (appConfig.nodeEnv !== 'development') {
      message = 'Lỗi truy vấn cơ sở dữ liệu PostgreSQL';
    }
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorCode = 'INVALID_TOKEN';
    message = 'Token xác thực không hợp lệ';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorCode = 'TOKEN_EXPIRED';
    message = 'Token xác thực đã hết hạn';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    errorCode = 'FILE_UPLOAD_ERROR';
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Kích thước mỗi ảnh không được vượt quá 5MB';
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Tối đa 10 ảnh cho mỗi lần tải lên';
    } else {
      message = 'Lỗi tải tệp hình ảnh lên máy chủ';
    }
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    errorCode = 'INVALID_JSON';
    message = 'Nội dung JSON gửi lên không đúng cú pháp';
  }

  if (appConfig.nodeEnv === 'development' && statusCode >= 500) {
    console.error('[ERROR]', err);
  }

  return sendError(res, {
    statusCode,
    message,
    errorCode,
    details,
  });
};

export default {
  notFoundHandler,
  errorHandler,
};
