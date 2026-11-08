import { Router } from 'express';
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetUserPassword,
} from '../controllers/auth.controller.js';
import { removeAvatar, setAvatar, updateProfile } from '../controllers/profile.controller.js';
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
// Профиль: имя и фото, которые видят преподаватель и ученик друг у друга.
authRouter.patch('/me', authMiddleware, updateProfile);
authRouter.put('/me/avatar', authMiddleware, setAvatar);
authRouter.delete('/me/avatar', authMiddleware, removeAvatar);
