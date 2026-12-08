import { Op } from 'sequelize';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import slugifyVietnamese from '../utils/slugify.js';
import aiProviderService from './aiProvider.service.js';
import { Crop, Category, CropSupplyNorm, Supply, Product } from '../models/index.js';

const VALID_SOILS = ['nha_mang_gia_the', 'dat_do_bazan', 'dat_phu_sa', 'dat_thit', 'dat_cat_pha'];
const VALID_SEASONS = ['xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam'];
const VALID_WATER = ['low', 'medium', 'high'];

export const listCrops = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};

  if (query.is_active !== undefined) {
    where.is_active = query.is_active === true || query.is_active === 'true';
  }
  if (query.category_id) where.category_id = query.category_id;
  if (query.soil_type) where.suitable_soil_types = { [Op.contains]: [query.soil_type] };
  if (query.season_type) where.suitable_seasons = { [Op.contains]: [query.season_type] };
  if (query.search) {
    const kw = `%${query.search.trim()}%`;
    where[Op.or] = [
      { code: { [Op.iLike]: kw } },
      { name: { [Op.iLike]: kw } },
      { variety: { [Op.iLike]: kw } },
    ];
  }

  const { rows, count } = await Crop.findAndCountAll({
    where,
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name'] },
      {
        model: CropSupplyNorm,
        as: 'supplyNorms',
        include: [{ model: Supply, as: 'supply', attributes: ['id', 'sku', 'name', 'unit', 'unit_cost'] }],
      },
    ],
    order: [['name', 'ASC']],
    limit,
    offset,
    distinct: true,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getCropById = async (id) => {
  const crop = await Crop.findByPk(id, {
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name'] },
      { model: Product, as: 'products', attributes: ['id', 'sku', 'name', 'price', 'stock_quantity'] },
      {
        model: CropSupplyNorm,
        as: 'supplyNorms',
        include: [{ model: Supply, as: 'supply' }],
      },
    ],
  });

  if (!crop) {
    throw new AppError('Không tìm thấy thông tin cây trồng', 404, 'CROP_NOT_FOUND');
  }
  return crop;
};

export const createCrop = async (payload) => {
  if (payload.min_ph > payload.max_ph) {
    throw new AppError('pH tối thiểu không được lớn hơn pH tối đa', 400, 'INVALID_PH_RANGE');
  }
  return Crop.create(payload);
};

export const updateCrop = async (id, payload) => {
  const crop = await Crop.findByPk(id);
  if (!crop) {
    throw new AppError('Không tìm thấy thông tin cây trồng', 404, 'CROP_NOT_FOUND');
  }

  const minPh = payload.min_ph !== undefined ? payload.min_ph : Number(crop.min_ph);
  const maxPh = payload.max_ph !== undefined ? payload.max_ph : Number(crop.max_ph);
  if (minPh > maxPh) {
    throw new AppError('pH tối thiểu không được lớn hơn pH tối đa', 400, 'INVALID_PH_RANGE');
  }

  await crop.update(payload);
  return crop;
};

export const deleteCrop = async (id) => {
  const crop = await Crop.findByPk(id);
  if (!crop) {
    throw new AppError('Không tìm thấy thông tin cây trồng', 404, 'CROP_NOT_FOUND');
  }
  await crop.update({ is_active: false });
  return { id: crop.id, is_active: false };
};

export const upsertCropSupplyNorm = async (cropId, payload) => {
  const crop = await Crop.findByPk(cropId);
  if (!crop) {
    throw new AppError('Không tìm thấy cây trồng', 404, 'CROP_NOT_FOUND');
  }
  const supply = await Supply.findByPk(payload.supply_id);
  if (!supply) {
    throw new AppError('Không tìm thấy vật tư nông nghiệp', 404, 'SUPPLY_NOT_FOUND');
  }

  const [norm, created] = await CropSupplyNorm.findOrCreate({
    where: {
      crop_id: cropId,
      supply_id: payload.supply_id,
      application_stage: payload.application_stage,
    },
    defaults: {
      crop_id: cropId,
      supply_id: payload.supply_id,
      quantity_per_100sqm: payload.quantity_per_100sqm,
      application_stage: payload.application_stage,
      notes: payload.notes || null,
    },
  });

  if (!created) {
    await norm.update({
      quantity_per_100sqm: payload.quantity_per_100sqm,
      notes: payload.notes ?? norm.notes,
    });
  }

  return norm;
};

