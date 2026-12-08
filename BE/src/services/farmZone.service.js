import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { FarmZone, User, HarvestBatch, Crop, Season } from '../models/index.js';

export const listFarmZones = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};

  if (query.status) where.status = query.status;
  if (query.soil_type) where.soil_type = query.soil_type;
  if (query.current_crop_id) where.current_crop_id = query.current_crop_id;
  if (query.search) {
    const kw = `%${query.search.trim()}%`;
    where[Op.or] = [{ code: { [Op.iLike]: kw } }, { name: { [Op.iLike]: kw } }];
  }

  const { rows, count } = await FarmZone.findAndCountAll({
    where,
    include: [
      { model: User, as: 'manager', attributes: ['id', 'full_name', 'email', 'phone'] },
      { model: Crop, as: 'currentCrop', attributes: ['id', 'code', 'name', 'variety', 'growth_days'] },
      { model: Season, as: 'currentSeason', attributes: ['id', 'code', 'name', 'season_type'] },
    ],
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getFarmZoneById = async (id) => {
  const zone = await FarmZone.findByPk(id, {
    include: [
      { model: User, as: 'manager', attributes: ['id', 'full_name', 'email', 'phone'] },
      { model: Crop, as: 'currentCrop', attributes: ['id', 'code', 'name', 'variety', 'growth_days'] },
      { model: Season, as: 'currentSeason', attributes: ['id', 'code', 'name', 'season_type'] },
      {
        model: HarvestBatch,
        as: 'harvestBatches',
        limit: 10,
        order: [['harvest_date', 'DESC']],
        include: [
          { model: Crop, as: 'crop', attributes: ['id', 'code', 'name'] },
          { model: Season, as: 'season', attributes: ['id', 'code', 'name'] },
        ],
      },
    ],
  });

  if (!zone) {
    throw new AppError('Không tìm thấy khu vực canh tác', 404, 'FARM_ZONE_NOT_FOUND');
  }
  return zone;
};

export const createFarmZone = async (payload) => {
  if (payload.manager_id) {
    const manager = await User.findByPk(payload.manager_id);
    if (!manager) {
      throw new AppError('Người phụ trách không tồn tại', 404, 'MANAGER_NOT_FOUND');
    }
  }
  if (payload.current_crop_id) {
    const crop = await Crop.findByPk(payload.current_crop_id);
    if (!crop) throw new AppError('Cây trồng không tồn tại', 404, 'CROP_NOT_FOUND');
  }
  if (payload.current_season_id) {
    const season = await Season.findByPk(payload.current_season_id);
    if (!season) throw new AppError('Mùa vụ không tồn tại', 404, 'SEASON_NOT_FOUND');
  }
  const cleanPayload = { ...payload, planted_date: payload.planted_date || null };
  return FarmZone.create(cleanPayload);
};

export const updateFarmZone = async (id, payload) => {
  const zone = await FarmZone.findByPk(id);
  if (!zone) {
    throw new AppError('Không tìm thấy khu vực canh tác', 404, 'FARM_ZONE_NOT_FOUND');
  }
  if (payload.current_crop_id) {
    const crop = await Crop.findByPk(payload.current_crop_id);
    if (!crop) throw new AppError('Cây trồng không tồn tại', 404, 'CROP_NOT_FOUND');
  }
  if (payload.current_season_id) {
    const season = await Season.findByPk(payload.current_season_id);
    if (!season) throw new AppError('Mùa vụ không tồn tại', 404, 'SEASON_NOT_FOUND');
  }
  const cleanPayload = {
    ...payload,
    ...(payload.planted_date === '' ? { planted_date: null } : {}),
  };
  await zone.update(cleanPayload);
  return getFarmZoneById(zone.id);
};

export const deleteFarmZone = async (id) => {
  const zone = await FarmZone.findByPk(id);
  if (!zone) {
    throw new AppError('Không tìm thấy khu vực canh tác', 404, 'FARM_ZONE_NOT_FOUND');
  }

  const batchCount = await HarvestBatch.count({ where: { farm_zone_id: id } });
  if (batchCount > 0) {
    throw new AppError(
      'Không thể xóa khu vực canh tác đã có dữ liệu lô thu hoạch; hãy chuyển trạng thái sang fallow/maintenance',
      400,
      'FARM_ZONE_IN_USE'
    );
  }

  await zone.destroy();
  return { deleted: true, id: Number(id) };
};

export default {
  listFarmZones,
  getFarmZoneById,
  createFarmZone,
  updateFarmZone,
  deleteFarmZone,
};
