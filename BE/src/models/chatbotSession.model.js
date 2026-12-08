import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const ChatbotSession = sequelize.define(
  'ChatbotSession',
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
    session_token: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    role_context: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'customer',
      validate: {
        isIn: [['customer', 'manager', 'admin']],
      },
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: {
        isIn: [['active', 'closed']],
      },
    },
  },
  {
    tableName: 'chatbot_sessions',
  }
);

export default ChatbotSession;
