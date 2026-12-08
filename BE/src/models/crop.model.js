import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Crop = sequelize.define(
  'Crop',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    code: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    variety: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    category_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    suitable_soil_types: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    min_ph: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 5.5,
    },
    max_ph: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 7.5,
    },
    suitable_seasons: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    growth_days: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    expected_yield_kg_per_sqm: {
      type: DataTypes.DECIMAL(10, 3),
      allowNull: false,
    },
    estimated_cost_per_sqm: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    expected_price_per_kg: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    market_demand_index: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 70.0,
    },
    water_need_level: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'medium',
      validate: {
        isIn: [['low', 'medium', 'high']],
      },
    },
    care_guide: {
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
    tableName: 'crops',
  }
);

export default Crop;
