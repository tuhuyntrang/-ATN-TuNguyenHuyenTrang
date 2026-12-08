import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const FarmZone = sequelize.define(
  'FarmZone',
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
    area_sqm: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    soil_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    soil_ph: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 6.5,
    },
    irrigation_type: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    location_note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: {
        isIn: [['active', 'fallow', 'maintenance']],
      },
    },
    manager_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    current_crop_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    current_season_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    planted_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
  },
  {
    tableName: 'farm_zones',
  }
);

export default FarmZone;
