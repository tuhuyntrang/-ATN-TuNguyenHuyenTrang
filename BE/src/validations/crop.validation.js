import Joi from 'joi';

export const createCropSchema = {
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30).required(),
    name: Joi.string().trim().min(2).max(120).required(),
    variety: Joi.string().trim().max(100).allow('', null),
    category_id: Joi.number().integer().positive().allow(null),
    suitable_soil_types: Joi.array().items(Joi.string().trim()).min(1).required(),
    min_ph: Joi.number().min(3).max(10).default(5.5),
    max_ph: Joi.number().min(3).max(10).default(7.5),
    suitable_seasons: Joi.array()
      .items(Joi.string().valid('xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam'))
      .min(1)
      .required(),
    growth_days: Joi.number().integer().positive().required(),
    expected_yield_kg_per_sqm: Joi.number().positive().required(),
    estimated_cost_per_sqm: Joi.number().min(0).required(),
    expected_price_per_kg: Joi.number().positive().required(),
    market_demand_index: Joi.number().min(0).max(100).default(70),
    water_need_level: Joi.string().valid('low', 'medium', 'high').default('medium'),
    care_guide: Joi.string().trim().allow('', null),
    is_active: Joi.boolean().default(true),
  }),
};

export const updateCropSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30),
    name: Joi.string().trim().min(2).max(120),
    variety: Joi.string().trim().max(100).allow('', null),
    category_id: Joi.number().integer().positive().allow(null),
    suitable_soil_types: Joi.array().items(Joi.string().trim()),
    min_ph: Joi.number().min(3).max(10),
    max_ph: Joi.number().min(3).max(10),
    suitable_seasons: Joi.array().items(
      Joi.string().valid('xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam')
    ),
    growth_days: Joi.number().integer().positive(),
    expected_yield_kg_per_sqm: Joi.number().positive(),
    estimated_cost_per_sqm: Joi.number().min(0),
    expected_price_per_kg: Joi.number().positive(),
    market_demand_index: Joi.number().min(0).max(100),
    water_need_level: Joi.string().valid('low', 'medium', 'high'),
    care_guide: Joi.string().trim().allow('', null),
    is_active: Joi.boolean(),
  }).min(1),
};

export const upsertCropSupplyNormSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    supply_id: Joi.number().integer().positive().required(),
    quantity_per_100sqm: Joi.number().positive().required(),
    application_stage: Joi.string().trim().max(100).default('Chăm sóc định kỳ'),
    notes: Joi.string().trim().allow('', null),
  }),
};

export const aiSuggestCropSchema = {
  body: Joi.object({
    name: Joi.string().trim().min(2).max(120).required(),
    variety: Joi.string().trim().max(100).allow('', null),
  }),
};
