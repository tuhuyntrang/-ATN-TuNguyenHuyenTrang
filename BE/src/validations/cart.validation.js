import Joi from 'joi';

export const addCartItemSchema = {
  body: Joi.object({
    product_id: Joi.number().integer().positive().required(),
    quantity: Joi.number().integer().min(1).max(999).required(),
  }),
};

export const updateCartItemSchema = {
  params: Joi.object({
    itemId: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    quantity: Joi.number().integer().min(1).max(999).required(),
  }),
};

export const cartItemParamSchema = {
  params: Joi.object({
    itemId: Joi.number().integer().positive().required(),
  }),
};
