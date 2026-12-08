import Joi from 'joi';

export const createSupplySchema = {
  body: Joi.object({
    sku: Joi.string().trim().min(2).max(50).required(),
    name: Joi.string().trim().min(2).max(150).required(),
    supply_type: Joi.string().valid('seed', 'fertilizer', 'pesticide', 'substrate', 'tool').required(),
    unit: Joi.string().trim().max(30).required(),
    stock_quantity: Joi.number().min(0).default(0),
    min_stock_threshold: Joi.number().min(0).default(10),
    unit_cost: Joi.number().min(0).default(0),
    lead_time_days: Joi.number().integer().min(1).default(5),
    supplier_name: Joi.string().trim().max(150).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    description: Joi.string().trim().allow('', null),
    is_active: Joi.boolean().default(true),
  }),
};

export const updateSupplySchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    sku: Joi.string().trim().min(2).max(50),
    name: Joi.string().trim().min(2).max(150),
    supply_type: Joi.string().valid('seed', 'fertilizer', 'pesticide', 'substrate', 'tool'),
    unit: Joi.string().trim().max(30),
    stock_quantity: Joi.number().min(0),
    min_stock_threshold: Joi.number().min(0),
    unit_cost: Joi.number().min(0),
    lead_time_days: Joi.number().integer().min(1),
    supplier_name: Joi.string().trim().max(150).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    description: Joi.string().trim().allow('', null),
    is_active: Joi.boolean(),
  }).min(1),
};

export const logSupplyUsageSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    action_type: Joi.string().valid('import', 'usage', 'adjustment').required(),
    quantity: Joi.number().positive().required(),
    farm_zone_id: Joi.number().integer().positive().allow(null),
    season_id: Joi.number().integer().positive().allow(null),
    crop_id: Joi.number().integer().positive().allow(null),
    usage_date: Joi.date().iso(),
    notes: Joi.string().trim().allow('', null),
  }),
};
