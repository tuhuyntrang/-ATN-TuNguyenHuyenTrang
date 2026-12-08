import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import dashboardController from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/overview', dashboardController.getOverview);
router.get('/trends', dashboardController.getTrends);

export default router;
