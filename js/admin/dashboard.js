/**
 * FleetDrive — Admin Dashboard (js/admin/dashboard.js)
 */

import { getAll, getById, update, logActivity, checkVehicleAvailability } from '../db.js';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  categoryLabel,
  showToast,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'dashboard', title: 'Dashboard' });
if (!session) throw new Error('Redirecting to admin login');

let revenueChart = null;
let categoryChart = null;
let utilisationChart = null;
let rejectingBookingId = null;

function isSameDay(isoStr, targetDate = new Date()) {
  if (!isoStr) return false;
  const d = new Date(isoStr);
  return (
    d.getFullYear() === targetDate.getFullYear() &&
    d.getMonth() === targetDate.getMonth() &&
    d.getDate() === targetDate.getDate()
  );
}

function renderKpis(vehicles, bookings, payments) {
  const activeVehicles = vehicles.filter((v) => v.status !== 'inactive');
  const nowIso = new Date().toISOString();
  const todayEndIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const availableNow = activeVehicles.filter((v) => checkVehicleAvailability(v.id, nowIso, todayEndIso).available).length;
  const onTrip = activeVehicles.filter((v) => v.status === 'on-trip').length;
  const inMaint = activeVehicles.filter((v) => v.status === 'maintenance').length;
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;

  const pickupsToday = bookings.filter(
    (b) => ['pending', 'confirmed'].includes(b.status) && isSameDay(b.pickupDateTime)
  ).length;
  const returnsToday = bookings.filter(
    (b) => b.status === 'on-trip' && isSameDay(b.returnDateTime)
  ).length;

  const now = new Date();
  const monthRev = payments
    .filter((p) => {
      if (p.status !== 'paid') return false;
      const d = new Date(p.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  document.getElementById('kpiTotalVehicles').textContent = activeVehicles.length;
  document.getElementById('kpiAvailableNow').textContent = availableNow;
  document.getElementById('kpiOnTrip').textContent = onTrip;
  document.getElementById('kpiMaintenance').textContent = inMaint;
  document.getElementById('kpiPending').textContent = pendingCount;
  document.getElementById('kpiPickupsToday').textContent = pickupsToday;
  document.getElementById('kpiReturnsToday').textContent = returnsToday;
  document.getElementById('kpiMonthRevenue').textContent = formatCurrency(monthRev);
}

function renderCharts(vehicles, bookings, payments) {
  if (typeof window.Chart === 'undefined') return;

  // 1. Revenue Last 6 Months
  const months = [];
  const revValues = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }));
    const total = payments
      .filter((p) => {
        if (p.status !== 'paid') return false;
        const pd = new Date(p.date);
        return pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear();
      })
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    revValues.push(total);
  }

  revenueChart?.destroy();
  revenueChart = new window.Chart(document.getElementById('revenueChart'), {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Revenue (₹)',
          data: revValues,
          borderColor: '#F97316',
          backgroundColor: 'rgba(249, 115, 22, 0.14)',
          fill: true,
          tension: 0.3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
    },
  });

  // 2. Bookings by Category
  const cats = ['suv', 'sedan', 'hatchback', 'two-wheeler'];
  const vehMap = Object.fromEntries(vehicles.map((v) => [v.id, v]));
  const catCounts = cats.map(
    (c) => bookings.filter((b) => vehMap[b.vehicleId]?.category === c && b.status !== 'cancelled').length
  );

  categoryChart?.destroy();
  categoryChart = new window.Chart(document.getElementById('categoryChart'), {
    type: 'doughnut',
    data: {
      labels: cats.map(categoryLabel),
      datasets: [
        {
          data: catCounts,
          backgroundColor: ['#0B1220', '#2563EB', '#F97316', '#16A34A'],
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
    },
  });

  // 3. Fleet Utilisation % by Category (vehicles currently on-trip or booked / total in category)
  const utilValues = cats.map((c) => {
    const inCat = vehicles.filter((v) => v.category === c && v.status !== 'inactive');
    if (!inCat.length) return 0;
    const busy = inCat.filter((v) => v.status === 'on-trip' || v.status === 'booked').length;
    return Math.round((busy / inCat.length) * 100);
  });

  utilisationChart?.destroy();
  utilisationChart = new window.Chart(document.getElementById('utilisationChart'), {
    type: 'bar',
    data: {
      labels: cats.map(categoryLabel),
      datasets: [
        {
          label: 'Utilisation %',
          data: utilValues,
          backgroundColor: '#2563EB',
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, max: 100 } },
      plugins: { legend: { display: false } },
    },
  });
}

function renderAttentionLists(vehicles, bookings, users) {
  // 1. Pending Booking Requests (newest first so newly created customer bookings appear on top)
  const pending = bookings
    .filter((b) => b.status === 'pending')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const pendingEl = document.getElementById('pendingBookingsList');

  if (!pending.length) {
    pendingEl.innerHTML = `<div class="text-sm text-muted">No pending booking requests.</div>`;
  } else {
    pendingEl.innerHTML = pending
      .map((b) => {
        const veh = getById('vehicles', b.vehicleId);
        const cust = getById('users', b.userId);
        return `
          <div class="attention-item">
            <div>
              <strong>${escapeHtml(b.id)}</strong> &bull; ${escapeHtml(cust?.name || b.userId)}<br>
              <span class="text-xs text-muted">${escapeHtml(veh?.name || b.vehicleId)} &bull; ${formatDate(b.pickupDateTime)} (${formatCurrency(b.total)})</span>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-primary btn-sm" data-approve="${escapeHtml(b.id)}">Approve</button>
              <button type="button" class="btn btn-danger btn-sm" data-reject="${escapeHtml(b.id)}">Reject</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // 2. Overdue Returns
  const overdue = bookings.filter(
    (b) => b.status === 'on-trip' && new Date(b.returnDateTime).getTime() < Date.now()
  );
  const overdueEl = document.getElementById('overdueReturnsList');
  overdueEl.innerHTML = overdue.length
    ? overdue
        .map((b) => {
          const veh = getById('vehicles', b.vehicleId);
          const cust = getById('users', b.userId);
          return `
            <div class="attention-item">
              <div>
                <strong>${escapeHtml(b.id)}</strong> &bull; ${escapeHtml(veh?.name || b.vehicleId)}<br>
                <span class="text-xs text-muted">${escapeHtml(cust?.name || '')} &bull; Due ${formatDateTime(b.returnDateTime)}</span>
              </div>
              <a href="rentals.html" class="btn btn-secondary btn-sm">Check-in</a>
            </div>
          `;
        })
        .join('')
    : `<div class="text-sm text-muted">No overdue returns.</div>`;

  // 3. Service / Insurance / PUC due in next 15 days
  const cutoff = Date.now() + 15 * 24 * 60 * 60 * 1000;
  const dueAlerts = [];
  vehicles.forEach((v) => {
    if (v.insuranceExpiry && new Date(v.insuranceExpiry).getTime() <= cutoff) {
      dueAlerts.push({ id: v.id, name: v.name, kind: 'Insurance', date: v.insuranceExpiry });
    }
    if (v.pucExpiry && new Date(v.pucExpiry).getTime() <= cutoff) {
      dueAlerts.push({ id: v.id, name: v.name, kind: 'PUC', date: v.pucExpiry });
    }
    if (v.nextServiceDueDate && new Date(v.nextServiceDueDate).getTime() <= cutoff) {
      dueAlerts.push({ id: v.id, name: v.name, kind: 'Service', date: v.nextServiceDueDate });
    }
  });
  const dueEl = document.getElementById('dueComplianceList');
  dueEl.innerHTML = dueAlerts.length
    ? dueAlerts
        .slice(0, 6)
        .map(
          (a) => `
          <div class="attention-item">
            <div>
              <strong>${escapeHtml(a.name)}</strong><br>
              <span class="text-xs text-muted">${escapeHtml(a.kind)} due ${formatDate(a.date)}</span>
            </div>
            <span class="badge badge-pending">${escapeHtml(a.kind)}</span>
          </div>
        `
        )
        .join('')
    : `<div class="text-sm text-muted">All vehicles compliant for the next 15 days.</div>`;

  // 4. Unverified Customer KYC
  const kycPending = users.filter((u) => u.role === 'user' && u.kycStatus === 'pending');
  const kycEl = document.getElementById('pendingKycList');
  kycEl.innerHTML = kycPending.length
    ? kycPending
        .map(
          (u) => `
          <div class="attention-item">
            <div>
              <strong>${escapeHtml(u.name)}</strong><br>
              <span class="text-xs text-muted">DL: <code>${escapeHtml(u.dlNumber || 'Not submitted')}</code></span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-verify-kyc="${escapeHtml(u.id)}">Verify KYC</button>
          </div>
        `
        )
        .join('')
    : `<div class="text-sm text-muted">All customer KYC profiles verified.</div>`;

  // Wire Approve / Reject / Verify KYC actions
  pendingEl.querySelectorAll('[data-approve]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-approve');
      const bk = getById('bookings', id);
      if (!bk) return;
      update('bookings', id, {
        status: 'confirmed',
        adminNote: bk.adminNote || 'Approved by FleetDrive Admin.',
      });
      const veh = getById('vehicles', bk.vehicleId);
      if (veh && veh.status === 'available') {
        update('vehicles', veh.id, { status: 'booked' });
      }
      logActivity(`Booking ${id} approved by ${session.name}`, session.name, 'booking');
      showToast(`Booking ${id} approved!`, 'success');
      renderAll();
    })
  );

  pendingEl.querySelectorAll('[data-reject]').forEach((btn) =>
    btn.addEventListener('click', () => {
      rejectingBookingId = btn.getAttribute('data-reject');
      document.getElementById('rejectReasonInput').value = '';
      document.getElementById('rejectModal').hidden = false;
    })
  );

  kycEl.querySelectorAll('[data-verify-kyc]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const uid = btn.getAttribute('data-verify-kyc');
      const u = getById('users', uid);
      update('users', uid, { kycStatus: 'verified' });
      logActivity(`KYC verified for ${u?.name || uid}`, session.name, 'user');
      showToast(`KYC verified for ${u?.name || uid}.`, 'success');
      renderAll();
    })
  );
}

function renderActivityFeed() {
  const feed = getAll('activity').slice(0, 10);
  const el = document.getElementById('activityFeedList');
  el.innerHTML = feed.length
    ? feed
        .map(
          (a) => `
          <div class="attention-item">
            <span>${escapeHtml(a.message)}</span>
            <span class="text-xs text-muted" style="white-space:nowrap;">${formatDateTime(a.timestamp)}</span>
          </div>
        `
        )
        .join('')
    : `<div class="text-sm text-muted">No activity recorded yet.</div>`;
}

function renderAll() {
  const vehicles = getAll('vehicles');
  const bookings = getAll('bookings');
  const users = getAll('users');
  const payments = getAll('payments');

  renderKpis(vehicles, bookings, payments);
  renderCharts(vehicles, bookings, payments);
  renderAttentionLists(vehicles, bookings, users);
  renderActivityFeed();
  refreshIcons();
}

// Reject Modal handlers
const closeReject = () => {
  document.getElementById('rejectModal').hidden = true;
  rejectingBookingId = null;
};
document.getElementById('closeRejectModalBtn').addEventListener('click', closeReject);
document.getElementById('cancelRejectBtn').addEventListener('click', closeReject);
document.getElementById('rejectForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!rejectingBookingId) return;
  const reason = document.getElementById('rejectReasonInput').value.trim();
  update('bookings', rejectingBookingId, {
    status: 'rejected',
    adminNote: reason || 'Rejected by admin.',
  });
  logActivity(`Booking ${rejectingBookingId} rejected: ${reason}`, session.name, 'booking');
  showToast(`Booking ${rejectingBookingId} rejected.`, 'warning');
  closeReject();
  renderAll();
});

window.addEventListener('storage', renderAll);
renderAll();

