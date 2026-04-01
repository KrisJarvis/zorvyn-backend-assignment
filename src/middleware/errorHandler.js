const AppError = require('../utils/AppError');

/**
 * Centralised Express error-handling middleware.
 * Must be registered LAST in app.js (after all routes).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Operational errors (AppError) — safe to expose message to client
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message });
  }

  // JWT library errors — map to 401
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  // Validation errors from express-validator (if ever used externally)
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }

  // Unexpected errors — log stack, hide internals from client
  console.error('[ERROR]', err);
  return res.status(500).json({ message: 'Internal server error' });
}

module.exports = errorHandler;
