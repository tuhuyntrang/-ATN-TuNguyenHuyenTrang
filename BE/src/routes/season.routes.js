import { Router } from 'express';
import { ROLES } from '../config/app.config.js';
import seasonController from '../controllers/season.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.middleware.js';
import { idParamSchema } from '../validations/user.validation.js';
import {
  createSeasonSchema,
  updateSeasonSchema,
} from '../validations/season.validation.js';

const router = Router();

router.get('/', seasonController.listSeasons);
router.get('/:id', validate(idParamSchema), seasonController.getSeasonById);

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(createSeasonSchema),
  seasonController.createSeason
);
router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validate(updateSeasonSchema),
  seasonController.updateSeason
);
router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN),
  validate(idParamSchema),
  seasonController.deleteSeason
);

export default router;
