import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Supply = sequelize.define(
  'Supply',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    sku: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    supply_type: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isIn: [['seed', 'fertilizer', 'pesticide', 'substrate', 'tool']],
      },
    },
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    stock_quantity: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    min_stock_threshold: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 10,
    },
    unit_cost: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    lead_time_days: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5,
    },
    supplier_name: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    expiry_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'supplies',
  }
);

export default Supply;
