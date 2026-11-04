import multer from 'multer';
import { env } from '../config/env.js';

export function errorMiddleware(error, _req, res, _next) {
  // Ошибки лимита multipart относятся к запросу клиента, а не к падению сервера.
  const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
  const statusCode = tooLarge ? 413 : error instanceof multer.MulterError ? 400 : error.statusCode || 500;
  const message = tooLarge ? `The file is larger than ${formatLimit(env.uploadMaxMb)}.` : error.message;

  res.status(statusCode).json({
    message: message || 'Internal server error',
    ...(env.isProduction ? {} : { stack: error.stack }),
  });
}

const formatLimit = megabytes => megabytes >= 1024 ? `${+(megabytes / 1024).toFixed(1)} GB` : `${megabytes} MB`;
