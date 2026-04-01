const API = {
  base: '/api',
  get token() { return localStorage.getItem('token'); },
  get user() { return JSON.parse(localStorage.getItem('user') || 'null'); },

  async request(method, path, body) {
    const res = await fetch(this.base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) {
      localStorage.clear();
      window.location.href = '/index.html';
      return null;
    }
    return res.json();
  },

  get:   (path)       => API.request('GET',    path),
  post:  (path, body) => API.request('POST',   path, body),
  put:   (path, body) => API.request('PUT',    path, body),
  patch: (path, body) => API.request('PATCH',  path, body),
  del:   (path)       => API.request('DELETE', path),
};

// Helper functions
function formatCurrency(val) {

  const n = parseFloat(val) || 0;
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function formatDate(str) {
  if (!str) return '—';
  const d = new Date(str);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function roleBadge(role) {
  const map = { viewer: 'viewer', analyst: 'analyst', admin: 'admin' };
  const cls = map[role] || 'gray';
  return `<span class="badge badge-${cls}">${role}</span>`;
}

function statusBadge(status) {
  const cls = status === 'active' ? 'active' : 'inactive';
  return `<span class="badge badge-${cls}">${status}</span>`;
}

function typeBadge(type) {
  const cls = type === 'income' ? 'income' : 'expense';
  return `<span class="badge badge-${cls}">${type}</span>`;
}

function initials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

/** Build sidebar HTML and inject into .sidebar placeholder, then activate current page link */
function buildSidebar(activePage) {
  const user = API.user;
  if (!user) { window.location.href = '/index.html'; return; }

  const role = user.role;
  const canAnalyst = role === 'analyst' || role === 'admin';
  const canAdmin   = role === 'admin';

  const nav = `
    <nav class="sidebar-nav">
      <span class="nav-section-label">Main Menu</span>
      <a href="/dashboard.html"     class="nav-item ${activePage === 'dashboard'     ? 'active' : ''}">
        <span class="nav-icon">📊</span> Dashboard
      </a>
      ${canAnalyst ? `
      <a href="/transactions.html" class="nav-item ${activePage === 'transactions'  ? 'active' : ''}">
        <span class="nav-icon">💸</span> Transactions
      </a>` : ''}
      ${canAdmin ? `
      <a href="/users.html"        class="nav-item ${activePage === 'users'         ? 'active' : ''}">
        <span class="nav-icon">👥</span> User Management
      </a>` : ''}
    </nav>`;


  const footer = `
    <div class="sidebar-footer">
      <div class="sidebar-user">
        <div class="user-avatar">${initials(user.name)}</div>
        <div class="user-info">
          <div class="user-name">${user.name}</div>
          <div class="user-role">${user.role}</div>
        </div>
      </div>
      <button class="btn-logout" onclick="logout()">
        <span>🚪</span> Logout
      </button>
    </div>`;


  const sidebar = document.querySelector('.sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-logo">
        <div class="logo-icon">💠</div>
        <div>
          <div class="logo-text">Finance Tracker</div>
          <div class="logo-sub">Enterprise Edition</div>
        </div>
      </div>

      ${nav}
      ${footer}`;
  }
}


function logout() {
  localStorage.clear();
  window.location.href = '/index.html';
}

// Modals and Alerts
function openModal(id) {

  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function showAlert(containerId, message, type = 'error') {
  const el = document.getElementById(containerId);
  if (!el) return;
  // Use textContent to prevent XSS — never inject user-controlled strings via innerHTML
  const wrapper = document.createElement('div');
  wrapper.className = `alert alert-${type}`;
  wrapper.textContent = message;
  el.replaceChildren(wrapper);
  el.classList.remove('hidden');
}

function clearAlert(containerId) {
  const el = document.getElementById(containerId);
  if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
}
