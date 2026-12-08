import Joi from 'joi';

export const registerSchema = {
  body: Joi.object({
    full_name: Joi.string().trim().min(2).max(120).required(),
    email: Joi.string().trim().email().max(150).required(),
    password: Joi.string().min(6).max(100).required(),
    phone: Joi.string().trim().pattern(/^[0-9+\-\s]{8,20}$/).allow('', null),
    address: Joi.string().trim().max(500).allow('', null),
  }),
};

export const loginSchema = {
  body: Joi.object({
    email: Joi.string().trim().email().required(),
    password: Joi.string().required(),
  }),
};

export const refreshTokenSchema = {
  body: Joi.object({
    refreshToken: Joi.string().required(),
  }),
};

export const updateProfileSchema = {
  body: Joi.object({
    full_name: Joi.string().trim().min(2).max(120),
    phone: Joi.string().trim().pattern(/^[0-9+\-\s]{8,20}$/).allow('', null),
    address: Joi.string().trim().max(500).allow('', null),
  }).min(1),
};

export const changePasswordSchema = {
  body: Joi.object({
    current_password: Joi.string().required(),
    new_password: Joi.string().min(6).max(100).required(),
  }),
};
