import Joi from 'joi';

export const createCategorySchema = {
  body: Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    slug: Joi.string().trim().min(2).max(120),
    description: Joi.string().trim().allow('', null),
    image_url: Joi.string().trim().uri().allow('', null),
    is_active: Joi.boolean().default(true),
  }),
};

export const updateCategorySchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    name: Joi.string().trim().min(2).max(100),
    slug: Joi.string().trim().min(2).max(120),
    description: Joi.string().trim().allow('', null),
    image_url: Joi.string().trim().uri().allow('', null),
    is_active: Joi.boolean(),
  }).min(1),
};
