const AppError = require('../utils/AppError');
const { TX_TYPES, LIMITS, ROLES } = require('../constants');

/**
 * Lightweight schema-based request validator.
 * Returns an Express middleware that validates req.body against the given schema.
 * Throws AppError(400) on first validation failure.
 *
 * Schema field descriptors:
 *   { type, required, min, max, maxLength, pattern, enum, custom }
 */
function validate(schema) {
  return (req, _res, next) => {
    for (const [field, rules] of Object.entries(schema)) {
      const value = req.body[field];
      const missing = value === undefined || value === null || value === '';

      if (rules.required && missing) {
        return next(new AppError(`'${field}' is required`, 400));
      }

      if (missing) continue; // optional field not provided — skip remaining checks

      if (rules.type === 'string') {
        if (typeof value !== 'string') {
          return next(new AppError(`'${field}' must be a string`, 400));
        }
        const trimmed = value.trim();
        if (rules.minLength && trimmed.length < rules.minLength) {
          return next(new AppError(`'${field}' must be at least ${rules.minLength} characters`, 400));
        }
        if (rules.maxLength && trimmed.length > rules.maxLength) {
          return next(new AppError(`'${field}' must be at most ${rules.maxLength} characters`, 400));
        }
        if (rules.pattern && !rules.pattern.test(trimmed)) {
          return next(new AppError(rules.patternMsg || `'${field}' format is invalid`, 400));
        }
      }

      if (rules.type === 'number') {
        const num = parseFloat(value);
        if (isNaN(num)) {
          return next(new AppError(`'${field}' must be a number`, 400));
        }
        if (rules.min !== undefined && num < rules.min) {
          return next(new AppError(`'${field}' must be >= ${rules.min}`, 400));
        }
        if (rules.max !== undefined && num > rules.max) {
          return next(new AppError(`'${field}' must be <= ${rules.max}`, 400));
        }
      }

      if (rules.enum && !rules.enum.includes(value)) {
        return next(new AppError(`'${field}' must be one of: ${rules.enum.join(', ')}`, 400));
      }

      if (rules.custom) {
        const error = rules.custom(value, req.body);
        if (error) return next(new AppError(error, 400));
      }
    }

    next();
  };
}

// ── Reusable schemas ──────────────────────────────────────────────────────────

const schemas = {
  register: {
    name:     { type: 'string', required: true,  minLength: 1, maxLength: LIMITS.NAME_MAX },
    email:    { type: 'string', required: true,  maxLength: LIMITS.EMAIL_MAX,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMsg: "Invalid email format" },
    password: { type: 'string', required: true,  minLength: LIMITS.PASSWORD_MIN, maxLength: LIMITS.PASSWORD_MAX },
  },

  login: {
    email:    { type: 'string', required: true },
    password: { type: 'string', required: true },
  },

  createUser: {
    name:     { type: 'string', required: true,  minLength: 1,  maxLength: LIMITS.NAME_MAX },
    email:    { type: 'string', required: true,  maxLength: LIMITS.EMAIL_MAX,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMsg: "Invalid email format" },
    password: { type: 'string', required: true,  minLength: LIMITS.PASSWORD_MIN, maxLength: LIMITS.PASSWORD_MAX },
    role:     { type: 'string', required: false, enum: Object.values(ROLES) },
  },

  updateUser: {
    name:     { type: 'string', required: false, minLength: 1, maxLength: LIMITS.NAME_MAX },
    email:    { type: 'string', required: false, maxLength: LIMITS.EMAIL_MAX,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMsg: "Invalid email format" },
    password: { type: 'string', required: false, minLength: LIMITS.PASSWORD_MIN, maxLength: LIMITS.PASSWORD_MAX },
    role:     { type: 'string', required: false, enum: Object.values(ROLES) },
  },

  createTransaction: {
    amount:   { type: 'number', required: true,  min: 0.01, max: LIMITS.AMOUNT_MAX },
    type:     { type: 'string', required: true,  enum: Object.values(TX_TYPES) },
    category: { type: 'string', required: true,  minLength: 1, maxLength: LIMITS.CATEGORY_MAX },
    date:     { type: 'string', required: true,
                pattern: /^\d{4}-\d{2}-\d{2}$/, patternMsg: "date must be in YYYY-MM-DD format",
                custom: (v) => {
                  const d = new Date(v);
                  return isNaN(d.getTime()) ? 'date is not a valid calendar date' : null;
                }},
    notes:    { type: 'string', required: false, maxLength: LIMITS.NOTES_MAX },
  },

  updateTransaction: {
    amount:   { type: 'number', required: false, min: 0.01, max: LIMITS.AMOUNT_MAX },
    type:     { type: 'string', required: false, enum: Object.values(TX_TYPES) },
    category: { type: 'string', required: false, minLength: 1, maxLength: LIMITS.CATEGORY_MAX },
    date:     { type: 'string', required: false,
                pattern: /^\d{4}-\d{2}-\d{2}$/, patternMsg: "date must be in YYYY-MM-DD format",
                custom: (v) => {
                  const d = new Date(v);
                  return isNaN(d.getTime()) ? 'date is not a valid calendar date' : null;
                }},
    notes:    { type: 'string', required: false, maxLength: LIMITS.NOTES_MAX },
  },
};

module.exports = { validate, schemas };
