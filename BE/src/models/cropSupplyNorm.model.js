import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const CropSupplyNorm = sequelize.define(
  'CropSupplyNorm',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    crop_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    supply_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quantity_per_100sqm: {
      type: DataTypes.DECIMAL(10, 3),
      allowNull: false,
    },
    application_stage: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: 'Chăm sóc định kỳ',
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'crop_supply_norms',
  }
);

export default CropSupplyNorm;
