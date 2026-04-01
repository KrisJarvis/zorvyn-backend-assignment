const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '../../finance.db');

const db = new Database(DB_PATH);

function initDb() {
  // ── Pragmas ───────────────────────────────────────────────────────────────
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA synchronous  = NORMAL;
  `);

  // ── Tables ────────────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      email      TEXT    UNIQUE NOT NULL,
      password   TEXT    NOT NULL,
      role       TEXT    NOT NULL DEFAULT 'viewer',
      status     TEXT    NOT NULL DEFAULT 'active',
      deleted    INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      amount     REAL    NOT NULL,
      type       TEXT    NOT NULL,
      category   TEXT    NOT NULL,
      date       TEXT    NOT NULL,
      notes      TEXT,
      created_by INTEGER NOT NULL,
      deleted    INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
  `);

  // ── Indexes ───────────────────────────────────────────────────────────────
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_deleted      ON transactions(deleted);
    CREATE INDEX IF NOT EXISTS idx_transactions_type         ON transactions(type);
    CREATE INDEX IF NOT EXISTS idx_transactions_date         ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_transactions_category     ON transactions(category);
    CREATE INDEX IF NOT EXISTS idx_transactions_created_by   ON transactions(created_by);
    CREATE INDEX IF NOT EXISTS idx_transactions_deleted_date ON transactions(deleted, date);
    CREATE INDEX IF NOT EXISTS idx_users_email               ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_deleted             ON users(deleted);
  `);

  // ── updated_at triggers ───────────────────────────────────────────────────
  // SQLite does not support ON UPDATE; triggers are the correct approach.
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_users_updated_at
    AFTER UPDATE ON users
    FOR EACH ROW
    BEGIN
      UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_transactions_updated_at
    AFTER UPDATE ON transactions
    FOR EACH ROW
    BEGIN
      UPDATE transactions SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;
  `);

  // ── Seed default users (only on empty DB) ─────────────────────────────────
  const { c } = db.get('SELECT COUNT(*) as c FROM users WHERE deleted = 0');
  if (c === 0) {
    const adminHash    = bcrypt.hashSync(process.env.ADMIN_PASSWORD    || 'admin123',    10);
    const analystHash  = bcrypt.hashSync(process.env.ANALYST_PASSWORD  || 'analyst123',  10);
    const viewerHash   = bcrypt.hashSync(process.env.VIEWER_PASSWORD   || 'viewer123',   10);

    db.run(
      `INSERT INTO users (name, email, password, role) VALUES
        ('Admin',   'admin@finance.com',   ?, 'admin'),
        ('Analyst', 'analyst@finance.com', ?, 'analyst'),
        ('Viewer',  'viewer@finance.com',  ?, 'viewer')`,
      [adminHash, analystHash, viewerHash]
    );

    // ── Seed demo transactions ──────────────────────────────────────────────
    const adminId = db.get('SELECT id FROM users WHERE email = ?', ['admin@finance.com']).id;

    const today = new Date();
    const d = (offsetDays) => {
      const dt = new Date(today);
      dt.setDate(dt.getDate() - offsetDays);
      return dt.toISOString().slice(0, 10);
    };

    db.run(`
      INSERT INTO transactions (amount, type, category, date, notes, created_by) VALUES
        (8500.00,  'income',  'Salary',        '${d(0)}',  'Monthly salary',              ${adminId}),
        (1200.00,  'income',  'Freelance',      '${d(3)}',  'Web project payment',         ${adminId}),
        (350.00,   'expense', 'Rent',           '${d(1)}',  'Monthly rent',                ${adminId}),
        (120.50,   'expense', 'Groceries',      '${d(2)}',  'Weekly groceries',            ${adminId}),
        (89.99,    'expense', 'Utilities',      '${d(4)}',  'Electric bill',               ${adminId}),
        (500.00,   'income',  'Investment',     '${d(5)}',  'Dividend payout',             ${adminId}),
        (45.00,    'expense', 'Transport',      '${d(5)}',  'Monthly transit pass',        ${adminId}),
        (200.00,   'expense', 'Entertainment',  '${d(6)}',  'Streaming + dining out',      ${adminId}),
        (9500.00,  'income',  'Salary',         '${d(31)}', 'Monthly salary',              ${adminId}),
        (750.00,   'income',  'Freelance',      '${d(35)}', 'Logo design project',         ${adminId}),
        (350.00,   'expense', 'Rent',           '${d(32)}', 'Monthly rent',                ${adminId}),
        (95.30,    'expense', 'Groceries',      '${d(33)}', 'Weekly groceries',            ${adminId}),
        (150.00,   'expense', 'Healthcare',     '${d(38)}', 'Doctor visit',                ${adminId}),
        (60.00,    'expense', 'Utilities',      '${d(40)}', 'Internet bill',               ${adminId}),
        (8500.00,  'income',  'Salary',         '${d(62)}', 'Monthly salary',              ${adminId}),
        (300.00,   'expense', 'Rent',           '${d(63)}', 'Monthly rent',                ${adminId}),
        (110.00,   'expense', 'Groceries',      '${d(64)}', 'Weekly groceries',            ${adminId}),
        (400.00,   'income',  'Investment',     '${d(65)}', 'Quarterly dividend',          ${adminId}),
        (75.00,    'expense', 'Transport',      '${d(66)}', 'Fuel',                        ${adminId}),
        (55.00,    'expense', 'Entertainment',  '${d(68)}', 'Cinema tickets',              ${adminId})
    `);

    console.log('[DB] Seed complete — 3 demo users, 20 transactions created.');
    console.log('[DB] Admin:   admin@finance.com  / admin123');
    console.log('[DB] Analyst: analyst@finance.com / analyst123');
    console.log('[DB] Viewer:  viewer@finance.com  / viewer123');
    console.log('[DB] Change default passwords in production via ADMIN_PASSWORD env var.');
  }
}

initDb();

module.exports = db;
