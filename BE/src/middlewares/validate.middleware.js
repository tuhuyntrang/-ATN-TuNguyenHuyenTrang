import AppError from '../utils/appError.js';

const validate = (schemas = {}) => (req, res, next) => {
  const targets = ['params', 'query', 'body'];
  const validationErrors = [];

  for (const target of targets) {
    if (!schemas[target]) continue;

    const { error, value } = schemas[target].validate(req[target], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      error.details.forEach((detail) => {
        validationErrors.push({
          location: target,
          field: detail.path.join('.'),
          message: detail.message,
        });
      });
    } else {
      req[target] = value;
    }
  }

  if (validationErrors.length > 0) {
    return next(
      new AppError(
        'Dữ liệu đầu vào không hợp lệ',
        400,
        'VALIDATION_ERROR',
        validationErrors
      )
    );
  }

  return next();
};

export default validate;
