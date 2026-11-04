import { Router } from 'express';
import * as controller from '../controllers/workspace.controller.js';
import { requireDatabase } from '../middleware/database.middleware.js';

// Скачивание по одноразовой ссылке: авторизация уже проверена при её выдаче и проверяется снова внутри.
export const filesRouter = Router();
filesRouter.get('/:token', requireDatabase, controller.downloadByLink);
