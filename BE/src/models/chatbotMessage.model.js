import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const ChatbotMessage = sequelize.define(
  'ChatbotMessage',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    session_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    sender: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['user', 'assistant', 'system']],
      },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    intent: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    suggested_products: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    pending_action: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: null,
    },
    action_status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'none',
      validate: {
        isIn: [['none', 'pending', 'confirmed', 'rejected', 'expired']],
      },
    },
  },
  {
    tableName: 'chatbot_messages',
  }
);

export default ChatbotMessage;
