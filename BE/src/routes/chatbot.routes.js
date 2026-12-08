import { Router } from 'express';
import chatbotController from '../controllers/chatbot.controller.js';
import { authenticate, optionalAuth } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import {
  sendChatMessageSchema,
  confirmChatActionSchema,
} from '../validations/chatbot.validation.js';

const router = Router();

router.post('/message', optionalAuth, validate(sendChatMessageSchema), chatbotController.sendMessage);
router.post(
  '/confirm-action',
  authenticate,
  validate(confirmChatActionSchema),
  chatbotController.confirmAction
);
router.get('/sessions', authenticate, chatbotController.listUserSessions);
router.get('/sessions/:sessionToken', optionalAuth, chatbotController.getSessionHistory);

export default router;
