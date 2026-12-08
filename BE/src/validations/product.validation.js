import Joi from 'joi';

export const listProductsQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    search: Joi.string().trim().allow(''),
    category_id: Joi.number().integer().positive(),
    crop_id: Joi.number().integer().positive(),
    min_price: Joi.number().min(0),
    max_price: Joi.number().min(0),
    is_organic: Joi.boolean(),
    in_stock: Joi.boolean(),
    season: Joi.string().trim(),
    tag: Joi.string().trim(),
    is_active: Joi.boolean(),
    sort: Joi.string().valid(
      'newest',
      'price_asc',
      'price_desc',
      'popular',
      'rating'
    ),
  }),
};

export const createProductSchema = {
  body: Joi.object({
    sku: Joi.string().trim().min(2).max(50).required(),
    name: Joi.string().trim().min(2).max(180).required(),
    slug: Joi.string().trim().min(2).max(200),
    category_id: Joi.number().integer().positive().required(),
    crop_id: Joi.number().integer().positive().allow(null),
    description: Joi.string().trim().allow('', null),
    price: Joi.number().positive().required(),
    original_price: Joi.number().positive().allow(null),
    unit: Joi.string().trim().max(30).default('kg'),
    stock_quantity: Joi.number().integer().min(0).default(0),
    min_stock_threshold: Joi.number().integer().min(0).default(15),
    image_url: Joi.string().trim().allow('', null),
    gallery_urls: Joi.array().items(Joi.string().trim()).default([]),
    tags: Joi.array().items(Joi.string().trim()).default([]),
    season_tags: Joi.array().items(Joi.string().trim()).default([]),
    is_organic: Joi.boolean().default(false),
    certification: Joi.string().trim().max(80).allow('', null),
    is_active: Joi.boolean().default(true),
  }),
};

export const updateProductSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required(),
  }),
  body: Joi.object({
    sku: Joi.string().trim().min(2).max(50),
    name: Joi.string().trim().min(2).max(180),
    slug: Joi.string().trim().min(2).max(200),
    category_id: Joi.number().integer().positive(),
    crop_id: Joi.number().integer().positive().allow(null),
    description: Joi.string().trim().allow('', null),
    price: Joi.number().positive(),
    original_price: Joi.number().positive().allow(null),
    unit: Joi.string().trim().max(30),
    stock_quantity: Joi.number().integer().min(0),
    min_stock_threshold: Joi.number().integer().min(0),
    image_url: Joi.string().trim().allow('', null),
    gallery_urls: Joi.array().items(Joi.string().trim()),
    tags: Joi.array().items(Joi.string().trim()),
    season_tags: Joi.array().items(Joi.string().trim()),
    is_organic: Joi.boolean(),
    certification: Joi.string().trim().max(80).allow('', null),
    is_active: Joi.boolean(),
  }).min(1),
};
