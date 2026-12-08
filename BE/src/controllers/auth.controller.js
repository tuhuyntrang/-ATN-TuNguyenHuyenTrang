import asyncHandler from '../utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import authService from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  return sendCreated(res, {
    message: 'Đăng ký tài khoản thành công',
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, {
    message: 'Đăng nhập thành công',
    data: result,
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const result = await authService.refreshAccessToken(req.body.refreshToken);
  return sendSuccess(res, {
    message: 'Làm mới phiên đăng nhập thành công',
    data: result,
  });
});

export const getProfile = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user.id);
  return sendSuccess(res, {
    message: 'Lấy thông tin tài khoản thành công',
    data: user,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);
  return sendSuccess(res, {
    message: 'Cập nhật hồ sơ cá nhân thành công',
    data: user,
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user.id, req.body);
  return sendSuccess(res, {
    message: 'Đổi mật khẩu thành công',
    data: result,
  });
});

export default {
  register,
  login,
  refreshToken,
  getProfile,
  updateProfile,
  changePassword,
};
