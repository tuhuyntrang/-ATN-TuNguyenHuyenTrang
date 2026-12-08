import Joi from 'joi';

export const sendChatMessageSchema = {
  body: Joi.object({
    session_token: Joi.string().trim().max(100).allow('', null),
    message: Joi.string().trim().min(1).max(2000).required(),
  }),
};

export const confirmChatActionSchema = {
  body: Joi.object({
    message_id: Joi.number().integer().positive().required(),
    action_token: Joi.string().trim().required(),
    confirm: Joi.boolean().required(),
  }),
};
