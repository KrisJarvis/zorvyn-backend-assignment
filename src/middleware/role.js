const AppError = require('../utils/AppError');
const { ROLE_LEVEL } = require('../constants');

/**
 * Role-based access control middleware.
 *
 * Usage:  router.get('/route', authenticate, requireRole('analyst'), handler)
 *
 * Access is granted when the authenticated user's role level is >= the
 * required role level (hierarchy: viewer < analyst < admin).
 *
 * @param {string} minRole - Minimum role required ('viewer' | 'analyst' | 'admin')
 */
function requireRole(minRole) {
  return (req, _res, next) => {
    const userLevel = ROLE_LEVEL[req.user?.role] ?? 0;
    const required  = ROLE_LEVEL[minRole]         ?? 0;

    if (userLevel < required) {
      return next(new AppError('Insufficient permissions', 403));
    }

    next();
  };
}

module.exports = requireRole;
