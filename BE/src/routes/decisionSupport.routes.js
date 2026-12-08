import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import decisionSupportController from '../controllers/decisionSupport.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import {
  rankCropsQuerySchema,
  supplyAdviceQuerySchema,
  inventoryForecastQuerySchema,
} from '../validations/decision.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/crop-rankings', validate(rankCropsQuerySchema), decisionSupportController.rankCrops);
router.get('/supply-advice', validate(supplyAdviceQuerySchema), decisionSupportController.getSupplyAdvice);
router.get(
  '/inventory-forecast',
  validate(inventoryForecastQuerySchema),
  decisionSupportController.getInventoryForecast
);
router.post('/ai-advice', decisionSupportController.getAiAdvice);

export default router;
