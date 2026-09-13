import multer from 'multer';
import { env } from '../config/env.js';

export function errorMiddleware(error, _req, res, _next) {
  // Ошибки лимита multipart относятся к запросу клиента, а не к падению сервера.
  const statusCode = error instanceof multer.MulterError ? 400 : error.statusCode || 500;

  res.status(statusCode).json({
    message: error.message || 'Internal server error',
    ...(env.isProduction ? {} : { stack: error.stack }),
  });
}
