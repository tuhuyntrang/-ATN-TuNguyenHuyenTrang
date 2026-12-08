import Joi from 'joi';

export const createSeasonSchema = {
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30).required(),
    name: Joi.string().trim().min(2).max(120).required(),
    season_type: Joi.string()
      .valid('xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam')
      .required(),
    start_date: Joi.date().iso().required(),
    end_date: Joi.date().iso().greater(Joi.ref('start_date')).required(),
    avg_temperature: Joi.number().min(-10).max(55).allow(null),
    avg_rainfall_mm: Joi.number().min(0).allow(null),
    status: Joi.string().valid('planned', 'active', 'completed').default('planned'),
    description: Joi.string().trim().allow('', null),
  }),
};

export const updateSeasonSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    code: Joi.string().trim().min(2).max(30),
    name: Joi.string().trim().min(2).max(120),
    season_type: Joi.string().valid('xuan', 'ha', 'thu', 'dong', 'dong_xuan', 'he_thu', 'quanh_nam'),
    start_date: Joi.date().iso(),
    end_date: Joi.date().iso(),
    avg_temperature: Joi.number().min(-10).max(55).allow(null),
    avg_rainfall_mm: Joi.number().min(0).allow(null),
    status: Joi.string().valid('planned', 'active', 'completed'),
    description: Joi.string().trim().allow('', null),
  }).min(1),
};
