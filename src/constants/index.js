// ── Roles ────────────────────────────────────────────────────────────────────
const ROLES = Object.freeze({
  VIEWER:  'viewer',
  ANALYST: 'analyst',
  ADMIN:   'admin',
});

// Numeric weight — used by requireRole middleware for hierarchy checks
const ROLE_LEVEL = Object.freeze({
  [ROLES.VIEWER]:  1,
  [ROLES.ANALYST]: 2,
  [ROLES.ADMIN]:   3,
});

// Only these roles can be self-assigned at registration
const SELF_ASSIGNABLE_ROLES = Object.freeze([ROLES.VIEWER, ROLES.ANALYST]);

// ── User Status ───────────────────────────────────────────────────────────────
const STATUS = Object.freeze({
  ACTIVE:   'active',
  INACTIVE: 'inactive',
});

// ── Transaction Types ─────────────────────────────────────────────────────────
const TX_TYPES = Object.freeze({
  INCOME:  'income',
  EXPENSE: 'expense',
});

// ── Pagination ────────────────────────────────────────────────────────────────
const PAGINATION = Object.freeze({
  DEFAULT_PAGE:  1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT:     100,
});

// ── Validation Limits ─────────────────────────────────────────────────────────
const LIMITS = Object.freeze({
  NAME_MAX:     100,
  EMAIL_MAX:    254,
  PASSWORD_MIN: 6,
  PASSWORD_MAX: 128,
  CATEGORY_MAX: 100,
  NOTES_MAX:    500,
  AMOUNT_MAX:   1_000_000_000,
});

module.exports = { ROLES, ROLE_LEVEL, SELF_ASSIGNABLE_ROLES, STATUS, TX_TYPES, PAGINATION, LIMITS };
