import { Op } from 'sequelize';
import {
  INTERACTION_TYPES,
  INTERACTION_WEIGHTS,
  ORDER_STATUS,
  ORDER_STATUS_TRANSITIONS,
  ROLES,
} from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import {
  sequelize,
  Order,
  OrderItem,
  Cart,
  CartItem,
  Product,
  HarvestBatch,
  FarmZone,
  Season,
  Crop,
  User,
  UserInteraction,
} from '../models/index.js';

const generateOrderCode = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${y}${m}${d}-${rand}`;
};

const todayDateOnly = () => new Date().toISOString().slice(0, 10);

export const createOrder = async (userId, payload) => {
  return sequelize.transaction(async (t) => {
    let requestedItems = payload.items;
    let usedCart = false;
    let userCart = null;

    if (!requestedItems || requestedItems.length === 0) {
      userCart = await Cart.findOne({ where: { user_id: userId }, transaction: t });
      if (!userCart) {
        throw new AppError('Giỏ hàng của bạn đang trống', 400, 'EMPTY_CART');
      }

      const cartItems = await CartItem.findAll({
        where: { cart_id: userCart.id },
        transaction: t,
      });
      if (cartItems.length === 0) {
        throw new AppError('Giỏ hàng của bạn đang trống', 400, 'EMPTY_CART');
      }

      requestedItems = cartItems.map((ci) => ({
        product_id: ci.product_id,
        quantity: ci.quantity,
      }));
      usedCart = true;
    }

    const orderItemsToCreate = [];
    const purchasedProductIds = [];
    let subtotal = 0;

    for (const reqItem of requestedItems) {
      const product = await Product.findByPk(reqItem.product_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!product || !product.is_active) {
        throw new AppError(
          `Sản phẩm ID ${reqItem.product_id} không tồn tại hoặc đã ngừng bán`,
          400,
          'PRODUCT_UNAVAILABLE'
        );
      }

      if (product.stock_quantity < reqItem.quantity) {
        throw new AppError(
          `Sản phẩm "${product.name}" không đủ tồn kho (còn ${product.stock_quantity} ${product.unit})`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      // Allocate inventory from harvest batches using FEFO (First Expired, First Out)
      const availableBatches = await HarvestBatch.findAll({
        where: {
          product_id: product.id,
          status: 'available',
          remaining_quantity: { [Op.gt]: 0 },
          expiry_date: { [Op.gte]: todayDateOnly() },
        },
        order: [['expiry_date', 'ASC'], ['harvest_date', 'ASC']],
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      let remainingToAllocate = reqItem.quantity;
      const unitPrice = Number(product.price);

      for (const batch of availableBatches) {
        if (remainingToAllocate <= 0) break;

        const allocateQty = Math.min(batch.remaining_quantity, remainingToAllocate);
        const nextBatchQty = batch.remaining_quantity - allocateQty;

        await batch.update(
          {
            remaining_quantity: nextBatchQty,
            status: nextBatchQty === 0 ? 'depleted' : 'available',
          },
          { transaction: t }
        );

        orderItemsToCreate.push({
          product_id: product.id,
          harvest_batch_id: batch.id,
          product_name_snapshot: product.name,
          unit_price: unitPrice,
          quantity: allocateQty,
          line_total: unitPrice * allocateQty,
        });

        remainingToAllocate -= allocateQty;
      }

      // If product has stock without linked batch records, create an order item with null batch
      if (remainingToAllocate > 0) {
        orderItemsToCreate.push({
          product_id: product.id,
          harvest_batch_id: null,
          product_name_snapshot: product.name,
          unit_price: unitPrice,
          quantity: remainingToAllocate,
          line_total: unitPrice * remainingToAllocate,
        });
      }

      await product.update(
        {
          stock_quantity: product.stock_quantity - reqItem.quantity,
          sold_count: product.sold_count + reqItem.quantity,
        },
        { transaction: t }
      );

      subtotal += unitPrice * reqItem.quantity;
      purchasedProductIds.push({ product_id: product.id, quantity: reqItem.quantity });
    }

    const shippingFee = subtotal >= 300000 ? 0 : 25000;
    const totalAmount = subtotal + shippingFee;

    const order = await Order.create(
      {
        order_code: generateOrderCode(),
        user_id: userId,
        status: ORDER_STATUS.PENDING,
        payment_method: payload.payment_method || 'cod',
        payment_status: 'unpaid',
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: 0,
        total_amount: totalAmount,
        shipping_name: payload.shipping_name,
        shipping_phone: payload.shipping_phone,
        shipping_address: payload.shipping_address,
        note: payload.note || null,
      },
      { transaction: t }
    );

    await OrderItem.bulkCreate(
      orderItemsToCreate.map((item) => ({ ...item, order_id: order.id })),
      { transaction: t }
    );

    if (usedCart && userCart) {
      await CartItem.destroy({ where: { cart_id: userCart.id }, transaction: t });
    }

    // Record purchase interactions for Module A recommendation engine
    await UserInteraction.bulkCreate(
      purchasedProductIds.map((p) => ({
        user_id: userId,
        product_id: p.product_id,
        interaction_type: INTERACTION_TYPES.PURCHASE,
        weight: INTERACTION_WEIGHTS.purchase,
        metadata: { order_id: order.id, order_code: order.order_code, quantity: p.quantity },
      })),
      { transaction: t }
    );

    return Order.findByPk(order.id, {
      include: [
        {
          model: OrderItem,
          as: 'items',
          include: [
            { model: Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit', 'image_url'] },
            { model: HarvestBatch, as: 'harvestBatch', attributes: ['id', 'batch_code', 'harvest_date', 'expiry_date'] },
          ],
        },
      ],
      transaction: t,
    });
  });
};

export const listOrders = async (query = {}, actor) => {
  const { page, limit, offset } = parsePagination(query);
  const where = {};

  if (actor.role === ROLES.CUSTOMER) {
    where.user_id = actor.id;
  }
  if (query.status) {
    where.status = query.status;
  }
  if (query.payment_status) {
    where.payment_status = query.payment_status;
  }
  if (query.search) {
    const keyword = `%${query.search.trim()}%`;
    where[Op.or] = [
      { order_code: { [Op.iLike]: keyword } },
      { shipping_name: { [Op.iLike]: keyword } },
      { shipping_phone: { [Op.iLike]: keyword } },
    ];
  }

  const { rows, count } = await Order.findAndCountAll({
    where,
    include: [
      { model: User, as: 'customer', attributes: ['id', 'full_name', 'email', 'phone'] },
      {
        model: OrderItem,
        as: 'items',
        include: [
          { model: HarvestBatch, as: 'harvestBatch', attributes: ['id', 'batch_code', 'harvest_date'] },
        ],
      },
    ],
    order: [['created_at', 'DESC']],
    limit,
    offset,
    distinct: true,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getOrderById = async (orderId, actor) => {
  const order = await Order.findByPk(orderId, {
    include: [
      { model: User, as: 'customer', attributes: ['id', 'full_name', 'email', 'phone'] },
      {
        model: OrderItem,
        as: 'items',
        include: [
          { model: Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit', 'image_url'] },
          {
            model: HarvestBatch,
            as: 'harvestBatch',
            attributes: ['id', 'batch_code', 'harvest_date', 'expiry_date', 'quality_grade'],
            include: [
              { model: FarmZone, as: 'farmZone', attributes: ['id', 'code', 'name'] },
              { model: Season, as: 'season', attributes: ['id', 'code', 'name'] },
              { model: Crop, as: 'crop', attributes: ['id', 'code', 'name'] },
            ],
          },
        ],
      },
    ],
  });

  if (!order) {
    throw new AppError('Không tìm thấy đơn hàng', 404, 'ORDER_NOT_FOUND');
  }

  if (actor.role === ROLES.CUSTOMER && Number(order.user_id) !== Number(actor.id)) {
    throw new AppError('Bạn không có quyền xem đơn hàng này', 403, 'FORBIDDEN');
  }

  return order;
};

const restoreOrderInventory = async (order, transaction) => {
  const items = await OrderItem.findAll({ where: { order_id: order.id }, transaction });

  for (const item of items) {
    const product = await Product.findByPk(item.product_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (product) {
      await product.update(
        {
          stock_quantity: product.stock_quantity + item.quantity,
          sold_count: Math.max(0, product.sold_count - item.quantity),
        },
        { transaction }
      );
    }

    if (item.harvest_batch_id) {
      const batch = await HarvestBatch.findByPk(item.harvest_batch_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (batch && batch.status !== 'recalled' && batch.status !== 'expired') {
        await batch.update(
          {
            remaining_quantity: batch.remaining_quantity + item.quantity,
            status: 'available',
          },
          { transaction }
        );
      }
    }
  }
};

export const updateOrderStatus = async (orderId, { status, payment_status, cancelled_reason }) => {
  return sequelize.transaction(async (t) => {
    const order = await Order.findByPk(orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) {
      throw new AppError('Không tìm thấy đơn hàng', 404, 'ORDER_NOT_FOUND');
    }

    if (status !== order.status) {
      const allowedNext = ORDER_STATUS_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(status)) {
        throw new AppError(
          `Không thể chuyển trạng thái đơn hàng từ "${order.status}" sang "${status}"`,
          400,
          'INVALID_ORDER_STATUS_TRANSITION'
        );
      }
    }

    const updateData = { status };
    if (payment_status) {
      updateData.payment_status = payment_status;
    }

    if (status === ORDER_STATUS.CONFIRMED && !order.confirmed_at) {
      updateData.confirmed_at = new Date();
    }

    if (status === ORDER_STATUS.DELIVERED) {
      updateData.delivered_at = new Date();
      if (!payment_status && order.payment_method === 'cod') {
        updateData.payment_status = 'paid';
      }
    }

    if (status === ORDER_STATUS.CANCELLED && order.status !== ORDER_STATUS.CANCELLED) {
      updateData.cancelled_reason = cancelled_reason || 'Hủy bởi quản trị/quản lý';
      if (order.payment_status === 'paid') {
        updateData.payment_status = 'refunded';
      }
      await restoreOrderInventory(order, t);
    }

    await order.update(updateData, { transaction: t });
    return order;
  });
};

export const cancelOrderByCustomer = async (orderId, userId, reason) => {
  return sequelize.transaction(async (t) => {
    const order = await Order.findByPk(orderId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!order) {
      throw new AppError('Không tìm thấy đơn hàng', 404, 'ORDER_NOT_FOUND');
    }

    if (Number(order.user_id) !== Number(userId)) {
      throw new AppError('Bạn không có quyền hủy đơn hàng này', 403, 'FORBIDDEN');
    }

    if (order.status !== ORDER_STATUS.PENDING) {
      throw new AppError(
        'Chỉ có thể hủy đơn hàng khi đang ở trạng thái chờ xác nhận (pending)',
        400,
        'ORDER_CANNOT_BE_CANCELLED'
      );
    }

    await restoreOrderInventory(order, t);
    await order.update(
      {
        status: ORDER_STATUS.CANCELLED,
        cancelled_reason: reason || 'Khách hàng tự hủy đơn',
        payment_status: order.payment_status === 'paid' ? 'refunded' : order.payment_status,
      },
      { transaction: t }
    );

    return order;
  });
};

export default {
  createOrder,
  listOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrderByCustomer,
};
