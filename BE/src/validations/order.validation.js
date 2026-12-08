import Joi from 'joi';

export const createOrderSchema = {
  body: Joi.object({
    shipping_name: Joi.string().trim().min(2).max(120).required(),
    shipping_phone: Joi.string().trim().min(8).max(20).required(),
    shipping_address: Joi.string().trim().min(5).max(500).required(),
    payment_method: Joi.string()
      .valid('cod', 'bank_transfer', 'momo', 'vnpay')
      .default('cod'),
    note: Joi.string().trim().max(500).allow('', null),
    items: Joi.array()
      .items(
        Joi.object({
          product_id: Joi.number().integer().positive().required(),
          quantity: Joi.number().integer().min(1).max(999).required(),
        })
      )
      .min(1)
      .optional(),
  }),
};

export const updateOrderStatusSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    status: Joi.string()
      .valid('pending', 'confirmed', 'packing', 'shipping', 'delivered', 'cancelled')
      .required(),
    payment_status: Joi.string().valid('unpaid', 'paid', 'refunded'),
    cancelled_reason: Joi.string().trim().max(500).allow('', null),
  }),
};

export const cancelOrderSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    reason: Joi.string().trim().max(500).allow('', null),
  }),
};

export const listOrdersQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    status: Joi.string().valid('pending', 'confirmed', 'packing', 'shipping', 'delivered', 'cancelled'),
    payment_status: Joi.string().valid('unpaid', 'paid', 'refunded'),
    search: Joi.string().trim().allow(''),
  }),
};
