if (!API.token) window.location.href = '/index.html';
if (API.user?.role !== 'admin') window.location.href = '/dashboard.html';

buildSidebar('users');

/* ── State ───────────────────────────────────────────────────────── */
let currentPage  = 1;
const PAGE_LIMIT = 15;
let totalPages   = 1;
let totalCount   = 0;

// Store user data in a Map keyed by id — avoids embedding objects in HTML
const userCache = new Map();

function getFilters() {
  return {
    role:   document.getElementById('f-role').value,
    status: document.getElementById('f-status').value,
  };
}

function buildQuery(page) {
  const f = getFilters();
  const params = new URLSearchParams({ page, limit: PAGE_LIMIT });
  if (f.role)   params.set('role',   f.role);
  if (f.status) params.set('status', f.status);
  return '/users?' + params.toString();
}

/* ── Load table ──────────────────────────────────────────────────── */
async function loadUsers(page) {
  currentPage = page;
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="6"><span class="spinner"></span> Loading&hellip;</td></tr>';

  const data = await API.get(buildQuery(page));
  if (!data) return;

  const rows = data.users || [];
  totalPages = data.pages || 1;
  totalCount = data.total || rows.length;

  userCache.clear();
  rows.forEach(u => userCache.set(u.id, u));

  renderUsersTable(rows);
  renderUsersPagination();
}

function renderUsersTable(rows) {
  const tbody         = document.getElementById('users-tbody');
  const currentUserId = API.user?.id;

  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No users found.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();

  rows.forEach(u => {
    const isSelf = u.id === currentUserId;
    const tr = document.createElement('tr');

    // Name cell
    const nameTd = document.createElement('td');
    const nameWrap = document.createElement('div');
    nameWrap.style.cssText = 'display:flex;align-items:center;gap:10px;';
    const avatar = document.createElement('div');
    avatar.style.cssText = 'width:32px;height:32px;border-radius:50%;background:#2563eb;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:600;flex-shrink:0;';
    avatar.textContent = initials(u.name);
    const nameSpan = document.createElement('span');
    nameSpan.className = 'fw-600';
    nameSpan.textContent = u.name;
    nameWrap.append(avatar, nameSpan);
    if (isSelf) {
      const selfBadge = document.createElement('span');
      selfBadge.className = 'badge badge-gray';
      selfBadge.style.fontSize = '10px';
      selfBadge.textContent = 'You';
      nameWrap.appendChild(selfBadge);
    }
    nameTd.appendChild(nameWrap);

    // Email
    const emailTd = document.createElement('td');
    emailTd.className = 'text-muted';
    emailTd.textContent = u.email;

    // Role & Status (badge helpers return safe enum-based HTML)
    const roleTd = document.createElement('td');
    roleTd.innerHTML = roleBadge(u.role);
    const statusTd = document.createElement('td');
    statusTd.innerHTML = statusBadge(u.status || 'active');

    // Created At
    const dateTd = document.createElement('td');
    dateTd.className = 'text-muted';
    dateTd.textContent = formatDate(u.created_at);

    // Actions
    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-center';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'actions-cell';
    actionsWrap.style.justifyContent = 'center';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn-icon';
    editBtn.title = 'Edit';
    editBtn.innerHTML = '&#9998;';
    editBtn.addEventListener('click', () => openEditUser(u.id));

    const toggleLabel = u.status === 'active' ? 'Deactivate' : 'Activate';
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'btn-icon';
    toggleBtn.title = toggleLabel;
    toggleBtn.style.cssText = 'font-size:11px;padding:5px 7px;';
    toggleBtn.textContent = toggleLabel;
    toggleBtn.addEventListener('click', () => openToggleStatus(u.id, u.status || 'active', u.name));

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-icon danger';
    delBtn.title = isSelf ? 'Cannot delete yourself' : 'Delete';
    delBtn.innerHTML = '&#10005;';
    delBtn.disabled = isSelf;
    if (!isSelf) delBtn.addEventListener('click', () => openDeleteUser(u.id));

    actionsWrap.append(editBtn, toggleBtn, delBtn);
    actionsTd.appendChild(actionsWrap);

    tr.append(nameTd, emailTd, roleTd, statusTd, dateTd, actionsTd);
    fragment.appendChild(tr);
  });

  tbody.replaceChildren(fragment);
}

function renderUsersPagination() {
  const info     = document.getElementById('users-page-info');
  const controls = document.getElementById('users-page-controls');

  const start = (currentPage - 1) * PAGE_LIMIT + 1;
  const end   = Math.min(currentPage * PAGE_LIMIT, totalCount);
  info.textContent = totalCount ? `Showing ${start}–${end} of ${totalCount}` : 'No results';

  const frag = document.createDocumentFragment();

  const prevBtn = document.createElement('button');
  prevBtn.className = 'page-btn';
  prevBtn.innerHTML = '&lsaquo;';
  prevBtn.disabled = currentPage <= 1;
  prevBtn.addEventListener('click', () => loadUsers(currentPage - 1));
  frag.appendChild(prevBtn);

  paginate(currentPage, totalPages).forEach(p => {
    if (p === '…') {
      const span = document.createElement('span');
      span.style.cssText = 'padding:0 4px;color:#94a3b8;';
      span.textContent = '…';
      frag.appendChild(span);
    } else {
      const btn = document.createElement('button');
      btn.className = `page-btn ${p === currentPage ? 'active' : ''}`;
      btn.textContent = p;
      btn.addEventListener('click', () => loadUsers(p));
      frag.appendChild(btn);
    }
  });

  const nextBtn = document.createElement('button');
  nextBtn.className = 'page-btn';
  nextBtn.innerHTML = '&rsaquo;';
  nextBtn.disabled = currentPage >= totalPages;
  nextBtn.addEventListener('click', () => loadUsers(currentPage + 1));
  frag.appendChild(nextBtn);

  controls.replaceChildren(frag);
}

