import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import chatbotService from '../services/chatbot.service.js';

export const sendMessage = asyncHandler(async (req, res) => {
  const result = await chatbotService.sendMessage({
    user: req.user || null,
    session_token: req.body.session_token || null,
    message: req.body.message,
  });

  return sendSuccess(res, {
    message: 'Phản hồi từ trợ lý chatbot thành công',
    data: result,
  });
});

export const confirmAction = asyncHandler(async (req, res) => {
  const result = await chatbotService.confirmPendingAction({
    user: req.user,
    message_id: req.body.message_id,
    action_token: req.body.action_token,
    confirm: req.body.confirm,
  });

  return sendSuccess(res, {
    message: result.executed
      ? 'Đã xác nhận và thực thi thao tác giỏ hàng thành công'
      : 'Đã hủy thao tác giỏ hàng theo xác nhận của khách hàng',
    data: result,
  });
});

export const getSessionHistory = asyncHandler(async (req, res) => {
  const session = await chatbotService.getSessionHistory(req.params.sessionToken, req.user);
  return sendSuccess(res, {
    message: 'Lấy lịch sử hội thoại chatbot thành công',
    data: session,
  });
});

export const listUserSessions = asyncHandler(async (req, res) => {
  const sessions = await chatbotService.listUserSessions(req.user.id);
  return sendSuccess(res, {
    message: 'Lấy danh sách phiên hội thoại thành công',
    data: sessions,
  });
});

export default {
  sendMessage,
  confirmAction,
  getSessionHistory,
  listUserSessions,
};
