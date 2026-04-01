const bcrypt = require('bcryptjs');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const { STATUS, ROLES, PAGINATION } = require('../constants');

/**
 * List users with optional role/status filters and pagination.
 */
function listUsers({ role, status, page, limit }) {
  const pageNum  = Math.max(1, parseInt(page)  || PAGINATION.DEFAULT_PAGE);
  const pageSize = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(limit) || PAGINATION.DEFAULT_LIMIT));
  const offset   = (pageNum - 1) * pageSize;

  let where = 'WHERE deleted = 0';
  const params = [];

  if (role   && Object.values(ROLES).includes(role))     { where += ' AND role = ?';   params.push(role); }
  if (status && Object.values(STATUS).includes(status))  { where += ' AND status = ?'; params.push(status); }

  const users = db.all(
    `SELECT id, name, email, role, status, created_at, updated_at
     FROM users ${where}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const { total } = db.get(`SELECT COUNT(*) as total FROM users ${where}`, params);

  return { users, total, page: pageNum, limit: pageSize, pages: Math.ceil(total / pageSize) };
}

/**
 * Get a single user by ID (excludes deleted).
 */
function getUserById(id) {
  const user = db.get(
    'SELECT id, name, email, role, status, created_at, updated_at FROM users WHERE id = ? AND deleted = 0',
    [id]
  );
  if (!user) throw new AppError('User not found', 404);
  return user;
}

/**
 * Create a user (admin action — any role can be assigned).
 */
async function createUser({ name, email, password, role }) {
  const normalizedEmail = email.toLowerCase();
  const existing = db.get('SELECT id FROM users WHERE email = ? AND deleted = 0', [normalizedEmail]);
  if (existing) throw new AppError('Email already registered', 409);

  const assignedRole = Object.values(ROLES).includes(role) ? role : ROLES.VIEWER;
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
 * Update name, email, role, or password for a user.
 * Only fields provided in the payload are changed.
 */
async function updateUser(id, { name, email, password, role }, requesterId) {
  const user = db.get('SELECT * FROM users WHERE id = ? AND deleted = 0', [id]);
  if (!user) throw new AppError('User not found', 404);

  // Prevent changing own role (could be used to self-elevate)
  if (String(id) === String(requesterId) && role && role !== user.role) {
    throw new AppError('You cannot change your own role', 403);
  }

  if (email) {
    const normalizedEmail = email.toLowerCase();
    const conflict = db.get(
      'SELECT id FROM users WHERE email = ? AND id != ? AND deleted = 0',
      [normalizedEmail, id]
    );
    if (conflict) throw new AppError('Email already in use', 409);
  }

  const newHash = password ? await bcrypt.hash(password, 12) : user.password;
  const assignedRole = role && Object.values(ROLES).includes(role) ? role : user.role;

  db.run(
    `UPDATE users SET name = ?, email = ?, password = ?, role = ? WHERE id = ?`,
    [
      name  ? name.trim()            : user.name,
      email ? email.toLowerCase()    : user.email,
      newHash,
      assignedRole,
      id,
    ]
  );

  return db.get(
    'SELECT id, name, email, role, status, created_at, updated_at FROM users WHERE id = ?',
    [id]
  );
}

/**
 * Toggle a user's active/inactive status.
 * An admin cannot deactivate themselves.
 */
function setUserStatus(id, status, requesterId) {
  if (String(id) === String(requesterId)) {
    throw new AppError('You cannot change your own account status', 403);
  }

  const user = db.get('SELECT id FROM users WHERE id = ? AND deleted = 0', [id]);
  if (!user) throw new AppError('User not found', 404);

  if (!Object.values(STATUS).includes(status)) {
    throw new AppError('Invalid status value', 400);
  }

  db.run('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  return db.get(
    'SELECT id, name, email, role, status, updated_at FROM users WHERE id = ?',
    [id]
  );
}

/**
 * Soft-delete a user. Preserves all transaction history.
 * An admin cannot delete themselves.
 */
function deleteUser(id, requesterId) {
  if (String(id) === String(requesterId)) {
    throw new AppError('You cannot delete your own account', 403);
  }

  const user = db.get('SELECT id FROM users WHERE id = ? AND deleted = 0', [id]);
  if (!user) throw new AppError('User not found', 404);

  db.run('UPDATE users SET deleted = 1, status = ? WHERE id = ?', [STATUS.INACTIVE, id]);
}

module.exports = { listUsers, getUserById, createUser, updateUser, setUserStatus, deleteUser };
