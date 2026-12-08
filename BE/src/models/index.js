import sequelize from '../config/database.js';

import User from './user.model.js';
import Category from './category.model.js';
import FarmZone from './farmZone.model.js';
import Season from './season.model.js';
import Crop from './crop.model.js';
import Supply from './supply.model.js';
import CropSupplyNorm from './cropSupplyNorm.model.js';
import SupplyUsageLog from './supplyUsageLog.model.js';
import Product from './product.model.js';
import HarvestBatch from './harvestBatch.model.js';
import Cart from './cart.model.js';
import CartItem from './cartItem.model.js';
import Order from './order.model.js';
import OrderItem from './orderItem.model.js';
import Review from './review.model.js';
import UserInteraction from './userInteraction.model.js';
import ChatbotSession from './chatbotSession.model.js';
import ChatbotMessage from './chatbotMessage.model.js';

// ==================== USER ASSOCIATIONS ====================
User.hasMany(FarmZone, { foreignKey: 'manager_id', as: 'managedZones' });
FarmZone.belongsTo(User, { foreignKey: 'manager_id', as: 'manager' });

User.hasOne(Cart, { foreignKey: 'user_id', as: 'cart' });
Cart.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(Order, { foreignKey: 'user_id', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'user_id', as: 'customer' });

User.hasMany(Review, { foreignKey: 'user_id', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(UserInteraction, { foreignKey: 'user_id', as: 'interactions' });
UserInteraction.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(SupplyUsageLog, { foreignKey: 'performed_by', as: 'supplyLogs' });
SupplyUsageLog.belongsTo(User, { foreignKey: 'performed_by', as: 'performer' });

User.hasMany(ChatbotSession, { foreignKey: 'user_id', as: 'chatbotSessions' });
ChatbotSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// ==================== CATEGORY & CROP & PRODUCT ====================
Category.hasMany(Product, { foreignKey: 'category_id', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });

Category.hasMany(Crop, { foreignKey: 'category_id', as: 'crops' });
Crop.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });

Crop.hasMany(Product, { foreignKey: 'crop_id', as: 'products' });
Product.belongsTo(Crop, { foreignKey: 'crop_id', as: 'crop' });

// ==================== FARM MANAGEMENT & SUPPLIES ====================
FarmZone.belongsTo(Crop, { foreignKey: 'current_crop_id', as: 'currentCrop' });
Crop.hasMany(FarmZone, { foreignKey: 'current_crop_id', as: 'activeZones' });

FarmZone.belongsTo(Season, { foreignKey: 'current_season_id', as: 'currentSeason' });
Season.hasMany(FarmZone, { foreignKey: 'current_season_id', as: 'activeZones' });

Crop.hasMany(CropSupplyNorm, { foreignKey: 'crop_id', as: 'supplyNorms' });
CropSupplyNorm.belongsTo(Crop, { foreignKey: 'crop_id', as: 'crop' });

Supply.hasMany(CropSupplyNorm, { foreignKey: 'supply_id', as: 'cropNorms' });
CropSupplyNorm.belongsTo(Supply, { foreignKey: 'supply_id', as: 'supply' });

Supply.hasMany(SupplyUsageLog, { foreignKey: 'supply_id', as: 'usageLogs' });
SupplyUsageLog.belongsTo(Supply, { foreignKey: 'supply_id', as: 'supply' });

FarmZone.hasMany(SupplyUsageLog, { foreignKey: 'farm_zone_id', as: 'supplyLogs' });
SupplyUsageLog.belongsTo(FarmZone, { foreignKey: 'farm_zone_id', as: 'farmZone' });

Season.hasMany(SupplyUsageLog, { foreignKey: 'season_id', as: 'supplyLogs' });
SupplyUsageLog.belongsTo(Season, { foreignKey: 'season_id', as: 'season' });

Crop.hasMany(SupplyUsageLog, { foreignKey: 'crop_id', as: 'supplyLogs' });
SupplyUsageLog.belongsTo(Crop, { foreignKey: 'crop_id', as: 'crop' });

// ==================== HARVEST BATCHES (TRACEABILITY) ====================
FarmZone.hasMany(HarvestBatch, { foreignKey: 'farm_zone_id', as: 'harvestBatches' });
HarvestBatch.belongsTo(FarmZone, { foreignKey: 'farm_zone_id', as: 'farmZone' });

Season.hasMany(HarvestBatch, { foreignKey: 'season_id', as: 'harvestBatches' });
HarvestBatch.belongsTo(Season, { foreignKey: 'season_id', as: 'season' });

Crop.hasMany(HarvestBatch, { foreignKey: 'crop_id', as: 'harvestBatches' });
HarvestBatch.belongsTo(Crop, { foreignKey: 'crop_id', as: 'crop' });

Product.hasMany(HarvestBatch, { foreignKey: 'product_id', as: 'harvestBatches' });
HarvestBatch.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

// ==================== CART & ORDER & TRACEABLE ORDER ITEMS ====================
Cart.hasMany(CartItem, { foreignKey: 'cart_id', as: 'items' });
CartItem.belongsTo(Cart, { foreignKey: 'cart_id', as: 'cart' });

Product.hasMany(CartItem, { foreignKey: 'product_id', as: 'cartItems' });
CartItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

Order.hasMany(OrderItem, { foreignKey: 'order_id', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });

Product.hasMany(OrderItem, { foreignKey: 'product_id', as: 'orderItems' });
OrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

HarvestBatch.hasMany(OrderItem, { foreignKey: 'harvest_batch_id', as: 'orderItems' });
OrderItem.belongsTo(HarvestBatch, { foreignKey: 'harvest_batch_id', as: 'harvestBatch' });

// ==================== REVIEWS & INTERACTIONS ====================
Product.hasMany(Review, { foreignKey: 'product_id', as: 'reviews' });
Review.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

Order.hasMany(Review, { foreignKey: 'order_id', as: 'reviews' });
Review.belongsTo(Order, { foreignKey: 'order_id', as: 'order' });

Product.hasMany(UserInteraction, { foreignKey: 'product_id', as: 'interactions' });
UserInteraction.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

// ==================== CHATBOT ====================
ChatbotSession.hasMany(ChatbotMessage, { foreignKey: 'session_id', as: 'messages' });
ChatbotMessage.belongsTo(ChatbotSession, { foreignKey: 'session_id', as: 'session' });

export {
  sequelize,
  User,
  Category,
  FarmZone,
  Season,
  Crop,
  Supply,
  CropSupplyNorm,
  SupplyUsageLog,
  Product,
  HarvestBatch,
  Cart,
  CartItem,
  Order,
  OrderItem,
  Review,
  UserInteraction,
  ChatbotSession,
  ChatbotMessage,
};

export default {
  sequelize,
  User,
  Category,
  FarmZone,
  Season,
  Crop,
  Supply,
  CropSupplyNorm,
  SupplyUsageLog,
  Product,
  HarvestBatch,
  Cart,
  CartItem,
  Order,
  OrderItem,
  Review,
  UserInteraction,
  ChatbotSession,
  ChatbotMessage,
};
