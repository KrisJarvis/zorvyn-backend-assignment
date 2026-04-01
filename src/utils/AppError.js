/**
 * Operational error with an HTTP status code.
 * Thrown from services; caught by the centralised error handler.
 */
class AppError extends Error {
  /**
   * @param {string} message   - Human-readable message sent to the client
   * @param {number} statusCode - HTTP status code (4xx / 5xx)
   */
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // distinguishes from unexpected programming errors
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
