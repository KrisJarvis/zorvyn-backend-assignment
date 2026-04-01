const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { SELF_ASSIGNABLE_ROLES, ROLES, STATUS, LIMITS } = require('../constants');

/**
 * Register a new user.
 * Role is capped to SELF_ASSIGNABLE_ROLES — admins cannot be created via public API.
 *
 * @param {{ name, email, password, role }} data
 * @returns {Promise<object>} Created user (no password field)
 */
async function register({ name, email, password, role }) {
  const normalizedEmail = email.toLowerCase();

  const existing = db.get('SELECT id FROM users WHERE email = ? AND deleted = 0', [normalizedEmail]);
  if (existing) throw new AppError('Email already registered', 409);

  // Prevent self-elevation to admin via open registration
  const assignedRole = SELF_ASSIGNABLE_ROLES.includes(role) ? role : ROLES.VIEWER;

  const hash = await bcrypt.hash(password, 12);
  const result = db.run(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
    [name.trim(), normalizedEmail, hash, assignedRole]
  );

  return db.get(
    'SELECT id, name, email, role, status, created_at FROM users WHERE id = ?',
    [result.lastInsertRowid]
  );
}

/**
 * Authenticate a user and return a signed JWT + public user data.
 *
 * @param {{ email, password }} credentials
 * @returns {Promise<{ token: string, user: object }>}
 */
async function login({ email, password }) {
  if (!process.env.JWT_SECRET) {
    throw new AppError('Server misconfiguration: JWT_SECRET is not set', 500);
  }

  const user = db.get(
    'SELECT * FROM users WHERE email = ? AND deleted = 0',
    [email.toLowerCase()]
  );

  // Use a constant-time comparison path regardless of whether user exists
  // to prevent user enumeration via timing attacks.
  const hash = user ? user.password : '$2a$12$invalidhashfortimingprotection000000000000000';
  const valid = await bcrypt.compare(password, hash);

  if (!user || !valid) throw new AppError('Invalid credentials', 401);
  if (user.status === STATUS.INACTIVE) throw new AppError('Account is inactive', 403);

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

module.exports = { register, login };
