import Joi from 'joi';

export const idParamSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
};

export const createUserSchema = {
  body: Joi.object({
    full_name: Joi.string().trim().min(2).max(120).required(),
    email: Joi.string().trim().email().max(150).required(),
    password: Joi.string().min(6).max(100).required(),
    phone: Joi.string().trim().max(20).allow('', null),
    address: Joi.string().trim().max(500).allow('', null),
    role: Joi.string().valid('customer', 'manager', 'admin').default('customer'),
    is_active: Joi.boolean().default(true),
  }),
};

export const updateUserSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    full_name: Joi.string().trim().min(2).max(120),
    phone: Joi.string().trim().max(20).allow('', null),
    address: Joi.string().trim().max(500).allow('', null),
    role: Joi.string().valid('customer', 'manager', 'admin'),
    is_active: Joi.boolean(),
  }).min(1),
};

export const listUsersQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    role: Joi.string().valid('customer', 'manager', 'admin'),
    is_active: Joi.boolean(),
    search: Joi.string().trim().allow(''),
  }),
};
