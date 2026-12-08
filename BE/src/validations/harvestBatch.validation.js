import Joi from 'joi';

export const createHarvestBatchSchema = {
  body: Joi.object({
    batch_code: Joi.string().trim().min(3).max(50).required(),
    farm_zone_id: Joi.number().integer().positive().required(),
    season_id: Joi.number().integer().positive().required(),
    crop_id: Joi.number().integer().positive().required(),
    product_id: Joi.number().integer().positive().allow(null),
    planted_date: Joi.date().iso().allow(null),
    harvest_date: Joi.date().iso().required(),
    expiry_date: Joi.date().iso().greater(Joi.ref('harvest_date')).required(),
    harvested_quantity: Joi.number().integer().positive().required(),
    remaining_quantity: Joi.number().integer().min(0),
    quality_grade: Joi.string().valid('A', 'B', 'C').default('A'),
    status: Joi.string()
      .valid('harvesting', 'available', 'depleted', 'expired', 'recalled')
      .default('available'),
    sync_product_stock: Joi.boolean().default(true),
    notes: Joi.string().trim().allow('', null),
  }),
};

export const updateHarvestBatchSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    product_id: Joi.number().integer().positive().allow(null),
    expiry_date: Joi.date().iso(),
    remaining_quantity: Joi.number().integer().min(0),
    quality_grade: Joi.string().valid('A', 'B', 'C'),
    status: Joi.string().valid('harvesting', 'available', 'depleted', 'expired', 'recalled'),
    notes: Joi.string().trim().allow('', null),
  }).min(1),
};
