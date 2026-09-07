import { env } from '../config/env.js';

export function errorMiddleware(error, _req, res, _next) {
  const statusCode = error.statusCode || 500;

  res.status(statusCode).json({
    message: error.message || 'Internal server error',
    ...(env.isProduction ? {} : { stack: error.stack }),
  });
}
