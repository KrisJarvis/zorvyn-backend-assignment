const jwt = require('jsonwebtoken');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { STATUS } = require('../constants');

/**
 * JWT authentication middleware.
 *
 * Validates the Bearer token, re-fetches the user from the DB on every
 * request (so deactivation or deletion takes effect immediately), and
 * attaches req.user for downstream handlers.
 */
async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return next(new AppError('No token provided', 401));
    }

    if (!process.env.JWT_SECRET) {
      return next(new AppError('Server misconfiguration: JWT_SECRET is not set', 500));
    }

    const token = header.split(' ')[1];
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const user = db.get(
      'SELECT id, name, email, role, status FROM users WHERE id = ? AND deleted = 0',
      [payload.id]
    );

    if (!user)                          return next(new AppError('User not found', 401));
    if (user.status === STATUS.INACTIVE) return next(new AppError('Account is inactive', 403));

    req.user = user;
    next();
  } catch (err) {
    // JsonWebTokenError / TokenExpiredError → handled by errorHandler
    next(err);
  }
}

module.exports = authenticate;
