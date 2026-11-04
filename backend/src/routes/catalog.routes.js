import { Router } from 'express';
import { getCatalog } from '../config/course-catalog.js';

// Каталог открыт без входа: главная показывает цены ещё до регистрации.
export const catalogRouter = Router();
catalogRouter.get('/', (_req, res) => res.json(getCatalog()));
