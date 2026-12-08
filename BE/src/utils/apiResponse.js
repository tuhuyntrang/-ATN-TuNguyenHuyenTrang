export const sendSuccess = (
  res,
  { message = 'Thành công', data = null, meta = null, statusCode = 200 } = {}
) => {
  const payload = {
    success: true,
    message,
    data,
  };

  if (meta !== null && meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

export const sendCreated = (res, { message = 'Tạo mới thành công', data = null, meta = null } = {}) =>
  sendSuccess(res, { message, data, meta, statusCode: 201 });

export const sendError = (
  res,
  {
    message = 'Đã xảy ra lỗi hệ thống',
    errorCode = 'INTERNAL_SERVER_ERROR',
    statusCode = 500,
    details = null,
  } = {}
) => {
  const payload = {
    success: false,
    message,
    errorCode,
  };

  if (details !== null && details !== undefined) {
    payload.details = details;
  }

  return res.status(statusCode).json(payload);
};

export default {
  sendSuccess,
  sendCreated,
  sendError,
};
