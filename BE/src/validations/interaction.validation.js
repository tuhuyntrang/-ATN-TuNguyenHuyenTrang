import Joi from 'joi';

export const createReviewSchema = {
  body: Joi.object({
    product_id: Joi.number().integer().positive().required(),
    order_id: Joi.number().integer().positive().allow(null),
    rating: Joi.number().integer().min(1).max(5).required(),
    comment: Joi.string().trim().max(1000).allow('', null),
  }),
};

export const trackInteractionSchema = {
  body: Joi.object({
    product_id: Joi.number().integer().positive().required(),
    interaction_type: Joi.string()
      .valid('view', 'click', 'search', 'add_to_cart', 'purchase', 'review')
      .required(),
    session_id: Joi.string().trim().max(100).allow('', null),
    metadata: Joi.object().default({}),
  }),
};

export const recommendationQuerySchema = {
  query: Joi.object({
    limit: Joi.number().integer().min(1).max(30).default(8),
    session_id: Joi.string().trim().max(100).allow('', null),
    season: Joi.string().trim().allow('', null),
    category_id: Joi.number().integer().positive(),
  }),
};
