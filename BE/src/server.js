import app from './app.js';
import appConfig from './config/app.config.js';
import { testDatabaseConnection } from './config/database.js';
import './models/index.js';

const startServer = async () => {
  try {
    await testDatabaseConnection();
    console.log('✅ Kết nối cơ sở dữ liệu PostgreSQL thành công.');

    const server = app.listen(appConfig.port, () => {
      console.log(
        `🚀 Smart Farm Backend đang chạy tại http://localhost:${appConfig.port}${appConfig.apiPrefix} (${appConfig.nodeEnv})`
      );
    });

    const gracefulShutdown = (signal) => {
      console.log(`\n⚠️ Nhận tín hiệu ${signal}, đang đóng máy chủ...`);
      server.close(() => {
        console.log('👋 Máy chủ đã dừng an toàn.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Không thể khởi động máy chủ hoặc kết nối PostgreSQL:', error.message);
    process.exit(1);
  }
};

startServer();
