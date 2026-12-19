import { AppError } from '../utils/AppError.js';

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON payload.',
    });
  }

  // Handle Mongoose validation errors
  if (err?.name === 'ValidationError' && err.errors) {
    const details = Object.entries(err.errors).reduce((acc, [field, fieldErr]) => {
      acc[field] = fieldErr.message;
      return acc;
    }, {});
    return res.status(400).json({
      error: 'Validation failed.',
      details,
    });
  }

  // Handle Mongoose cast errors (e.g., invalid ObjectId)
  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid value for field "${err.path}".`,
    });
  }

  // Handle operational errors thrown intentionally
  if (err instanceof AppError || err?.isOperational) {
    const payload = { error: err.message };
    if (err.details) {
      payload.details = err.details;
    }
    return res.status(err.statusCode || 400).json(payload);
  }

  // Log unexpected errors server-side without leaking internals to clients
  console.error('[JobTrack API Error]', err);

  const response = {
    error: 'An unexpected server error occurred.',
  };

  if (process.env.NODE_ENV === 'development' && err?.message) {
    response.debug = err.message;
  }

  return res.status(500).json(response);
};
