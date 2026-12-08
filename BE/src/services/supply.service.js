import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { sequelize, Supply, SupplyUsageLog, FarmZone, Season, Crop, User } from '../models/index.js';

export const listSupplies = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};

  if (query.supply_type) where.supply_type = query.supply_type;
  if (query.is_active !== undefined) {
    where.is_active = query.is_active === true || query.is_active === 'true';
  }
  if (query.low_stock === 'true' || query.low_stock === true) {
    where[Op.and] = sequelize.where(
      sequelize.col('stock_quantity'),
      Op.lte,
      sequelize.col('min_stock_threshold')
    );
  }
  if (query.search) {
    const kw = `%${query.search.trim()}%`;
    where[Op.or] = [
      { sku: { [Op.iLike]: kw } },
      { name: { [Op.iLike]: kw } },
      { supplier_name: { [Op.iLike]: kw } },
    ];
  }

  const { rows, count } = await Supply.findAndCountAll({
    where,
    order: [['name', 'ASC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getSupplyById = async (id) => {
  const supply = await Supply.findByPk(id, {
    include: [
      {
        model: SupplyUsageLog,
        as: 'usageLogs',
        limit: 15,
        order: [['usage_date', 'DESC'], ['id', 'DESC']],
        include: [
          { model: FarmZone, as: 'farmZone', attributes: ['id', 'code', 'name'] },
          { model: Season, as: 'season', attributes: ['id', 'code', 'name'] },
          { model: Crop, as: 'crop', attributes: ['id', 'code', 'name'] },
          { model: User, as: 'performer', attributes: ['id', 'full_name'] },
        ],
      },
    ],
  });

  if (!supply) {
    throw new AppError('Không tìm thấy vật tư nông nghiệp', 404, 'SUPPLY_NOT_FOUND');
  }
  return supply;
};

export const createSupply = async (payload) => Supply.create(payload);

export const updateSupply = async (id, payload) => {
  const supply = await Supply.findByPk(id);
  if (!supply) {
    throw new AppError('Không tìm thấy vật tư nông nghiệp', 404, 'SUPPLY_NOT_FOUND');
  }
  await supply.update(payload);
  return supply;
};

export const deleteSupply = async (id) => {
  const supply = await Supply.findByPk(id);
  if (!supply) {
    throw new AppError('Không tìm thấy vật tư nông nghiệp', 404, 'SUPPLY_NOT_FOUND');
  }
  await supply.update({ is_active: false });
  return { id: supply.id, is_active: false };
};

export const logSupplyUsage = async (supplyId, payload, userId) => {
  return sequelize.transaction(async (t) => {
    const supply = await Supply.findByPk(supplyId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!supply) {
      throw new AppError('Không tìm thấy vật tư nông nghiệp', 404, 'SUPPLY_NOT_FOUND');
    }

    const currentQty = Number(supply.stock_quantity);
    const delta = Number(payload.quantity);
    let nextQty = currentQty;

    if (payload.action_type === 'import') {
      nextQty = currentQty + delta;
    } else if (payload.action_type === 'usage') {
      if (currentQty < delta) {
        throw new AppError(
          `Không đủ tồn kho vật tư "${supply.name}" (hiện còn ${currentQty} ${supply.unit})`,
          400,
          'INSUFFICIENT_SUPPLY_STOCK'
        );
      }
      nextQty = currentQty - delta;
    } else if (payload.action_type === 'adjustment') {
      nextQty = delta;
    }

    await supply.update({ stock_quantity: Number(nextQty.toFixed(2)) }, { transaction: t });

    const log = await SupplyUsageLog.create(
      {
        supply_id: supplyId,
        farm_zone_id: payload.farm_zone_id || null,
        season_id: payload.season_id || null,
        crop_id: payload.crop_id || null,
        action_type: payload.action_type,
        quantity: delta,
        usage_date: payload.usage_date || new Date().toISOString().slice(0, 10),
        performed_by: userId,
        notes: payload.notes || null,
      },
      { transaction: t }
    );

    return { supply, log };
  });
};

export default {
  listSupplies,
  getSupplyById,
  createSupply,
  updateSupply,
  deleteSupply,
  logSupplyUsage,
};
