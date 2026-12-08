import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const UserInteraction = sequelize.define(
  'UserInteraction',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    session_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    interaction_type: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isIn: [['view', 'click', 'search', 'add_to_cart', 'purchase', 'review']],
      },
    },
    weight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 1.0,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
  },
  {
    tableName: 'user_interactions',
  }
);

export default UserInteraction;
