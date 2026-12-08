import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import harvestBatchController from '../controllers/harvestBatch.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createHarvestBatchSchema,
  updateHarvestBatchSchema,
} from '../validations/harvestBatch.validation.js';

const router = Router();

// Public traceability endpoint for customers scanning batch code
router.get('/trace/:batchCode', harvestBatchController.traceByBatchCode);

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/', harvestBatchController.listHarvestBatches);
router.get('/:id', validate(idParamSchema), harvestBatchController.getHarvestBatchById);
router.post('/', validate(createHarvestBatchSchema), harvestBatchController.createHarvestBatch);
router.put('/:id', validate(updateHarvestBatchSchema), harvestBatchController.updateHarvestBatch);
router.delete('/:id', validate(idParamSchema), harvestBatchController.deleteHarvestBatch);

export default router;
