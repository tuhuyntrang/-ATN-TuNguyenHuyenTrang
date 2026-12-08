import { Router } from 'express';
import recommendationController from '../controllers/recommendation.controller.js';
import { optionalAuth } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import {
  trackInteractionSchema,
  recommendationQuerySchema,
} from '../validations/interaction.validation.js';

const router = Router();

router.get(
  '/',
  optionalAuth,
  validate(recommendationQuerySchema),
  recommendationController.getRecommendations
);
router.get('/similar/:productId', recommendationController.getSimilarProducts);
router.post(
  '/interactions',
  optionalAuth,
  validate(trackInteractionSchema),
  recommendationController.trackInteraction
);

export default router;
