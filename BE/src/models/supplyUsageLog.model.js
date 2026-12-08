import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const SupplyUsageLog = sequelize.define(
  'SupplyUsageLog',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    supply_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    farm_zone_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    season_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    crop_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    action_type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['import', 'usage', 'adjustment']],
      },
    },
    quantity: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    usage_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    performed_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'supply_usage_logs',
  }
);

export default SupplyUsageLog;
