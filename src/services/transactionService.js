const db = require('../config/db');
const AppError = require('../utils/AppError');
const { TX_TYPES, PAGINATION } = require('../constants');

const ALLOWED_SORT_COLS = Object.freeze(['date', 'amount', 'created_at', 'category', 'type']);

/**
 * List transactions with filtering, sorting, and pagination.
 */
function listTransactions({ type, category, date_from, date_to, page, limit, sort, order }) {
  const pageNum  = Math.max(1, parseInt(page)  || PAGINATION.DEFAULT_PAGE);
  const pageSize = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(limit) || PAGINATION.DEFAULT_LIMIT));
  const offset   = (pageNum - 1) * pageSize;

  const sortCol = ALLOWED_SORT_COLS.includes(sort) ? sort : 'date';
  const sortDir = order === 'asc' ? 'ASC' : 'DESC';

  let where = 'WHERE t.deleted = 0';
  const params = [];

  if (type     && Object.values(TX_TYPES).includes(type)) { where += ' AND t.type = ?';     params.push(type); }
  if (category) { where += ' AND t.category = ?';  params.push(category.trim()); }
  if (date_from){ where += ' AND t.date >= ?';      params.push(date_from); }
  if (date_to)  { where += ' AND t.date <= ?';      params.push(date_to); }

  const transactions = db.all(
    `SELECT t.*, u.name AS created_by_name
     FROM transactions t
     LEFT JOIN users u ON t.created_by = u.id
     ${where}
     ORDER BY t.${sortCol} ${sortDir}
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const { total } = db.get(
    `SELECT COUNT(*) as total FROM transactions t ${where}`,
    params
  );

  return { transactions, total, page: pageNum, limit: pageSize, pages: Math.ceil(total / pageSize) };
}

/**
 * Get a single transaction by ID.
 */
function getTransactionById(id) {
  const tx = db.get(
    `SELECT t.*, u.name AS created_by_name
     FROM transactions t
     LEFT JOIN users u ON t.created_by = u.id
     WHERE t.id = ? AND t.deleted = 0`,
    [id]
  );
  if (!tx) throw new AppError('Transaction not found', 404);
  return tx;
}

/**
 * Create a new transaction.
 */
function createTransaction({ amount, type, category, date, notes }, createdBy) {
  const result = db.run(
    'INSERT INTO transactions (amount, type, category, date, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)',
    [parseFloat(amount), type, category.trim(), date, notes ? notes.trim() : null, createdBy]
  );

  return db.get('SELECT * FROM transactions WHERE id = ?', [result.lastInsertRowid]);
}

/**
 * Update a transaction (partial update — only supplied fields change).
 */
function updateTransaction(id, { amount, type, category, date, notes }) {
  const tx = db.get('SELECT * FROM transactions WHERE id = ? AND deleted = 0', [id]);
  if (!tx) throw new AppError('Transaction not found', 404);

  db.run(
    `UPDATE transactions
     SET amount = ?, type = ?, category = ?, date = ?, notes = ?
     WHERE id = ?`,
    [
      amount !== undefined ? parseFloat(amount) : tx.amount,
      type     ?? tx.type,
      category ? category.trim() : tx.category,
      date     ?? tx.date,
      notes !== undefined ? (notes ? notes.trim() : null) : tx.notes,
      id,
    ]
  );

  return db.get('SELECT * FROM transactions WHERE id = ?', [id]);
}

/**
 * Soft-delete a transaction (preserves audit history).
 */
function deleteTransaction(id) {
  const tx = db.get('SELECT id FROM transactions WHERE id = ? AND deleted = 0', [id]);
  if (!tx) throw new AppError('Transaction not found', 404);

  db.run('UPDATE transactions SET deleted = 1 WHERE id = ?', [id]);
}

module.exports = { listTransactions, getTransactionById, createTransaction, updateTransaction, deleteTransaction };
