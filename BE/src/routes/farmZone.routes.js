import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import farmZoneController from '../controllers/farmZone.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createFarmZoneSchema,
  updateFarmZoneSchema,
} from '../validations/farmZone.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/', farmZoneController.listFarmZones);
router.get('/:id', validate(idParamSchema), farmZoneController.getFarmZoneById);
router.post('/', validate(createFarmZoneSchema), farmZoneController.createFarmZone);
router.put('/:id', validate(updateFarmZoneSchema), farmZoneController.updateFarmZone);
router.delete('/:id', authorize(ROLES.ADMIN), validate(idParamSchema), farmZoneController.deleteFarmZone);

export default router;
