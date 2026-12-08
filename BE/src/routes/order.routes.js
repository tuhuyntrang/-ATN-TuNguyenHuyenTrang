import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import orderController from '../controllers/order.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  listOrdersQuerySchema,
} from '../validations/order.validation.js';

const router = Router();

// Public VNPay redirect return URL (browser redirected from VNPay sandbox)
router.get('/vnpay-return', orderController.handleVnpayReturn);

router.use(authenticate);

router.get('/', validate(listOrdersQuerySchema), orderController.listOrders);
router.get('/:id', validate(idParamSchema), orderController.getOrderById);
router.post('/', validate(createOrderSchema), orderController.createOrder);
router.post('/:id/vnpay-url', validate(idParamSchema), orderController.createVnpayPaymentUrl);
router.patch('/:id/cancel', validate(cancelOrderSchema), orderController.cancelOrder);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(updateOrderStatusSchema),
  orderController.updateOrderStatus
);

export default router;