function paginate(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (cur <= 4)   return [1, 2, 3, 4, 5, '…', total];
  if (cur >= total - 3) return [1, '…', total-4, total-3, total-2, total-1, total];
  return [1, '…', cur - 1, cur, cur + 1, '…', total];
}

/* ── Add / Edit modal ────────────────────────────────────────────── */
document.getElementById('btn-add-user').addEventListener('click', () => {
  document.getElementById('modal-user-title').textContent = 'Add User';
  document.getElementById('form-user').reset();
  document.getElementById('user-id').value = '';
  document.getElementById('password-group').style.display = 'block';
  document.getElementById('user-password').required = true;
  document.getElementById('user-password').placeholder = 'Password';
  clearAlert('modal-user-alert');
  openModal('modal-user');
});

function openEditUser(userId) {
  const u = userCache.get(userId);
  if (!u) return;
  document.getElementById('modal-user-title').textContent = 'Edit User';
  document.getElementById('user-id').value    = u.id;
  document.getElementById('user-name').value  = u.name  || '';
  document.getElementById('user-email').value = u.email || '';
  document.getElementById('user-role').value  = u.role  || 'viewer';
  document.getElementById('password-group').style.display = 'block';
  document.getElementById('user-password').required = false;
  document.getElementById('user-password').value = '';
  document.getElementById('user-password').placeholder = 'Leave blank to keep current';
  clearAlert('modal-user-alert');
  openModal('modal-user');
}

document.getElementById('btn-save-user').addEventListener('click', async () => {
  clearAlert('modal-user-alert');

  const id       = document.getElementById('user-id').value;
  const name     = document.getElementById('user-name').value.trim();
  const email    = document.getElementById('user-email').value.trim();
  const role     = document.getElementById('user-role').value;
  const password = document.getElementById('user-password').value;

  if (!name)  { showAlert('modal-user-alert', 'Name is required.');  return; }
  if (!email) { showAlert('modal-user-alert', 'Email is required.'); return; }
  if (!id && !password) { showAlert('modal-user-alert', 'Password is required for new users.'); return; }
  if (password && password.length < 6) { showAlert('modal-user-alert', 'Password must be at least 6 characters.'); return; }

  const btn = document.getElementById('btn-save-user');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-sm"></span> Saving\u2026';

  try {
    const payload = { name, email, role };
    if (password) payload.password = password;

    const res = id
      ? await API.put(`/users/${id}`, payload)
      : await API.post('/users', payload);

    if (res?.message && !res?.user) throw new Error(res.message);

    closeModal('modal-user');
    loadUsers(id ? currentPage : 1);
  } catch (err) {
    showAlert('modal-user-alert', err.message || 'Failed to save user.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Save';
  }
});

/* ── Toggle status modal ─────────────────────────────────────────── */
function openToggleStatus(id, currentStatus, name) {
  const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
  document.getElementById('status-user-id').value   = id;
  document.getElementById('status-new-value').value = newStatus;
  document.getElementById('modal-status-title').textContent =
    newStatus === 'active' ? 'Activate User' : 'Deactivate User';
  // Use textContent to safely display the user's name
  document.getElementById('modal-status-msg').textContent =
    `Are you sure you want to ${newStatus === 'active' ? 'activate' : 'deactivate'} "${name}"?`;
  openModal('modal-status');
}

document.getElementById('btn-confirm-status').addEventListener('click', async () => {
  const id     = document.getElementById('status-user-id').value;
  const status = document.getElementById('status-new-value').value;
  const btn    = document.getElementById('btn-confirm-status');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-sm"></span>';

  try {
    await API.patch(`/users/${id}/status`, { status });
    closeModal('modal-status');
    loadUsers(currentPage);
  } catch (err) {
    showAlert('users-alert', 'Failed to update user status.');
    closeModal('modal-status');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Confirm';
  }
});

/* ── Delete modal ────────────────────────────────────────────────── */
function openDeleteUser(id) {
  document.getElementById('del-user-id').value = id;
  openModal('modal-del-user');
}

document.getElementById('btn-confirm-del-user').addEventListener('click', async () => {
  const id  = document.getElementById('del-user-id').value;
  const btn = document.getElementById('btn-confirm-del-user');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-sm"></span>';

  try {
    await API.del(`/users/${id}`);
    closeModal('modal-del-user');
    loadUsers(currentPage);
  } catch (err) {
    showAlert('users-alert', 'Failed to delete user.');
    closeModal('modal-del-user');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Delete';
  }
});

/* ── Filters ─────────────────────────────────────────────────────── */
document.getElementById('btn-apply-users').addEventListener('click', () => loadUsers(1));

document.getElementById('btn-reset-users').addEventListener('click', () => {
  document.getElementById('f-role').value   = '';
  document.getElementById('f-status').value = '';
  loadUsers(1);
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});

loadUsers(1);
