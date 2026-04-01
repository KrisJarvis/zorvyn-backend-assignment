require('dotenv').config();
const app = require('./src/app');
const http = require('http');

const server = app.listen(3005, async () => {
  const base = 'http://localhost:3005';
  let pass = 0, fail = 0;

  async function req(method, path, body, token) {
    return new Promise(resolve => {
      const data = body ? JSON.stringify(body) : null;
      const opts = {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      };
      const r = http.request(base + path, opts, res => {
        let raw = '';
        res.on('data', d => raw += d);
        res.on('end', () => {
          try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
          catch { resolve({ status: res.statusCode, body: raw }); }
        });
      });
      r.on('error', e => resolve({ status: 0, body: e.message }));
      if (data) r.write(data);
      r.end();
    });
  }

  function check(label, condition, got) {
    if (condition) { console.log('  PASS', label); pass++; }
    else           { console.log('  FAIL', label, '->', JSON.stringify(got)); fail++; }
  }

  // ── Static pages ─────────────────────────────────────────────────
  console.log('\n[Static pages]');
  for (const p of ['/index.html', '/dashboard.html', '/transactions.html', '/users.html', '/css/style.css']) {
    const r = await req('GET', p);
    check(p, r.status === 200, r.status);
  }

  // ── Auth ──────────────────────────────────────────────────────────
  console.log('\n[Auth]');
  const bad = await req('POST', '/api/auth/login', { email: 'wrong@x.com', password: 'bad' });
  check('bad credentials => 401', bad.status === 401, bad.status);

  const login = await req('POST', '/api/auth/login', { email: 'admin@finance.com', password: 'admin123' });
  check('admin login => 200', login.status === 200 && !!login.body.token, login.status);
  const adminToken = login.body.token;

  const noToken = await req('GET', '/api/auth/me');
  check('GET /me without token => 401', noToken.status === 401, noToken.status);

  const me = await req('GET', '/api/auth/me', null, adminToken);
  check('GET /me with token => 200', me.status === 200, me.status);

  const reg = await req('POST', '/api/auth/register', { name: 'Analyst', email: 'analyst@test.com', password: 'pass123', role: 'analyst' });
  check('register analyst => 201', reg.status === 201, reg.status);

  const dupReg = await req('POST', '/api/auth/register', { name: 'Dup', email: 'analyst@test.com', password: 'pass123' });
  check('duplicate email => 409', dupReg.status === 409, dupReg.status);

  const aLogin = await req('POST', '/api/auth/login', { email: 'analyst@test.com', password: 'pass123' });
  const analystToken = aLogin.body.token;

  await req('POST', '/api/auth/register', { name: 'Viewer', email: 'viewer@test.com', password: 'pass123', role: 'viewer' });
  const vLogin = await req('POST', '/api/auth/login', { email: 'viewer@test.com', password: 'pass123' });
  const viewerToken = vLogin.body.token;

  // ── Transactions ──────────────────────────────────────────────────
  console.log('\n[Transactions]');
  const create1 = await req('POST', '/api/transactions', { amount: 5000, type: 'income', category: 'Salary', date: '2024-01-15', notes: 'Jan salary' }, adminToken);
  check('admin creates income tx => 201', create1.status === 201, create1.status);
  const txId = create1.body.transaction?.id;

  const create2 = await req('POST', '/api/transactions', { amount: 1200, type: 'expense', category: 'Rent', date: '2024-01-20' }, adminToken);
  check('admin creates expense tx => 201', create2.status === 201, create2.status);

  await req('POST', '/api/transactions', { amount: 4800, type: 'income',  category: 'Salary', date: '2024-02-15' }, adminToken);
  await req('POST', '/api/transactions', { amount: 800,  type: 'expense', category: 'Food',   date: '2024-02-10' }, adminToken);
  await req('POST', '/api/transactions', { amount: 300,  type: 'expense', category: 'Food',   date: '2024-01-25' }, adminToken);

  const analystList = await req('GET', '/api/transactions', null, analystToken);
  check('analyst lists transactions => 200', analystList.status === 200, analystList.status);
  check('pagination fields present', analystList.body.total !== undefined, analystList.body);

  const viewerList = await req('GET', '/api/transactions', null, viewerToken);
  check('viewer cannot list transactions => 403', viewerList.status === 403, viewerList.status);

  const analystCreate = await req('POST', '/api/transactions', { amount: 100, type: 'expense', category: 'X', date: '2024-01-01' }, analystToken);
  check('analyst cannot create tx => 403', analystCreate.status === 403, analystCreate.status);

  const filter = await req('GET', '/api/transactions?type=income&date_from=2024-01-01&date_to=2024-01-31', null, adminToken);
  check('filter by type+date returns 1 row', filter.status === 200 && filter.body.transactions?.length === 1, filter.body.transactions?.length);

  const getOne = await req('GET', '/api/transactions/' + txId, null, analystToken);
  check('GET /transactions/:id => 200', getOne.status === 200, getOne.status);

  const update = await req('PUT', '/api/transactions/' + txId, { amount: 5500, notes: 'updated' }, adminToken);
  check('admin updates tx amount => 5500', update.status === 200 && update.body.transaction?.amount === 5500, update.body.transaction?.amount);

  const badAmount = await req('POST', '/api/transactions', { amount: -100, type: 'income', category: 'X', date: '2024-01-01' }, adminToken);
  check('negative amount => 400', badAmount.status === 400, badAmount.status);

  const badDate = await req('POST', '/api/transactions', { amount: 100, type: 'income', category: 'X', date: 'not-a-date' }, adminToken);
  check('bad date format => 400', badDate.status === 400, badDate.status);

  const delTx = await req('DELETE', '/api/transactions/' + txId, null, adminToken);
  check('admin soft-deletes tx => 200', delTx.status === 200, delTx.status);

  const gone = await req('GET', '/api/transactions/' + txId, null, analystToken);
  check('soft-deleted tx not visible => 404', gone.status === 404, gone.status);

  // ── Dashboard ─────────────────────────────────────────────────────
  console.log('\n[Dashboard]');
  const summary = await req('GET', '/api/dashboard/summary', null, adminToken);
  check('GET /summary => 200', summary.status === 200, summary.status);
  check('summary has net_balance', summary.body.net_balance !== undefined, summary.body);

  const recent = await req('GET', '/api/dashboard/recent?limit=3', null, viewerToken);
  check('viewer GET /recent => 200', recent.status === 200, recent.status);
  check('recent returns at most 3', recent.body.transactions?.length <= 3, recent.body.transactions?.length);

  const byCat = await req('GET', '/api/dashboard/by-category', null, analystToken);
  check('analyst GET /by-category => 200', byCat.status === 200, byCat.status);

  const viewerCat = await req('GET', '/api/dashboard/by-category', null, viewerToken);
  check('viewer GET /by-category => 403', viewerCat.status === 403, viewerCat.status);

  const trends = await req('GET', '/api/dashboard/trends?period=monthly&year=2024', null, analystToken);
  check('GET /trends monthly => 200', trends.status === 200, trends.status);
  check('trends has entries', trends.body.trends?.length > 0, trends.body.trends?.length);

  const weekly = await req('GET', '/api/dashboard/trends?period=weekly', null, adminToken);
  check('GET /trends weekly => 200', weekly.status === 200, weekly.status);

  // ── Users ─────────────────────────────────────────────────────────
  console.log('\n[Users]');
  const userList = await req('GET', '/api/users', null, adminToken);
  check('admin lists users => 200', userList.status === 200, userList.status);

  const analystUsers = await req('GET', '/api/users', null, analystToken);
  check('analyst cannot list users => 403', analystUsers.status === 403, analystUsers.status);

  const createUser = await req('POST', '/api/users', { name: 'New User', email: 'new@test.com', password: 'pass123', role: 'viewer' }, adminToken);
  check('admin creates user => 201', createUser.status === 201, createUser.status);
  const newUserId = createUser.body.user?.id;

  const updateUser = await req('PUT', '/api/users/' + newUserId, { name: 'Updated', role: 'analyst' }, adminToken);
  check('admin updates user => 200', updateUser.status === 200, updateUser.status);
  check('role updated to analyst', updateUser.body.user?.role === 'analyst', updateUser.body.user?.role);

  const deactivate = await req('PATCH', '/api/users/' + newUserId + '/status', { status: 'inactive' }, adminToken);
  check('admin deactivates user => 200', deactivate.status === 200, deactivate.status);

  const inactiveLogin = await req('POST', '/api/auth/login', { email: 'new@test.com', password: 'pass123' });
  check('inactive user blocked at login => 403', inactiveLogin.status === 403, inactiveLogin.status);

  const deleteUser = await req('DELETE', '/api/users/' + newUserId, null, adminToken);
  check('admin deletes user => 200', deleteUser.status === 200, deleteUser.status);

  const notFound = await req('GET', '/api/users/99999', null, adminToken);
  check('nonexistent user => 404', notFound.status === 404, notFound.status);

  const selfDelete = await req('DELETE', '/api/users/' + login.body.user.id, null, adminToken);
  check('admin cannot delete own account => 400', selfDelete.status === 400, selfDelete.status);

  // ── Misc ──────────────────────────────────────────────────────────
  console.log('\n[Misc]');
  const health = await req('GET', '/health');
  check('GET /health => 200', health.status === 200, health.status);

  const route404 = await req('GET', '/api/doesnotexist', null, adminToken);
  check('unknown route => 404', route404.status === 404, route404.status);

  // ── Results ───────────────────────────────────────────────────────
  console.log('\n─────────────────────────────────────');
  console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} checks`);
  server.close();
  process.exit(fail > 0 ? 1 : 0);
});
