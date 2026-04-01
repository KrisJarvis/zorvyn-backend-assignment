if (!API.token) window.location.href = '/index.html';

const user    = API.user;
const isAdmin = user?.role === 'admin';
const PAGE_LIMIT = 20;

buildSidebar('transactions');

// Show admin-only UI
if (isAdmin) {
  document.getElementById('btn-add-tx').style.display = 'inline-flex';
  document.getElementById('actions-th').style.display = 'table-cell';
}

let currentPage = 1;
let totalPages  = 1;
let totalCount  = 0;

// Store transaction data in a Map keyed by id — avoids embedding JSON in HTML
const txCache = new Map();

function getFilters() {
  return {
    type:      document.getElementById('f-type').value,
    category:  document.getElementById('f-category').value,
    date_from: document.getElementById('f-from').value,
    date_to:   document.getElementById('f-to').value,
    sort:      document.getElementById('f-sort').value,
    order:     document.getElementById('f-order').value,
  };
}

function buildQuery(page) {
  const f = getFilters();
  const params = new URLSearchParams({ page, limit: PAGE_LIMIT });
  if (f.type)      params.set('type',      f.type);
  if (f.category)  params.set('category',  f.category);
  if (f.date_from) params.set('date_from', f.date_from);
  if (f.date_to)   params.set('date_to',   f.date_to);
  if (f.sort)      params.set('sort',      f.sort);
  if (f.order)     params.set('order',     f.order);
  return '/transactions?' + params.toString();
}

async function loadTransactions(page) {
  currentPage = page;
  const tbody = document.getElementById('tx-tbody');
  tbody.innerHTML = '<tr class="loading-row"><td colspan="6"><span class="spinner"></span> Loading&hellip;</td></tr>';

  const data = await API.get(buildQuery(page));
  if (!data) return;

  const rows = data.transactions || [];
  totalPages = data.pages || 1;
  totalCount = data.total || rows.length;

  // Populate cache
  txCache.clear();
  rows.forEach(tx => txCache.set(tx.id, tx));

  renderTable(rows);
  renderPagination();
}

function renderTable(rows) {
  const tbody   = document.getElementById('tx-tbody');
  const colSpan = isAdmin ? 6 : 5;

  if (!rows.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="${colSpan}">No transactions found.</td></tr>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  rows.forEach(tx => {
    const tr  = document.createElement('tr');
    const amt = parseFloat(tx.amount || 0);
    const cls = tx.type === 'income' ? 'amount-income' : 'amount-expense';
    const sign = tx.type === 'income' ? '+' : '-';

    // Use textContent for all user data to prevent XSS
    const dateTd     = document.createElement('td'); dateTd.textContent = formatDate(tx.date);
    const typeTd     = document.createElement('td'); typeTd.innerHTML   = typeBadge(tx.type); // typeBadge is safe (enum)
    const catTd      = document.createElement('td'); catTd.textContent  = tx.category || '—';
    const notesTd    = document.createElement('td'); notesTd.className  = 'text-muted'; notesTd.textContent = tx.notes || '—';
    const amtTd      = document.createElement('td'); amtTd.className    = `text-right ${cls}`; amtTd.textContent = `${sign}${formatCurrency(Math.abs(amt))}`;

    tr.append(dateTd, typeTd, catTd, notesTd, amtTd);

    if (isAdmin) {
      const actionsTd = document.createElement('td');
      actionsTd.className = 'text-center';
      actionsTd.innerHTML = '<div class="actions-cell" style="justify-content:center;"></div>';
      const wrap = actionsTd.querySelector('.actions-cell');

      const editBtn = document.createElement('button');
      editBtn.className = 'btn-icon';
      editBtn.title = 'Edit';
      editBtn.innerHTML = '&#9998;';
      editBtn.addEventListener('click', () => openEditTx(tx.id));

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-icon danger';
      delBtn.title = 'Delete';
      delBtn.innerHTML = '&#10005;';
      delBtn.addEventListener('click', () => openDeleteTx(tx.id));

      wrap.append(editBtn, delBtn);
      tr.append(actionsTd);
    }

    fragment.appendChild(tr);
  });

  tbody.replaceChildren(fragment);
}

function renderPagination() {
  const info     = document.getElementById('page-info');
  const controls = document.getElementById('page-controls');

  const start = (currentPage - 1) * PAGE_LIMIT + 1;
  const end   = Math.min(currentPage * PAGE_LIMIT, totalCount);
  info.textContent = totalCount ? `Showing ${start}–${end} of ${totalCount}` : 'No results';

  const frag = document.createDocumentFragment();

  const prevBtn = document.createElement('button');
  prevBtn.className = 'page-btn';
  prevBtn.innerHTML = '&lsaquo;';
  prevBtn.disabled  = currentPage <= 1;
  prevBtn.addEventListener('click', () => loadTransactions(currentPage - 1));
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
      btn.addEventListener('click', () => loadTransactions(p));
      frag.appendChild(btn);
    }
  });

  const nextBtn = document.createElement('button');
  nextBtn.className = 'page-btn';
  nextBtn.innerHTML = '&rsaquo;';
  nextBtn.disabled  = currentPage >= totalPages;
  nextBtn.addEventListener('click', () => loadTransactions(currentPage + 1));
  frag.appendChild(nextBtn);

  controls.replaceChildren(frag);
}

