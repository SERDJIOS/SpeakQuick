import { Router } from 'express';
import { getAvatar } from '../controllers/profile.controller.js';
import { requireDatabase } from '../middleware/database.middleware.js';

export const usersRouter = Router();
usersRouter.get('/:id/avatar', requireDatabase, getAvatar);
