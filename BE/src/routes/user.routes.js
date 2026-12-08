import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import userController from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import {
  idParamSchema,
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema,
} from '../validations/user.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listUsersQuerySchema), userController.listUsers);
router.get('/:id', validate(idParamSchema), userController.getUserById);
router.post('/', validate(createUserSchema), userController.createUser);
router.put('/:id', validate(updateUserSchema), userController.updateUser);
router.delete('/:id', validate(idParamSchema), userController.deleteUser);

export default router;
