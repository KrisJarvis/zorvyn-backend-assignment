if (!API.token) window.location.href = '/index.html';

const user = API.user;
const role = user?.role;
const canAnalyst = role === 'analyst' || role === 'admin';

// Sidebar and date
buildSidebar('dashboard');

const dateEl = document.getElementById('dash-date');
if (dateEl) {
  dateEl.textContent = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });
}


// Show/hide analyst section
if (canAnalyst) {
  document.getElementById('charts-section').classList.remove('hidden');
} else {
  document.getElementById('view-all-link').classList.add('hidden');
}

let trendsChart   = null;
let categoryChart = null;

// Summary stats
async function loadSummary() {

  const data = await API.get('/dashboard/summary');
  if (!data) return;

  document.getElementById('stat-income').textContent  = formatCurrency(data.total_income  || 0);
  document.getElementById('stat-expense').textContent = formatCurrency(data.total_expenses || 0);
  document.getElementById('stat-count').textContent   = (data.transaction_count || 0).toLocaleString();

  const net = parseFloat(data.net_balance || 0);
  const balEl = document.getElementById('stat-balance');
  balEl.textContent = formatCurrency(net);
  balEl.className = 'stat-card-value ' + (net >= 0 ? 'income' : 'expense');
}

// Recent transactions
async function loadRecent() {

  const data = await API.get('/dashboard/recent?limit=10');
  const tbody = document.getElementById('recent-tbody');

  const rows = Array.isArray(data) ? data : (data?.transactions || data?.data || []);

  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="5">No transactions found.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(tx => {
    const amt = parseFloat(tx.amount || 0);
    const cls = tx.type === 'income' ? 'amount-income' : 'amount-expense';
    const sign = tx.type === 'income' ? '+' : '-';
    return `<tr>
      <td>${formatDate(tx.date)}</td>
      <td>${tx.category || '—'}</td>
      <td class="text-muted">${tx.notes || '—'}</td>
      <td>${typeBadge(tx.type)}</td>
      <td class="text-right ${cls}">${sign}${formatCurrency(Math.abs(amt))}</td>
    </tr>`;
  }).join('');
}

// Trends chart
async function loadTrends(year) {

  const data = await API.get(`/dashboard/trends?period=monthly&year=${year}`);
  const trends = Array.isArray(data) ? data : (data?.data || data?.trends || []);

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const labels   = MONTHS;
  const incomes   = new Array(12).fill(0);
  const expenses  = new Array(12).fill(0);

  trends.forEach(row => {
    // row.period is 'YYYY-MM'
    const parts = (row.period || '').split('-');
    const idx = parts.length === 2 ? parseInt(parts[1]) - 1 : -1;
    if (idx >= 0 && idx < 12) {
      incomes[idx]  = parseFloat(row.income   || 0);
      expenses[idx] = parseFloat(row.expenses || 0);
    }
  });


  const ctx = document.getElementById('trendsChart').getContext('2d');

  if (trendsChart) trendsChart.destroy();

  trendsChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomes,
          borderColor: '#16a34a',
          backgroundColor: 'rgba(22,163,74,0.08)',
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.35,
          fill: true,
        },
        {
          label: 'Expenses',
          data: expenses,
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.08)',
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.35,
          fill: true,
        },
      ],
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(1) + 'k' : v),
            font: { size: 11, family: "'IBM Plex Sans'" },
            color: '#64748b',
          },
          grid: { color: 'rgba(255,255,255,0.05)' },
          border: { display: false },
        },
        x: { 
          ticks: { font: { size: 11, family: "'IBM Plex Sans'" }, color: '#64748b' }, 
          grid: { display: false },
          border: { display: false },
        },
      },
      plugins: {
        legend: { 
          position: 'top', 
          labels: { 
            boxWidth: 10, 
            font: { size: 12, family: "'IBM Plex Sans'" },
            color: '#94a3b8',
          } 
        },
        tooltip: {
          backgroundColor: '#1e293b',
          titleFont: { family: "'IBM Plex Sans'" },
          bodyFont: { family: "'IBM Plex Sans'" },
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
          },
        },
      },
    },
  });
}


// Category breakdown
async function loadCategories(type) {

  const data = await API.get(`/dashboard/by-category?type=${type}`);
  const rows = data.breakdown || data.data || data.categories || (Array.isArray(data) ? data : []);


  document.getElementById('cat-subtitle').textContent =
    type === 'income' ? 'Income by category' : 'Expenses by category';

  const labels  = rows.map(r => r.category || r.name || 'Other');
  const amounts = rows.map(r => parseFloat(r.total || r.amount || 0));

  const COLORS = [
    '#2563eb','#16a34a','#dc2626','#d97706','#7c3aed',
    '#0891b2','#be185d','#15803d','#b45309','#6d28d9',
  ];

  const ctx = document.getElementById('categoryChart').getContext('2d');
  if (categoryChart) categoryChart.destroy();

  categoryChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: type === 'income' ? 'Income' : 'Expenses',
        data: amounts,
        backgroundColor: labels.map((_, i) => COLORS[i % COLORS.length] + 'cc'),
        borderColor:     labels.map((_, i) => COLORS[i % COLORS.length]),
        borderWidth: 1,
        borderRadius: 4,
      }],
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(1) + 'k' : v),
            font: { size: 11, family: "'IBM Plex Sans'" },
            color: '#64748b',
          },
          grid: { color: 'rgba(255,255,255,0.05)' },
          border: { display: false },
        },
        x: { 
          ticks: { font: { size: 11, family: "'IBM Plex Sans'" }, color: '#64748b' }, 
          grid: { display: false },
          border: { display: false },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1e293b',
          titleFont: { family: "'IBM Plex Sans'" },
          bodyFont: { family: "'IBM Plex Sans'" },
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: ctx => ` ${formatCurrency(ctx.parsed.y)}`,
          },
        },
      },
    },
  });
}


/* ── Year selector ───────────────────────────────────────────────── */
function populateYears() {
  const sel = document.getElementById('trend-year');
  const current = new Date().getFullYear();
  for (let y = current; y >= current - 4; y--) {
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    sel.appendChild(opt);
  }
  sel.value = current;
  sel.addEventListener('change', () => loadTrends(sel.value));
}

/* ── Init ────────────────────────────────────────────────────────── */
(async () => {
  loadSummary();
  loadRecent();

  if (canAnalyst) {
    populateYears();
    const year = new Date().getFullYear();
    await Promise.all([
      loadTrends(year),
      loadCategories('expense'),
    ]);

    document.getElementById('cat-type').addEventListener('change', (e) => {
      loadCategories(e.target.value);
    });
  }
})();
