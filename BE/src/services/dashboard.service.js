import { Op } from 'sequelize';
import {
  sequelize,
  User,
  Product,
  Supply,
  FarmZone,
  Season,
  HarvestBatch,
  Order,
  UserInteraction,
} from '../models/index.js';

const formatDateKey = (date) => {
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
};

export const getAdminOverview = async () => {
  const dbCheckStart = Date.now();
  await sequelize.authenticate();
  const dbLatencyMs = Date.now() - dbCheckStart;

  const today = formatDateKey(new Date());
  const in5Days = formatDateKey(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000));

  const [
    totalProducts,
    activeProducts,
    outOfStockProducts,
    lowStockProducts,
    totalInventoryUnits,
    lowStockSupplies,
    expiringBatchesCount,
    activeZonesCount,
    activeSeasonsCount,
    totalCustomers,
    orderStatusRows,
    totalRevenueRow,
    todayOrdersCount,
    todayInteractionsCount,
  ] = await Promise.all([
    Product.count(),
    Product.count({ where: { is_active: true } }),
    Product.count({ where: { is_active: true, stock_quantity: 0 } }),
    Product.count({
      where: {
        is_active: true,
        stock_quantity: { [Op.gt]: 0 },
        [Op.and]: sequelize.where(
          sequelize.col('stock_quantity'),
          Op.lte,
          sequelize.col('min_stock_threshold')
        ),
      },
    }),
    Product.sum('stock_quantity', { where: { is_active: true } }),
    Supply.count({
      where: {
        is_active: true,
        [Op.and]: sequelize.where(
          sequelize.col('stock_quantity'),
          Op.lte,
          sequelize.col('min_stock_threshold')
        ),
      },
    }),
    HarvestBatch.count({
      where: {
        status: 'available',
        remaining_quantity: { [Op.gt]: 0 },
        expiry_date: { [Op.between]: [today, in5Days] },
      },
    }),
    FarmZone.count({ where: { status: 'active' } }),
    Season.count({ where: { status: 'active' } }),
    User.count({ where: { role: 'customer' } }),
    Order.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    }),
    Order.findOne({
      where: { status: { [Op.ne]: 'cancelled' } },
      attributes: [
        [sequelize.fn('COALESCE', sequelize.fn('SUM', sequelize.col('total_amount')), 0), 'total_revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'total_valid_orders'],
      ],
      raw: true,
    }),
    Order.count({
      where: { created_at: { [Op.gte]: new Date(`${today}T00:00:00.000Z`) } },
    }),
    UserInteraction.count({
      where: { created_at: { [Op.gte]: new Date(`${today}T00:00:00.000Z`) } },
    }),
  ]);

  const ordersByStatus = {};
  for (const row of orderStatusRows) {
    ordersByStatus[row.status] = Number(row.count);
  }

  const lowStockList = await Product.findAll({
    where: {
      is_active: true,
      [Op.and]: sequelize.where(
        sequelize.col('stock_quantity'),
        Op.lte,
        sequelize.col('min_stock_threshold')
      ),
    },
    attributes: ['id', 'sku', 'name', 'stock_quantity', 'min_stock_threshold', 'unit', 'price'],
    order: [['stock_quantity', 'ASC']],
    limit: 10,
  });

  const mem = process.memoryUsage();
  const totalAlerts = outOfStockProducts + lowStockProducts + lowStockSupplies + expiringBatchesCount;

  return {
    products_and_inventory: {
      total_products: totalProducts,
      active_products: activeProducts,
      out_of_stock_products: outOfStockProducts,
      low_stock_products: lowStockProducts,
      total_inventory_units: Number(totalInventoryUnits || 0),
      low_stock_supplies: lowStockSupplies,
      expiring_batches_next_5_days: expiringBatchesCount,
      low_stock_product_list: lowStockList,
    },
    orders_and_sales: {
      total_valid_orders: Number(totalRevenueRow?.total_valid_orders || 0),
      total_revenue_vnd: Number(totalRevenueRow?.total_revenue || 0),
      today_orders: todayOrdersCount,
      today_interactions: todayInteractionsCount,
      by_status: ordersByStatus,
    },
    farm_operations: {
      active_farm_zones: activeZonesCount,
      active_seasons: activeSeasonsCount,
      total_customers: totalCustomers,
    },
    system_status: {
      status: totalAlerts > 10 ? 'degraded_alerts' : 'healthy',
      database: {
        dialect: 'postgresql',
        connected: true,
        latency_ms: dbLatencyMs,
      },
      server: {
        uptime_seconds: Math.round(process.uptime()),
        node_version: process.version,
        memory_rss_mb: Number((mem.rss / 1024 / 1024).toFixed(1)),
        memory_heap_used_mb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      },
      active_alerts_count: totalAlerts,
      checked_at: new Date().toISOString(),
    },
  };
};

