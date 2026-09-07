export function errorMiddleware(error, _req, res, _next) {
  res.status(error.statusCode || 500).json({
    message: error.message || 'Internal server error',
  });
}
