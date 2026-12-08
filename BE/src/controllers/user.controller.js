import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import userService from '../services/user.service.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.listUsers(req.query);
  return sendSuccess(res, {
    message: 'Lấy danh sách tài khoản thành công',
    data: items,
    meta,
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, {
    message: 'Lấy chi tiết tài khoản thành công',
    data: user,
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body);
  return sendCreated(res, {
    message: 'Tạo tài khoản mới thành công',
    data: user,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user.id);
  return sendSuccess(res, {
    message: 'Cập nhật tài khoản thành công',
    data: user,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const result = await userService.deleteUser(req.params.id, req.user.id);
  return sendSuccess(res, {
    message: 'Đã vô hiệu hóa tài khoản thành công',
    data: result,
  });
});

export default {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
