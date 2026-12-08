import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const isSslEnabled = process.env.DB_SSL === 'true';
const isLoggingEnabled = process.env.DB_LOGGING === 'true';

const sequelize = new Sequelize(
  process.env.DB_NAME || 'smart_farm_db',
  process.env.DB_USER || 'postgres',
  process.env.DB_PASSWORD || 'postgres',
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    logging: isLoggingEnabled ? (msg) => console.log(`[Sequelize] ${msg}`) : false,
    dialectOptions: isSslEnabled
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : {},
    pool: {
      max: 15,
      min: 2,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
    timezone: '+07:00',
  }
);

export const testDatabaseConnection = async () => {
  await sequelize.authenticate();
  return true;
};

export default sequelize;
