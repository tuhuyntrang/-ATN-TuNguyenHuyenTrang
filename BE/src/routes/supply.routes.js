import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import supplyController from '../controllers/supply.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createSupplySchema,
  updateSupplySchema,
  logSupplyUsageSchema,
} from '../validations/supply.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/', supplyController.listSupplies);
router.get('/:id', validate(idParamSchema), supplyController.getSupplyById);
router.post('/', validate(createSupplySchema), supplyController.createSupply);
router.put('/:id', validate(updateSupplySchema), supplyController.updateSupply);
router.delete('/:id', authorize(ROLES.ADMIN), validate(idParamSchema), supplyController.deleteSupply);
router.post('/:id/logs', validate(logSupplyUsageSchema), supplyController.logSupplyUsage);

export default router;
