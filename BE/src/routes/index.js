import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import categoryRoutes from './category.routes.js';
import productRoutes from './product.routes.js';
import cartRoutes from './cart.routes.js';
import orderRoutes from './order.routes.js';
import reviewRoutes from './review.routes.js';
import recommendationRoutes from './recommendation.routes.js';
import farmZoneRoutes from './farmZone.routes.js';
import seasonRoutes from './season.routes.js';
import cropRoutes from './crop.routes.js';
import supplyRoutes from './supply.routes.js';
import harvestBatchRoutes from './harvestBatch.routes.js';
import decisionSupportRoutes from './decisionSupport.routes.js';
import chatbotRoutes from './chatbot.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import uploadRoutes from './upload.routes.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/health', (req, res) =>
  sendSuccess(res, {
    message: 'Smart Farm API đang hoạt động ổn định',
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  })
);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/reviews', reviewRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/farm-zones', farmZoneRoutes);
router.use('/seasons', seasonRoutes);
router.use('/crops', cropRoutes);
router.use('/supplies', supplyRoutes);
router.use('/harvest-batches', harvestBatchRoutes);
router.use('/decision-support', decisionSupportRoutes);
router.use('/chatbot', chatbotRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/uploads', uploadRoutes);

export default router;
