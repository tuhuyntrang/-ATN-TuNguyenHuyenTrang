import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import cropController from '../controllers/crop.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createCropSchema,
  updateCropSchema,
  upsertCropSupplyNormSchema,
  aiSuggestCropSchema,
} from '../validations/crop.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/', cropController.listCrops);
router.post('/ai-suggest', validate(aiSuggestCropSchema), cropController.suggestCropProfile);
router.get('/:id', validate(idParamSchema), cropController.getCropById);
router.post('/', validate(createCropSchema), cropController.createCrop);
router.put('/:id', validate(updateCropSchema), cropController.updateCrop);
router.delete('/:id', authorize(ROLES.ADMIN), validate(idParamSchema), cropController.deleteCrop);
router.post('/:id/supply-norms', validate(upsertCropSupplyNormSchema), cropController.upsertCropSupplyNorm);

export default router;
