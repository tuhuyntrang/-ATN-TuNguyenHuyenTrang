import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { uploadProductImages } from '../middlewares/upload.middleware.js';
import uploadController from '../controllers/upload.controller.js';

const router = Router();

router.post(
  '/products',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  uploadProductImages,
  uploadController.uploadProductImagesHandler
);

export default router;
