import {
  createPasswordResetToken,
  getCurrentUser,
  loginUser,
  registerStudent,
  resetPassword,
} from '../services/auth.service.js';
import { sendPasswordResetEmail } from '../services/email.service.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, trial, language, locale, course } = req.body;
  validateRequiredFields({ name, email, password });

  const result = await registerStudent({ name, email, password, trial: trial === true, language, locale, course });
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  validateRequiredFields({ email, password });

  const result = await loginUser({ email, password });
  res.json(result);
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  res.json({ user });
});

export const logout = asyncHandler(async (_req, res) => {
  res.status(204).send();
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  validateRequiredFields({ email });

  const resetData = await createPasswordResetToken(email);

  if (resetData) {
    try {
      await sendPasswordResetEmail(resetData);
    } catch (error) {
      // Посетителю — понятное сообщение, техническая причина — только в логе сервера.
      console.error(`Password reset email failed: ${error.message}`);
      throw new ApiError(503, 'We could not send the email right now. Please try again in a few minutes.');
    }
  } else if (!env.isProduction) {
    // Клиенту ответ одинаковый, чтобы не раскрывать, какие адреса зарегистрированы; разработчику причина видна в логе.
    console.info(`Password reset skipped: no account for ${email}`);
  }

  res.json({
    message: 'If this email exists, password reset instructions will be sent.',
  });
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;
  validateRequiredFields({ token, password });

  const user = await resetPassword({ token, password });
  res.json({ user });
});

function validateRequiredFields(fields) {
  const missingField = Object.entries(fields).find(([, value]) => !value);

  if (missingField) {
    throw new ApiError(400, `${missingField[0]} is required.`);
  }
}
