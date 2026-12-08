import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import productController from '../controllers/product.controller.js';
import { authenticate, optionalAuth, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  listProductsQuerySchema,
  createProductSchema,
  updateProductSchema,
} from '../validations/product.validation.js';

const router = Router();

router.get('/', optionalAuth, validate(listProductsQuerySchema), productController.listProducts);
router.get('/:idOrSlug', optionalAuth, productController.getProductDetail);

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(createProductSchema),
  productController.createProduct
);
router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(updateProductSchema),
  productController.updateProduct
);
router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(idParamSchema),
  productController.deleteProduct
);

export default router;
