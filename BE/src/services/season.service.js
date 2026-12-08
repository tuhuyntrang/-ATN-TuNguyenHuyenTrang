import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { Season, HarvestBatch } from '../models/index.js';

export const listSeasons = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};

  if (query.status) where.status = query.status;
  if (query.season_type) where.season_type = query.season_type;
  if (query.search) {
    const kw = `%${query.search.trim()}%`;
    where[Op.or] = [{ code: { [Op.iLike]: kw } }, { name: { [Op.iLike]: kw } }];
  }

  const { rows, count } = await Season.findAndCountAll({
    where,
    order: [['start_date', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getSeasonById = async (id) => {
  const season = await Season.findByPk(id, {
    include: [{ model: HarvestBatch, as: 'harvestBatches', limit: 20 }],
  });
  if (!season) {
    throw new AppError('Không tìm thấy mùa vụ', 404, 'SEASON_NOT_FOUND');
  }
  return season;
};

export const createSeason = async (payload) => Season.create(payload);

export const updateSeason = async (id, payload) => {
  const season = await Season.findByPk(id);
  if (!season) {
    throw new AppError('Không tìm thấy mùa vụ', 404, 'SEASON_NOT_FOUND');
  }
  await season.update(payload);
  return season;
};

export const deleteSeason = async (id) => {
  const season = await Season.findByPk(id);
  if (!season) {
    throw new AppError('Không tìm thấy mùa vụ', 404, 'SEASON_NOT_FOUND');
  }

  const batchCount = await HarvestBatch.count({ where: { season_id: id } });
  if (batchCount > 0) {
    throw new AppError('Không thể xóa mùa vụ đã gắn với lô thu hoạch', 400, 'SEASON_IN_USE');
  }

  await season.destroy();
  return { deleted: true, id: Number(id) };
};

export default {
  listSeasons,
  getSeasonById,
  createSeason,
  updateSeason,
  deleteSeason,
};
