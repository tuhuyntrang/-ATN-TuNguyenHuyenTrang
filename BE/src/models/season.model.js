import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Season = sequelize.define(
  'Season',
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
    season_type: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isIn: [['xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam']],
      },
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    avg_temperature: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    avg_rainfall_mm: {
      type: DataTypes.DECIMAL(7, 2),
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'planned',
      validate: {
        isIn: [['planned', 'active', 'completed']],
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'seasons',
  }
);

export default Season;
