import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import appConfig from '../config/app.config.js';
import AppError from '../utils/appError.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { User, Cart } from '../models/index.js';

export const listUsers = async (query = {}) => {
  const { page, limit, offset } = parsePagination(query);
  const where = {};

  if (query.role) {
    where.role = query.role;
  }
  if (query.is_active !== undefined) {
    where.is_active = query.is_active;
  }
  if (query.search) {
    const keyword = `%${query.search.trim()}%`;
    where[Op.or] = [
      { full_name: { [Op.iLike]: keyword } },
      { email: { [Op.iLike]: keyword } },
      { phone: { [Op.iLike]: keyword } },
    ];
  }

  const { rows, count } = await User.findAndCountAll({
    where,
    attributes: { exclude: ['password_hash'] },
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows,
    meta: buildPaginationMeta({ page, limit, total: count }),
  };
};

export const getUserById = async (id) => {
  const user = await User.findByPk(id, {
    attributes: { exclude: ['password_hash'] },
  });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'USER_NOT_FOUND');
  }
  return user;
};

export const createUser = async ({ full_name, email, password, phone, address, role, is_active }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('Email đã tồn tại trong hệ thống', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const password_hash = await bcrypt.hash(password, appConfig.bcryptSaltRounds);
  const user = await User.create({
    full_name,
    email: normalizedEmail,
    password_hash,
    phone: phone || null,
    address: address || null,
    role: role || 'customer',
    is_active: is_active !== undefined ? is_active : true,
  });

  await Cart.findOrCreate({ where: { user_id: user.id } });

  const plain = user.toJSON();
  delete plain.password_hash;
  return plain;
};

export const updateUser = async (id, payload, actorId) => {
  const user = await User.findByPk(id);
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'USER_NOT_FOUND');
  }

  if (Number(id) === Number(actorId) && payload.is_active === false) {
    throw new AppError('Không thể tự khóa tài khoản quản trị đang đăng nhập', 400, 'CANNOT_DISABLE_SELF');
  }

  if (Number(id) === Number(actorId) && payload.role && payload.role !== 'admin') {
    throw new AppError('Không thể tự hạ quyền quản trị viên của chính mình', 400, 'CANNOT_DEMOTE_SELF');
  }

  await user.update(payload);
  const plain = user.toJSON();
  delete plain.password_hash;
  return plain;
};

export const deleteUser = async (id, actorId) => {
  if (Number(id) === Number(actorId)) {
    throw new AppError('Không thể tự xóa tài khoản đang đăng nhập', 400, 'CANNOT_DELETE_SELF');
  }

  const user = await User.findByPk(id);
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'USER_NOT_FOUND');
  }

  await user.update({ is_active: false });
  return { id: user.id, is_active: false };
};

export default {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