export const suggestCropProfileWithAI = async ({ name, variety = '' }) => {
  const systemPrompt = `Bạn là chuyên gia kỹ sư nông nghiệp tại Việt Nam (Tây Nguyên, Lâm Đồng, Gia Lai, Nam Trung Bộ).
Hãy phân tích đúng đặc tính sinh học & kinh tế THỰC TẾ của loại cây trồng người dùng nhập tại Việt Nam và trả về DUY NHẤT 1 JSON object hợp lệ (không markdown, không giải thích ngoài JSON).
Tất cả các con số PHẢI phản ánh đúng đặc thù thực tế của riêng loại cây đó (ví dụ rau ăn lá chu kỳ 30-45 ngày, cây ăn quả dây leo 65-85 ngày, cây củ 90-120 ngày; giá sỉ tại vườn theo đúng thực tế thị trường Việt Nam).

Cấu trúc JSON bắt buộc:
{
  "variety": "<tên giống phổ biến thực tế của loại cây này tại Việt Nam>",
  "suitable_soil_types": ["<chọn 1-3 mã trong: nha_mang_gia_the, dat_do_bazan, dat_phu_sa, dat_thit, dat_cat_pha>"],
  "min_ph": <số thập phân pH tối thiểu thực tế, vd 5.5..6.5>,
  "max_ph": <số thập phân pH tối đa thực tế, vd 6.5..7.5>,
  "suitable_seasons": ["<chọn 1-3 mã trong: xuan, ha, thu, dong, dong_xuan, he_thu, quanh_nam>"],
  "growth_days": <số nguyên ngày từ gieo đến thu hoạch thực tế của cây này>,
  "expected_yield_kg_per_sqm": <số thập phân năng suất thực tế trên 1m2, thường từ 0.8 đến 6.0 kg/m2>,
  "estimated_cost_per_sqm": <số nguyên chi phí đầu tư trên 1m2 (KHÔNG phải 1 sào), thường từ 15000 đến 160000 VNĐ/m2>,
  "expected_price_per_kg": <số nguyên giá bán sỉ tại vườn thực tế VNĐ/kg, thường 10000 đến 200000>,
  "market_demand_index": <số nguyên 50..98 thể hiện nhu cầu thị trường>,
  "water_need_level": "<low | medium | high>",
  "care_guide": "<hướng dẫn kỹ thuật trồng và chăm sóc thực tế riêng cho cây này, 2-3 câu tiếng Việt>"
}`;

  const userMessage = `Cung cấp thông số nông học và kinh tế thực tế tại Việt Nam cho cây trồng: "${name}"${variety ? ` (giống: "${variety}")` : ''}.`;

  const aiResult = await aiProviderService.generateAIResponse({
    systemPrompt,
    history: [],
    userMessage,
  });

  if (!aiResult?.text) {
    throw new AppError(
      'Không thể kết nối dịch vụ AI lúc này, vui lòng nhập thông số thủ công',
      503,
      'AI_UNAVAILABLE'
    );
  }

  let parsed = null;
  const jsonMatch = aiResult.text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      parsed = null;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new AppError('AI trả về định dạng chưa hợp lệ, vui lòng thử bấm lại', 502, 'AI_PARSE_ERROR');
  }

  const soils = Array.isArray(parsed.suitable_soil_types)
    ? parsed.suitable_soil_types.filter((s) => VALID_SOILS.includes(s))
    : [];
  const seasons = Array.isArray(parsed.suitable_seasons)
    ? parsed.suitable_seasons.filter((s) => VALID_SEASONS.includes(s))
    : [];

  const rawMinPh = Number(parsed.min_ph);
  const rawMaxPh = Number(parsed.max_ph);
  const minPh = Number.isFinite(rawMinPh) ? Math.max(4.0, Math.min(8.5, Number(rawMinPh.toFixed(1)))) : 5.8;
  const maxPh = Number.isFinite(rawMaxPh)
    ? Math.max(minPh + 0.3, Math.min(9.0, Number(rawMaxPh.toFixed(1))))
    : Math.min(8.0, Number((minPh + 1.0).toFixed(1)));

  const slugShort = slugifyVietnamese(name)
    .replace(/-/g, '')
    .toUpperCase()
    .slice(0, 6);

  return {
    provider: aiResult.provider,
    model: aiResult.model,
    suggestion: {
      code: `CROP-${slugShort || 'NEW'}`,
      variety: variety || String(parsed.variety || 'Giống tiêu chuẩn'),
      suitable_soil_types: soils.length > 0 ? soils : ['dat_thit', 'dat_phu_sa'],
      min_ph: minPh,
      max_ph: maxPh,
      suitable_seasons: seasons.length > 0 ? seasons : ['dong_xuan', 'xuan'],
      growth_days: Math.max(15, Math.min(365, Math.round(Number(parsed.growth_days) || 60))),
      expected_yield_kg_per_sqm: Math.max(
        0.2,
        Math.min(12, Number((Number(parsed.expected_yield_kg_per_sqm) || 2.5).toFixed(2)))
      ),
      estimated_cost_per_sqm: Math.max(
        8000,
        Math.min(250000, Math.round((Number(parsed.estimated_cost_per_sqm) || 45000) / 1000) * 1000)
      ),
      expected_price_per_kg: Math.max(
        3000,
        Math.round((Number(parsed.expected_price_per_kg) || 32000) / 1000) * 1000
      ),
      market_demand_index: Math.max(
        30,
        Math.min(100, Math.round(Number(parsed.market_demand_index) || 75))
      ),
      water_need_level: VALID_WATER.includes(parsed.water_need_level) ? parsed.water_need_level : 'medium',
      care_guide: String(parsed.care_guide || '').trim(),
    },
  };
};

export default {
  listCrops,
  getCropById,
  createCrop,
  updateCrop,
  deleteCrop,
  upsertCropSupplyNorm,
  suggestCropProfileWithAI,
};
