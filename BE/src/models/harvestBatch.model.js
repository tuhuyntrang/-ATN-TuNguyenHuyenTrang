import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const HarvestBatch = sequelize.define(
  'HarvestBatch',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    batch_code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    farm_zone_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    season_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    crop_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    planted_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    harvest_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    expiry_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    harvested_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    remaining_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quality_grade: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'A',
      validate: {
        isIn: [['A', 'B', 'C']],
      },
    },
    status: {
      type: DataTypes.STRING(25),
      allowNull: false,
      defaultValue: 'available',
      validate: {
        isIn: [['harvesting', 'available', 'depleted', 'expired', 'recalled']],
      },
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'harvest_batches',
  }
);

export default HarvestBatch;