function paginate(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (cur <= 4)   return [1, 2, 3, 4, 5, '…', total];
  if (cur >= total - 3) return [1, '…', total-4, total-3, total-2, total-1, total];
  return [1, '…', cur - 1, cur, cur + 1, '…', total];
}

// ── Add / Edit Modals ────────────────────────────────────────────────────────

function openAddTx() {
  document.getElementById('modal-tx-title').textContent = 'Add Transaction';
  document.getElementById('form-tx').reset();
  document.getElementById('tx-id').value = '';
  document.getElementById('tx-date').value = new Date().toISOString().slice(0, 10);
  clearAlert('modal-tx-alert');
  openModal('modal-tx');
}

function openEditTx(txId) {
  const tx = txCache.get(txId);
  if (!tx) return;
  document.getElementById('modal-tx-title').textContent = 'Edit Transaction';
  document.getElementById('tx-id').value       = tx.id;
  document.getElementById('tx-type').value     = tx.type     || 'expense';
  document.getElementById('tx-amount').value   = parseFloat(tx.amount || 0).toFixed(2);
  document.getElementById('tx-category').value = tx.category || '';
  document.getElementById('tx-date').value     = (tx.date || '').slice(0, 10);
  document.getElementById('tx-notes').value    = tx.notes    || '';
  clearAlert('modal-tx-alert');
  openModal('modal-tx');
}

document.getElementById('btn-add-tx').addEventListener('click', openAddTx);

document.getElementById('btn-save-tx').addEventListener('click', async () => {
  clearAlert('modal-tx-alert');

  const id       = document.getElementById('tx-id').value;
  const amount   = parseFloat(document.getElementById('tx-amount').value);
  const type     = document.getElementById('tx-type').value;
  const category = document.getElementById('tx-category').value.trim();
  const date     = document.getElementById('tx-date').value;
  const notes    = document.getElementById('tx-notes').value.trim();

  if (!amount || amount <= 0) { showAlert('modal-tx-alert', 'Please enter a valid amount.'); return; }
  if (!category)              { showAlert('modal-tx-alert', 'Please select a category.');    return; }
  if (!date)                  { showAlert('modal-tx-alert', 'Please select a date.');        return; }

  const btn = document.getElementById('btn-save-tx');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-sm"></span> Saving\u2026';

  try {
    const payload = { amount, type, category, date, notes };
    const res = id
      ? await API.put(`/transactions/${id}`, payload)
      : await API.post('/transactions', payload);

    if (res?.message && !res?.transaction) {
      throw new Error(res.message);
    }

    closeModal('modal-tx');
    loadTransactions(id ? currentPage : 1);
  } catch (err) {
    showAlert('modal-tx-alert', err.message || 'Failed to save transaction.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Save';
  }
});

// ── Delete Modal ─────────────────────────────────────────────────────────────

function openDeleteTx(txId) {
  document.getElementById('del-tx-id').value = txId;
  openModal('modal-del-tx');
}

document.getElementById('btn-confirm-del-tx').addEventListener('click', async () => {
  const id  = document.getElementById('del-tx-id').value;
  const btn = document.getElementById('btn-confirm-del-tx');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-sm"></span>';

  try {
    await API.del(`/transactions/${id}`);
    closeModal('modal-del-tx');
    loadTransactions(currentPage);
  } catch (err) {
    closeModal('modal-del-tx');
    showAlert('tx-alert', 'Failed to delete transaction.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Delete';
  }
});

// ── Filters ──────────────────────────────────────────────────────────────────

document.getElementById('btn-apply').addEventListener('click', () => loadTransactions(1));

document.getElementById('btn-reset').addEventListener('click', () => {
  document.getElementById('f-type').value     = '';
  document.getElementById('f-category').value = '';
  document.getElementById('f-from').value     = '';
  document.getElementById('f-to').value       = '';
  document.getElementById('f-sort').value     = 'date';
  document.getElementById('f-order').value    = 'desc';
  loadTransactions(1);
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});

loadTransactions(1);