export const getDailyTrends = async ({ days = 14, from_date = null, to_date = null } = {}) => {
  const isValidDate = (str) => typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);

  let startDate;
  let endDate;

  if (isValidDate(from_date) || isValidDate(to_date)) {
    const parsedEnd = isValidDate(to_date) ? new Date(`${to_date}T23:59:59.999Z`) : new Date();
    parsedEnd.setUTCHours(23, 59, 59, 999);

    const parsedStart = isValidDate(from_date)
      ? new Date(`${from_date}T00:00:00.000Z`)
      : new Date(parsedEnd.getTime() - 13 * 24 * 60 * 60 * 1000);
    parsedStart.setUTCHours(0, 0, 0, 0);

    startDate = parsedStart <= parsedEnd ? parsedStart : parsedEnd;
    endDate = parsedStart <= parsedEnd ? parsedEnd : parsedStart;

    // Cap maximum range to 180 days to protect query performance
    const maxRangeMs = 180 * 24 * 60 * 60 * 1000;
    if (endDate.getTime() - startDate.getTime() > maxRangeMs) {
      startDate = new Date(endDate.getTime() - maxRangeMs);
      startDate.setUTCHours(0, 0, 0, 0);
    }
  } else {
    const numDays = Math.max(1, Math.min(90, Number(days) || 14));
    endDate = new Date();
    endDate.setUTCHours(23, 59, 59, 999);
    startDate = new Date(endDate);
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - (numDays - 1));
  }

  const numDays = Math.max(
    1,
    Math.round((Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()) -
      Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate())) /
      (24 * 60 * 60 * 1000)) + 1
  );

  const [orderRows, interactionRows, interactionByTypeRows, topProducts] = await Promise.all([
    sequelize.query(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
        COUNT(*)::int AS orders_count,
        COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0)::numeric AS revenue,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_count
      FROM orders
      WHERE created_at BETWEEN :startDate AND :endDate
      GROUP BY 1
      ORDER BY 1 ASC
      `,
      {
        replacements: { startDate, endDate },
        type: sequelize.QueryTypes.SELECT,
      }
    ),
    sequelize.query(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
        COUNT(*)::int AS total_interactions,
        COUNT(*) FILTER (WHERE interaction_type = 'view')::int AS views,
        COUNT(*) FILTER (WHERE interaction_type = 'click')::int AS clicks,
        COUNT(*) FILTER (WHERE interaction_type = 'add_to_cart')::int AS add_to_carts,
        COUNT(*) FILTER (WHERE interaction_type = 'purchase')::int AS purchases
      FROM user_interactions
      WHERE created_at BETWEEN :startDate AND :endDate
      GROUP BY 1
      ORDER BY 1 ASC
      `,
      {
        replacements: { startDate, endDate },
        type: sequelize.QueryTypes.SELECT,
      }
    ),
    UserInteraction.findAll({
      where: { created_at: { [Op.between]: [startDate, endDate] } },
      attributes: [
        'interaction_type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['interaction_type'],
      raw: true,
    }),
    Product.findAll({
      where: { is_active: true },
      attributes: ['id', 'sku', 'name', 'price', 'stock_quantity', 'sold_count', 'view_count', 'rating_avg'],
      order: [['sold_count', 'DESC'], ['view_count', 'DESC']],
      limit: 5,
    }),
  ]);

  const orderMap = new Map(orderRows.map((r) => [r.day, r]));
  const interactionMap = new Map(interactionRows.map((r) => [r.day, r]));

  const dailySeries = [];
  for (let i = 0; i < numDays; i += 1) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    const key = formatDateKey(d);
    const ord = orderMap.get(key);
    const inter = interactionMap.get(key);

    dailySeries.push({
      date: key,
      orders_count: Number(ord?.orders_count || 0),
      cancelled_orders: Number(ord?.cancelled_count || 0),
      revenue_vnd: Number(ord?.revenue || 0),
      interactions_total: Number(inter?.total_interactions || 0),
      interactions_breakdown: {
        view: Number(inter?.views || 0),
        click: Number(inter?.clicks || 0),
        add_to_cart: Number(inter?.add_to_carts || 0),
        purchase: Number(inter?.purchases || 0),
      },
    });
  }

  return {
    days: numDays,
    from_date: formatDateKey(startDate),
    to_date: formatDateKey(endDate),
    daily_trends: dailySeries,
    interaction_totals_by_type: interactionByTypeRows.reduce((acc, row) => {
      acc[row.interaction_type] = Number(row.count);
      return acc;
    }, {}),
    top_products: topProducts,
  };
};

export default {
  getAdminOverview,
  getDailyTrends,
};
