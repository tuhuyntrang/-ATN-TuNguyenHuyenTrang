import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import AppError from '../utils/appError.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
const PRODUCT_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'products');

fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
    cb(null, PRODUCT_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(rawExt) ? rawExt : '.jpg';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `prod-${unique}${safeExt}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new AppError(
        'Chỉ hỗ trợ tải lên tệp hình ảnh (JPG, PNG, WEBP, GIF)',
        400,
        'INVALID_FILE_TYPE'
      )
    );
  }
  return cb(null, true);
};

export const uploadProductImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB mỗi ảnh
    files: 10, // tối đa 10 ảnh mỗi lần tải
  },
}).array('images', 10);

export { UPLOAD_ROOT, PRODUCT_UPLOAD_DIR };
export default {
  uploadProductImages,
  UPLOAD_ROOT,
  PRODUCT_UPLOAD_DIR,
};
