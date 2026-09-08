import { Router } from 'express';
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetUserPassword,
} from '../controllers/auth.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireDatabase } from '../middleware/database.middleware.js';

export const authRouter = Router();

authRouter.use(requireDatabase);

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/logout', authMiddleware, logout);
authRouter.get('/me', authMiddleware, me);
authRouter.post('/forgot-password', forgotPassword);
authRouter.post('/reset-password/:token', resetUserPassword);
