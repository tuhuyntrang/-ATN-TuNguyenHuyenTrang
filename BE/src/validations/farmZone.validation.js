import Joi from 'joi';

export const createFarmZoneSchema = {
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30).required(),
    name: Joi.string().trim().min(2).max(120).required(),
    area_sqm: Joi.number().positive().required(),
    soil_type: Joi.string().trim().min(2).max(50).required(),
    soil_ph: Joi.number().min(3.0).max(10.0).default(6.5),
    irrigation_type: Joi.string().trim().max(50).allow('', null),
    location_note: Joi.string().trim().allow('', null),
    status: Joi.string().valid('active', 'fallow', 'maintenance').default('active'),
    manager_id: Joi.number().integer().positive().allow(null),
    current_crop_id: Joi.number().integer().positive().allow(null),
    current_season_id: Joi.number().integer().positive().allow(null),
    planted_date: Joi.date().iso().allow('', null),
  }),
};

export const updateFarmZoneSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30),
    name: Joi.string().trim().min(2).max(120),
    area_sqm: Joi.number().positive(),
    soil_type: Joi.string().trim().min(2).max(50),
    soil_ph: Joi.number().min(3.0).max(10.0),
    irrigation_type: Joi.string().trim().max(50).allow('', null),
    location_note: Joi.string().trim().allow('', null),
    status: Joi.string().valid('active', 'fallow', 'maintenance'),
    manager_id: Joi.number().integer().positive().allow(null),
    current_crop_id: Joi.number().integer().positive().allow(null),
    current_season_id: Joi.number().integer().positive().allow(null),
    planted_date: Joi.date().iso().allow('', null),
  }).min(1),
};
