const db = require('../config/db');

/**
 * Overall financial summary: total income, expenses, net balance, transaction count.
 */
function getSummary() {
  const { total: income } = db.get(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'income' AND deleted = 0`
  );
  const { total: expenses } = db.get(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'expense' AND deleted = 0`
  );
  const { total: count } = db.get(
    `SELECT COUNT(*) as total FROM transactions WHERE deleted = 0`
  );

  return {
    total_income:       income,
    total_expenses:     expenses,
    net_balance:        income - expenses,
    transaction_count:  count,
  };
}

/**
 * Most recent N transactions (default 10, max 50).
 */
function getRecentTransactions(limit) {
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 10));

  return db.all(
    `SELECT t.*, u.name AS created_by_name
     FROM transactions t
     LEFT JOIN users u ON t.created_by = u.id
     WHERE t.deleted = 0
     ORDER BY t.created_at DESC
     LIMIT ?`,
    [safeLimit]
  );
}

/**
 * Spending / income breakdown grouped by category (and optionally type).
 */
function getCategoryBreakdown(type) {
  let where = 'WHERE deleted = 0';
  const params = [];

  if (type && ['income', 'expense'].includes(type)) {
    where += ' AND type = ?';
    params.push(type);
  }

  return db.all(
    `SELECT category, type, COUNT(*) AS count, SUM(amount) AS total, AVG(amount) AS avg_amount
     FROM transactions
     ${where}
     GROUP BY category, type
     ORDER BY total DESC`,
    params
  );
}

/**
 * Income vs expenses over time, pivoted per period.
 *
 * @param {'monthly'|'weekly'} period
 * @param {string|undefined}   year    - 4-digit year string, e.g. '2024'
 * @returns {{ period: string, income: number, expenses: number, net: number, transactions: number }[]}
 */
function getTrends(period, year) {
  const groupExpr = period === 'weekly'
    ? "strftime('%Y-W%W', date)"
    : "strftime('%Y-%m', date)";

  let where = 'WHERE deleted = 0';
  const params = [];

  if (year && /^\d{4}$/.test(year)) {
    where += ` AND strftime('%Y', date) = ?`;
    params.push(year);
  }

  const rows = db.all(
    `SELECT ${groupExpr} AS period, type, SUM(amount) AS total, COUNT(*) AS count
     FROM transactions
     ${where}
     GROUP BY ${groupExpr}, type
     ORDER BY period ASC`,
    params
  );

  // Pivot flat rows → { period, income, expenses, net, transactions }
  const map = {};
  for (const row of rows) {
    if (!map[row.period]) {
      map[row.period] = { period: row.period, income: 0, expenses: 0, net: 0, transactions: 0 };
    }
    if (row.type === 'income') {
      map[row.period].income += row.total;
    } else {
      map[row.period].expenses += row.total;
    }
    map[row.period].transactions += row.count;
  }

  for (const p of Object.values(map)) {
    p.net = p.income - p.expenses;
  }

  return Object.values(map);
}

module.exports = { getSummary, getRecentTransactions, getCategoryBreakdown, getTrends };
