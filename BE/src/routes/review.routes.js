import { Router } from 'express';
import reviewController from '../controllers/review.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import { createReviewSchema } from '../validations/interaction.validation.js';

const router = Router();

router.get('/product/:productId', reviewController.listProductReviews);
router.post('/', authenticate, validate(createReviewSchema), reviewController.upsertReview);
router.delete('/:id', authenticate, validate(idParamSchema), reviewController.deleteReview);

export default router;
