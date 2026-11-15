import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { requireDatabase } from '../middleware/database.middleware.js';
import { submitContactMessage } from '../services/contact.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Форма открыта без входа, поэтому с одного адреса — не больше нескольких сообщений за 15 минут.
export const contactRouter = Router();
contactRouter.post('/',
  rateLimit({ windowMs: 15 * 60 * 1000, limit: env.contactRateLimitMax, standardHeaders: 'draft-8', legacyHeaders: false }),
  requireDatabase,
  asyncHandler(async (req, res) => {
    await submitContactMessage(req.body || {});
    res.status(201).json({ sent: true });
  }));
