# FinDash — Finance Dashboard

A role-based finance dashboard built with **Node.js**, **Express**, and **SQLite**.  
Track income and expenses, visualise trends with Chart.js, and control access with a three-tier RBAC system.

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Environment Variables](#environment-variables)
3. [Architecture](#architecture)
4. [Role System](#role-system)
5. [API Reference](#api-reference)
6. [Database Schema](#database-schema)
7. [Security Measures](#security-measures)
8. [Assumptions & Tradeoffs](#assumptions--tradeoffs)

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set JWT_SECRET to a strong random string (required)

# 3. Start the server
npm run dev          # development (nodemon, hot-reload)
npm start            # production
```

Server starts at **http://localhost:3000**  
Three demo accounts are created automatically on first run (empty DB):

| Role    | Email                    | Password     |
|---------|--------------------------|--------------|
| Admin   | admin@finance.com        | admin123     |
| Analyst | analyst@finance.com      | analyst123   |
| Viewer  | viewer@finance.com       | viewer123    |

> **Change the default passwords** in production via `ADMIN_PASSWORD`, `ANALYST_PASSWORD`, `VIEWER_PASSWORD` env vars before the first run.

---

## Environment Variables

| Variable           | Required | Default       | Description |
|--------------------|----------|---------------|-------------|
| `PORT`             | No       | `3000`        | HTTP server port |
| `NODE_ENV`         | No       | `development` | `development` \| `production` \| `test` |
| `JWT_SECRET`       | **Yes**  | —             | Secret for signing JWTs. Must be set or the server refuses to start. |
| `JWT_EXPIRES_IN`   | No       | `7d`          | Token lifetime (e.g. `1h`, `7d`) |
| `ADMIN_PASSWORD`   | No       | `admin123`    | Seed password for admin@finance.com |
| `ANALYST_PASSWORD` | No       | `analyst123`  | Seed password for analyst@finance.com |
| `VIEWER_PASSWORD`  | No       | `viewer123`   | Seed password for viewer@finance.com |

---

## Architecture

```
Assignment/
├── server.js                   # Entry point: startup validation, graceful shutdown
├── src/
│   ├── app.js                  # Express setup: helmet, morgan, rate-limit, routes
│   ├── constants/
│   │   └── index.js            # Shared enums: ROLES, STATUS, TX_TYPES, LIMITS
│   ├── config/
│   │   └── db.js               # SQLite init, indexes, triggers, seed
│   ├── middleware/
│   │   ├── auth.js             # JWT verification, attaches req.user
│   │   ├── role.js             # requireRole(minRole) — hierarchy check
│   │   ├── validate.js         # Schema-based request body validation
│   │   └── errorHandler.js     # Centralised Express error handler
│   ├── services/               # Business logic layer (pure functions, no req/res)
│   │   ├── authService.js
│   │   ├── userService.js
│   │   ├── transactionService.js
│   │   └── dashboardService.js
│   └── routes/                 # Thin controllers: parse → delegate → respond
│       ├── auth.js
│       ├── users.js
│       ├── transactions.js
│       └── dashboard.js
└── public/                     # Static frontend (vanilla JS + Chart.js)
    ├── index.html              # Landing page + login
    ├── dashboard.html
    ├── transactions.html
    ├── users.html
    ├── css/style.css
    └── js/
        ├── api.js              # Fetch wrapper + shared helpers
        ├── dashboard.js
        ├── transactions.js
        └── users.js
```

**Request flow:**
```
HTTP Request
  → Express middleware (helmet, morgan, rate-limit, body-parser)
  → Route handler
    → validate() middleware (schema check)
    → authenticate() middleware (JWT verify + DB user fetch)
    → requireRole() middleware (hierarchy check)
    → Service function (business logic + DB)
  → Response
  → errorHandler (catches any thrown AppError or unexpected error)
```

---

## Role System

Three roles with a numeric hierarchy:

| Role    | Level | Capabilities |
|---------|-------|--------------|
| viewer  | 1     | Dashboard summary, recent transactions (read-only) |
| analyst | 2     | All above + full transaction list, category breakdown, trends |
| admin   | 3     | All above + create/edit/delete transactions, user management |

Roles are enforced **server-side** on every request via the `requireRole` middleware.  
The `viewer` role is the default for self-registration. Only an admin can create admin accounts.

---

## API Reference

All API endpoints are prefixed with `/api`.  
Protected routes require the header: `Authorization: Bearer <token>`

### Authentication

#### `POST /api/auth/register`
Create a new account. Role defaults to `viewer`; `analyst` can be requested.  
Admin accounts cannot be created via this endpoint (admin must use `POST /api/users`).

**Body:**
```json
{
  "name":     "Jane Doe",
  "email":    "jane@example.com",
  "password": "strongpassword",
  "role":     "viewer"
}
```

**Responses:**
- `201` — `{ message, user }`
- `400` — validation error
- `409` — email already registered

---

#### `POST /api/auth/login`
Authenticate and receive a JWT.

**Body:**
```json
{ "email": "admin@finance.com", "password": "admin123" }
```

**Responses:**
- `200` — `{ token, user: { id, name, email, role } }`
- `401` — invalid credentials
- `403` — account inactive

---

#### `GET /api/auth/me`
Return the currently authenticated user.

**Responses:**
- `200` — `{ user }`
- `401` — no / invalid token

---

### Dashboard *(minimum role: viewer)*

#### `GET /api/dashboard/summary`
Total income, expenses, net balance, and transaction count.

**Response:** `{ total_income, total_expenses, net_balance, transaction_count }`

---

#### `GET /api/dashboard/recent?limit=10`
Most recent transactions (max 50).

**Response:** `{ transactions: [...] }`

---

#### `GET /api/dashboard/by-category?type=expense` *(analyst+)*
Spending/income grouped by category.

**Query params:** `type` — `income` | `expense` (optional)

**Response:** `{ breakdown: [{ category, type, count, total, avg_amount }] }`

---

#### `GET /api/dashboard/trends?period=monthly&year=2024` *(analyst+)*
Income vs. expenses over time, pivoted per period.

**Query params:**
- `period` — `monthly` (default) | `weekly`
- `year` — 4-digit year (optional filter)

**Response:** `{ period, trends: [{ period, income, expenses, net, transactions }] }`

---

### Transactions *(minimum role: analyst to read, admin to write)*

#### `GET /api/transactions`
Paginated, filterable, sortable transaction list.

**Query params:**
| Param      | Type   | Description |
|------------|--------|-------------|
| `page`     | number | Page number (default: 1) |
| `limit`    | number | Items per page (default: 20, max: 100) |
| `type`     | string | `income` \| `expense` |
| `category` | string | Exact match |
| `date_from`| string | `YYYY-MM-DD` |
| `date_to`  | string | `YYYY-MM-DD` |
| `sort`     | string | `date` \| `amount` \| `category` \| `type` \| `created_at` |
| `order`    | string | `asc` \| `desc` |

**Response:** `{ transactions, total, page, limit, pages }`

---

#### `GET /api/transactions/:id`
Single transaction by ID.

**Response:** `{ transaction }`

---

#### `POST /api/transactions` *(admin)*

**Body:**
```json
{
  "amount":   1200.00,
  "type":     "income",
  "category": "Freelance",
  "date":     "2024-06-15",
  "notes":    "Web project payment"
}
```

**Responses:** `201` — `{ transaction }` | `400` — validation error

---

#### `PUT /api/transactions/:id` *(admin)*
Partial update — only supplied fields are changed.

**Body:** Same as POST (all fields optional)

**Responses:** `200` — `{ transaction }` | `404` — not found

---

#### `DELETE /api/transactions/:id` *(admin)*
Soft-delete (sets `deleted = 1`). Record is preserved for audit purposes.

**Response:** `{ message: 'Transaction deleted' }`

---

### Users *(admin only)*

#### `GET /api/users`
**Query params:** `role`, `status`, `page`, `limit`

**Response:** `{ users, total, page, limit, pages }`

---

#### `GET /api/users/:id`
**Response:** `{ user }`

---

#### `POST /api/users`
Create any user including admin.

**Body:** `{ name, email, password, role }`

**Responses:** `201` — `{ message, user }` | `409` — email taken

---

#### `PUT /api/users/:id`
Partial update. Omit `password` to leave it unchanged.

**Body:** `{ name?, email?, password?, role? }`

---

#### `PATCH /api/users/:id/status`
Toggle active/inactive.

**Body:** `{ "status": "inactive" }`

---

#### `DELETE /api/users/:id`
Soft-delete. Preserves all transaction history. Cannot self-delete.

---

### Health Check

#### `GET /health`
No authentication required. Returns DB connectivity status.

**Response:** `{ status: 'ok', db: 'connected', uptime: 123.4 }`

---

## Database Schema

```sql
-- Users
CREATE TABLE users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  email      TEXT    UNIQUE NOT NULL,
  password   TEXT    NOT NULL,             -- bcrypt hash (cost 12)
  role       TEXT    NOT NULL DEFAULT 'viewer',
  status     TEXT    NOT NULL DEFAULT 'active',
  deleted    INTEGER NOT NULL DEFAULT 0,   -- soft delete flag
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- maintained by trigger
);

-- Transactions
CREATE TABLE transactions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  amount     REAL    NOT NULL,
  type       TEXT    NOT NULL,             -- 'income' | 'expense'
  category   TEXT    NOT NULL,
  date       TEXT    NOT NULL,             -- YYYY-MM-DD
  notes      TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  deleted    INTEGER NOT NULL DEFAULT 0,   -- soft delete flag
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- maintained by trigger
);
```

**Indexes:** `transactions(deleted)`, `(type)`, `(date)`, `(category)`, `(created_by)`, `(deleted, date)` composite; `users(email)`, `(deleted)`.

**Triggers:** `trg_users_updated_at` and `trg_transactions_updated_at` keep `updated_at` current on every UPDATE (SQLite does not support `ON UPDATE CURRENT_TIMESTAMP` natively).

---

## Security Measures

| Concern | Implementation |
|---------|---------------|
| Auth headers | `helmet` sets `X-Content-Type-Options`, `X-Frame-Options`, CSP, HSTS, etc. |
| Brute force | `express-rate-limit` — 20 req/15 min on `/api/auth`, 300 req/15 min on `/api` |
| JWT | Signed with `HS256`; server fails to start if `JWT_SECRET` is unset |
| Password storage | `bcrypt` with cost factor **12** (async — non-blocking) |
| Timing attacks | Login always runs `bcrypt.compare` even for unknown emails |
| Role escalation | Public `/register` only allows `viewer` or `analyst` |
| SQL injection | All queries use parameterised placeholders (`?`) |
| XSS | Frontend uses `textContent` / `createTextNode` for all user data; `showAlert` uses `textContent` not `innerHTML` |
| Payload size | `express.json({ limit: '10kb' })` rejects oversized bodies |
| Soft deletes | Transactions and users are soft-deleted — audit trail preserved |

---

## Assumptions & Tradeoffs

**SQLite instead of a hosted DB**  
Chosen for zero-infrastructure setup. The WAL journal mode + indexes make it suitable for single-node workloads. The tradeoff is no horizontal scaling; replace with PostgreSQL for multi-instance deployments.

**No migration system**  
`CREATE TABLE IF NOT EXISTS` is sufficient for this assignment scope. A real production app would use a migration tool (e.g. `node-pg-migrate`, `knex migrate`) to evolve the schema safely.

**No token refresh / blacklist**  
JWT tokens are stateless and valid for 7 days. Logout is client-side (token deletion). A production system would add a refresh-token flow and a server-side revocation store (e.g. Redis). The tradeoff is simplicity vs. the inability to instantly revoke a token.

**Synchronous SQLite driver**  
`node-sqlite3-wasm` exposes a synchronous API. All DB calls in the service layer are therefore synchronous. This is acceptable for SQLite (reads are in-process memory-mapped), but means heavy queries will block the event loop. For high concurrency, swap to `better-sqlite3` worker threads or a fully async driver.

**bcrypt cost factor 12**  
Higher than the common default of 10 — balances security and login latency (~200–400 ms on modern hardware). Increase to 13–14 for stricter security requirements.

**Soft delete everywhere**  
Both users and transactions use `deleted = 1` flags rather than hard `DELETE`. This preserves referential integrity and the full audit trail at the cost of slightly larger tables. A periodic archival job would clean old soft-deleted rows in production.

**No email verification**  
Registration creates accounts immediately. Adding email verification would require a mail service and token storage, which is out of scope for this assignment.
