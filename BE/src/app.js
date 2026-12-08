import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import appConfig from './config/app.config.js';
import apiRoutes from './routes/index.js';
import orderController from './controllers/order.controller.js';
import { notFoundHandler, errorHandler } from './middlewares/error.middleware.js';
import { sendSuccess } from './utils/apiResponse.js';

const app = express();

// Security & HTTP middlewares (allow cross-origin images for Next.js frontend)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: appConfig.corsOrigin === '*' ? true : appConfig.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(morgan(appConfig.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Static uploaded product images
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

// Root welcome route
app.get('/', (req, res) =>
  sendSuccess(res, {
    message: 'Chào mừng đến với Smart Farm & Intelligent Recommendation API (PostgreSQL)',
    data: {
      version: '1.0.0',
      api_prefix: appConfig.apiPrefix,
      health_check: `${appConfig.apiPrefix}/health`,
    },
  })
);

// Mount exact VNPay return URL alias (/api/orders/vnpay-return) alongside /api/v1/orders/vnpay-return
app.get('/api/orders/vnpay-return', orderController.handleVnpayReturn);

// Mount all API v1 routes
app.use(appConfig.apiPrefix, apiRoutes);

// 404 & Global Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
