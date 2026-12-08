import Joi from 'joi';

export const rankCropsQuerySchema = {
  query: Joi.object({
    farm_zone_id: Joi.number().integer().positive(),
    season_id: Joi.number().integer().positive(),
    soil_type: Joi.string().trim(),
    soil_ph: Joi.number().min(3).max(10),
    season_type: Joi.string().valid('xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam'),
    area_sqm: Joi.number().positive(),
    max_growth_days: Joi.number().integer().positive(),
    limit: Joi.number().integer().min(1).max(50).default(10),
  }),
};

export const supplyAdviceQuerySchema = {
  query: Joi.object({
    crop_id: Joi.number().integer().positive().required(),
    farm_zone_id: Joi.number().integer().positive(),
    area_sqm: Joi.number().positive(),
  }),
};

export const inventoryForecastQuerySchema = {
  query: Joi.object({
    lookback_days: Joi.number().integer().min(7).max(180).default(30),
    forecast_days: Joi.number().integer().min(7).max(90).default(14),
  }),
};
