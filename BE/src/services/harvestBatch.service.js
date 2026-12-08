import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import {
  sequelize,
  HarvestBatch,
  FarmZone,
  Season,
  Crop,
  Product,
  OrderItem,
  Order,
} from '../models/index.js';

export const listHarvestBatches = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};

  if (query.status) where.status = query.status;
  if (query.farm_zone_id) where.farm_zone_id = query.farm_zone_id;
  if (query.season_id) where.season_id = query.season_id;
  if (query.crop_id) where.crop_id = query.crop_id;
  if (query.product_id) where.product_id = query.product_id;
  if (query.search) {
    where.batch_code = { [Op.iLike]: `%${query.search.trim()}%` };
  }

  const { rows, count } = await HarvestBatch.findAndCountAll({
    where,
    include: [
      { model: FarmZone, as: 'farmZone', attributes: ['id', 'code', 'name', 'soil_type'] },
      { model: Season, as: 'season', attributes: ['id', 'code', 'name', 'season_type'] },
      { model: Crop, as: 'crop', attributes: ['id', 'code', 'name', 'variety'] },
      { model: Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit', 'stock_quantity'] },
    ],
    order: [['harvest_date', 'DESC'], ['id', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getHarvestBatchById = async (id) => {
  const batch = await HarvestBatch.findByPk(id, {
    include: [
      { model: FarmZone, as: 'farmZone' },
      { model: Season, as: 'season' },
      { model: Crop, as: 'crop' },
      { model: Product, as: 'product', attributes: ['id', 'sku', 'name', 'price', 'unit', 'stock_quantity'] },
      {
        model: OrderItem,
        as: 'orderItems',
        include: [{ model: Order, as: 'order', attributes: ['id', 'order_code', 'status', 'created_at'] }],
      },
    ],
  });

  if (!batch) {
    throw new AppError('Không tìm thấy lô thu hoạch', 404, 'HARVEST_BATCH_NOT_FOUND');
  }
  return batch;
};

const BATCH_TRACE_INCLUDES = [
  {
    model: FarmZone,
    as: 'farmZone',
    attributes: ['id', 'code', 'name', 'soil_type', 'soil_ph', 'irrigation_type', 'location_note'],
  },
  {
    model: Season,
    as: 'season',
    attributes: ['id', 'code', 'name', 'season_type', 'start_date', 'end_date'],
  },
  { model: Crop, as: 'crop', attributes: ['id', 'code', 'name', 'variety', 'growth_days'] },
  {
    model: Product,
    as: 'product',
    attributes: ['id', 'sku', 'name', 'unit', 'is_organic', 'certification', 'image_url'],
  },
];

const formatBatchTrace = (batch, linkedOrdersCount, extra = {}) => ({
  batch_code: batch.batch_code,
  quality_grade: batch.quality_grade,
  status: batch.status,
  planted_date: batch.planted_date,
  harvest_date: batch.harvest_date,
  expiry_date: batch.expiry_date,
  harvested_quantity: batch.harvested_quantity,
  remaining_quantity: batch.remaining_quantity,
  linked_order_items_count: linkedOrdersCount,
  farm_zone: batch.farmZone,
  season: batch.season,
  crop: batch.crop,
  product: batch.product,
  notes: batch.notes,
  ...extra,
});

export const traceByBatchCode = async (rawCode) => {
  const trimmed = String(rawCode || '').trim();
  if (!trimmed) {
    throw new AppError('Vui lòng nhập mã lô thu hoạch hoặc mã đơn hàng', 400, 'EMPTY_TRACE_CODE');
  }

  // 1. Direct lookup by harvest batch code (case-insensitive)
  const batch = await HarvestBatch.findOne({
    where: { batch_code: { [Op.iLike]: trimmed } },
    include: BATCH_TRACE_INCLUDES,
  });

  if (batch) {
    const linkedOrdersCount = await OrderItem.count({
      where: { harvest_batch_id: batch.id },
    });
    return {
      lookup_type: 'batch',
      ...formatBatchTrace(batch, linkedOrdersCount),
    };
  }

  // 2. Fallback lookup by Order code (e.g. ORD-20261206-9622) -> return all linked batches
  const order = await Order.findOne({
    where: { order_code: { [Op.iLike]: trimmed } },
    include: [
      {
        model: OrderItem,
        as: 'items',
        include: [
          {
            model: HarvestBatch,
            as: 'harvestBatch',
            include: BATCH_TRACE_INCLUDES,
          },
          {
            model: Product,
            as: 'product',
            attributes: ['id', 'sku', 'name', 'unit'],
          },
        ],
      },
    ],
  });

  if (!order) {
    throw new AppError(
      `Không tìm thấy thông tin truy xuất cho mã lô hoặc mã đơn hàng "${trimmed}"`,
      404,
      'BATCH_NOT_FOUND'
    );
  }

  const tracedBatches = [];
  const unlinkedItems = [];

  for (const item of order.items || []) {
    if (item.harvestBatch) {
      const count = await OrderItem.count({
        where: { harvest_batch_id: item.harvestBatch.id },
      });
      tracedBatches.push(
        formatBatchTrace(item.harvestBatch, count, {
          ordered_quantity: item.quantity,
          product_name_snapshot: item.product_name_snapshot,
        })
      );
    } else {
      unlinkedItems.push({
        product_name: item.product_name_snapshot || item.product?.name || 'Nông sản',
        quantity: item.quantity,
      });
    }
  }

  if (tracedBatches.length === 0) {
    throw new AppError(
      `Đơn hàng "${order.order_code}" chưa có sản phẩm nào được gắn mã lô thu hoạch`,
      404,
      'ORDER_NO_BATCH_LINKED'
    );
  }

  return {
    lookup_type: 'order',
    order: {
      order_code: order.order_code,
      status: order.status,
      payment_status: order.payment_status,
      created_at: order.created_at,
    },
    batches: tracedBatches,
    unlinked_items: unlinkedItems,
    // Keep top-level fields of first batch for backward compatibility (e.g., landing quick trace)
    ...tracedBatches[0],
  };
};

export const createHarvestBatch = async (payload) => {
  return sequelize.transaction(async (t) => {
    const [zone, season, crop] = await Promise.all([
      FarmZone.findByPk(payload.farm_zone_id, { transaction: t }),
      Season.findByPk(payload.season_id, { transaction: t }),
      Crop.findByPk(payload.crop_id, { transaction: t }),
    ]);

    if (!zone) throw new AppError('Khu vực canh tác không tồn tại', 404, 'FARM_ZONE_NOT_FOUND');
    if (!season) throw new AppError('Mùa vụ không tồn tại', 404, 'SEASON_NOT_FOUND');
    if (!crop) throw new AppError('Cây trồng không tồn tại', 404, 'CROP_NOT_FOUND');

    const remainingQty =
      payload.remaining_quantity !== undefined
        ? payload.remaining_quantity
        : payload.harvested_quantity;

    let linkedProduct = null;
    if (payload.product_id) {
      linkedProduct = await Product.findByPk(payload.product_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!linkedProduct) {
        throw new AppError('Sản phẩm liên kết không tồn tại', 404, 'PRODUCT_NOT_FOUND');
      }
    }

    const batch = await HarvestBatch.create(
      {
        batch_code: payload.batch_code,
        farm_zone_id: payload.farm_zone_id,
        season_id: payload.season_id,
        crop_id: payload.crop_id,
        product_id: payload.product_id || null,
        planted_date: payload.planted_date || null,
        harvest_date: payload.harvest_date,
        expiry_date: payload.expiry_date,
        harvested_quantity: payload.harvested_quantity,
        remaining_quantity: remainingQty,
        quality_grade: payload.quality_grade || 'A',
        status: payload.status || 'available',
        notes: payload.notes || null,
      },
      { transaction: t }
    );

    if (linkedProduct && payload.sync_product_stock !== false && batch.status === 'available' && remainingQty > 0) {
      await linkedProduct.update(
        { stock_quantity: linkedProduct.stock_quantity + remainingQty },
        { transaction: t }
      );
    }

    return batch;
  });
};

export const updateHarvestBatch = async (id, payload) => {
  return sequelize.transaction(async (t) => {
    const batch = await HarvestBatch.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!batch) {
      throw new AppError('Không tìm thấy lô thu hoạch', 404, 'HARVEST_BATCH_NOT_FOUND');
    }

    const prevRemaining = batch.remaining_quantity;
    const prevStatus = batch.status;
    await batch.update(payload, { transaction: t });

    // Keep linked product stock consistent if remaining_quantity or availability changed
    if (batch.product_id && (payload.remaining_quantity !== undefined || payload.status !== undefined)) {
      const product = await Product.findByPk(batch.product_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (product) {
        const wasSellable = prevStatus === 'available';
        const isSellable = batch.status === 'available';
        const prevContribution = wasSellable ? prevRemaining : 0;
        const nextContribution = isSellable ? batch.remaining_quantity : 0;
        const stockDelta = nextContribution - prevContribution;
        if (stockDelta !== 0) {
          await product.update(
            { stock_quantity: Math.max(0, product.stock_quantity + stockDelta) },
            { transaction: t }
          );
        }
      }
    }

    return batch;
  });
};

export const deleteHarvestBatch = async (id) => {
  return sequelize.transaction(async (t) => {
    const batch = await HarvestBatch.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!batch) {
      throw new AppError('Không tìm thấy lô thu hoạch', 404, 'HARVEST_BATCH_NOT_FOUND');
    }

    const linkedOrderCount = await OrderItem.count({
      where: { harvest_batch_id: batch.id },
      transaction: t,
    });
    if (linkedOrderCount > 0) {
      throw new AppError(
        `Không thể xóa lô "${batch.batch_code}" vì đã gắn với ${linkedOrderCount} dòng đơn hàng; hãy chuyển trạng thái sang Thu hồi hoặc Hết hạn`,
        400,
        'BATCH_LINKED_TO_ORDERS'
      );
    }

    // Reverse stock contribution if batch was still available on storefront
    if (batch.product_id && batch.status === 'available' && batch.remaining_quantity > 0) {
      const product = await Product.findByPk(batch.product_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (product) {
        await product.update(
          { stock_quantity: Math.max(0, product.stock_quantity - batch.remaining_quantity) },
          { transaction: t }
        );
      }
    }

    await batch.destroy({ transaction: t });
    return { deleted: true, id: Number(id) };
  });
};

export default {
  listHarvestBatches,
  getHarvestBatchById,
  traceByBatchCode,
  createHarvestBatch,
  updateHarvestBatch,
  deleteHarvestBatch,
};
