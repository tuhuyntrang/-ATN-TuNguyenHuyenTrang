import { INTERACTION_TYPES, INTERACTION_WEIGHTS } from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { Cart, CartItem, Product, Category, UserInteraction } from '../models/index.js';

const getOrCreateCart = async (userId) => {
  const [cart] = await Cart.findOrCreate({
    where: { user_id: userId },
    defaults: { user_id: userId },
  });
  return cart;
};

export const getCart = async (userId) => {
  const cart = await getOrCreateCart(userId);
  const items = await CartItem.findAll({
    where: { cart_id: cart.id },
    include: [
      {
        model: Product,
        as: 'product',
        include: [{ model: Category, as: 'category', attributes: ['id', 'name'] }],
      },
    ],
    order: [['created_at', 'ASC']],
  });

  let subtotal = 0;
  let totalQuantity = 0;
  const formattedItems = items.map((item) => {
    const unitPrice = Number(item.product?.price || 0);
    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;
    totalQuantity += item.quantity;

    return {
      id: item.id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: unitPrice,
      line_total: lineTotal,
      in_stock: (item.product?.stock_quantity || 0) >= item.quantity && Boolean(item.product?.is_active),
      available_stock: item.product?.stock_quantity || 0,
      product: item.product,
    };
  });

  const shippingFee = subtotal === 0 ? 0 : subtotal >= 300000 ? 0 : 25000;

  return {
    cart_id: cart.id,
    items: formattedItems,
    summary: {
      total_items: formattedItems.length,
      total_quantity: totalQuantity,
      subtotal,
      estimated_shipping_fee: shippingFee,
      estimated_total: subtotal + shippingFee,
    },
  };
};

export const addItemToCart = async (userId, { product_id, quantity }, source = 'storefront') => {
  const product = await Product.findByPk(product_id);
  if (!product || !product.is_active) {
    throw new AppError('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh', 404, 'PRODUCT_UNAVAILABLE');
  }

  const cart = await getOrCreateCart(userId);
  const existingItem = await CartItem.findOne({
    where: { cart_id: cart.id, product_id },
  });

  const targetQty = existingItem ? existingItem.quantity + quantity : quantity;
  if (product.stock_quantity < targetQty) {
    throw new AppError(
      `Sản phẩm "${product.name}" chỉ còn ${product.stock_quantity} ${product.unit} trong kho`,
      400,
      'INSUFFICIENT_STOCK'
    );
  }

  if (existingItem) {
    await existingItem.update({ quantity: targetQty });
  } else {
    await CartItem.create({
      cart_id: cart.id,
      product_id,
      quantity,
    });
  }

  await UserInteraction.create({
    user_id: userId,
    product_id,
    interaction_type: INTERACTION_TYPES.ADD_TO_CART,
    weight: INTERACTION_WEIGHTS.add_to_cart,
    metadata: { quantity, source },
  });

  return getCart(userId);
};

export const updateCartItem = async (userId, itemId, quantity) => {
  const cart = await getOrCreateCart(userId);
  const item = await CartItem.findOne({
    where: { id: itemId, cart_id: cart.id },
    include: [{ model: Product, as: 'product' }],
  });

  if (!item) {
    throw new AppError('Không tìm thấy sản phẩm trong giỏ hàng', 404, 'CART_ITEM_NOT_FOUND');
  }

  if (!item.product || !item.product.is_active) {
    throw new AppError('Sản phẩm hiện đã ngừng kinh doanh', 400, 'PRODUCT_UNAVAILABLE');
  }

  if (item.product.stock_quantity < quantity) {
    throw new AppError(
      `Số lượng vượt quá tồn kho (hiện còn ${item.product.stock_quantity} ${item.product.unit})`,
      400,
      'INSUFFICIENT_STOCK'
    );
  }

  await item.update({ quantity });
  return getCart(userId);
};

export const removeCartItem = async (userId, itemId) => {
  const cart = await getOrCreateCart(userId);
  const deleted = await CartItem.destroy({
    where: { id: itemId, cart_id: cart.id },
  });

  if (!deleted) {
    throw new AppError('Không tìm thấy mục cần xóa trong giỏ hàng', 404, 'CART_ITEM_NOT_FOUND');
  }

  return getCart(userId);
};

export const removeCartProductByProductId = async (userId, productId) => {
  const cart = await getOrCreateCart(userId);
  const deleted = await CartItem.destroy({
    where: { cart_id: cart.id, product_id: productId },
  });

  if (!deleted) {
    throw new AppError('Sản phẩm không có trong giỏ hàng của bạn', 404, 'CART_ITEM_NOT_FOUND');
  }

  return getCart(userId);
};

export const clearCart = async (userId) => {
  const cart = await getOrCreateCart(userId);
  await CartItem.destroy({ where: { cart_id: cart.id } });
  return getCart(userId);
};

export default {
  getCart,
  addItemToCart,
  updateCartItem,
  removeCartItem,
  removeCartProductByProductId,
  clearCart,
};
