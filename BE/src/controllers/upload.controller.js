import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/appError.js';
import { sendCreated } from '../utils/apiResponse.js';

export const uploadProductImagesHandler = asyncHandler(async (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    throw new AppError('Vui lòng chọn ít nhất 1 hình ảnh để tải lên', 400, 'NO_FILES_UPLOADED');
  }

  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const uploaded = files.map((file) => {
    const relativePath = `/uploads/products/${file.filename}`;
    return {
      filename: file.filename,
      original_name: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
      path: relativePath,
      url: `${baseUrl}${relativePath}`,
    };
  });

  return sendCreated(res, {
    message: `Đã tải lên ${uploaded.length} hình ảnh thành công`,
    data: {
      urls: uploaded.map((item) => item.url),
      files: uploaded,
    },
  });
});

export default {
  uploadProductImagesHandler,
};
