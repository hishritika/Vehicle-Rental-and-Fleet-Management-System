/**
 * FleetDrive — Admin Bookings Management (js/admin/bookings.js)
 */

import {
  getAll,
  getById,
  insert,
  update,
  nextId,
  logActivity,
  checkVehicleAvailability,
  calculateRentalDays,
  computeBookingPricing,
} from '../db.js';
import {
  formatCurrency,
  formatDateTime,
  statusBadge,
  showConfirm,
  showToast,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'bookings', title: 'Bookings' });
if (!session) throw new Error('Redirecting');

let activeTab = 'all';
let showCalendar = false;
let rejectingId = null;

const searchEl = document.getElementById('bkSearch');
const urlQ = new URLSearchParams(window.location.search).get('q');
if (urlQ) searchEl.value = urlQ;

function renderTabs(bookings) {
  const counts = {
    all: bookings.length,
    pending: bookings.filter((b) => b.status === 'pending').length,
    confirmed: bookings.filter((b) => b.status === 'confirmed').length,
    'on-trip': bookings.filter((b) => b.status === 'on-trip').length,
    completed: bookings.filter((b) => b.status === 'completed').length,
    cancelled: bookings.filter((b) => ['cancelled', 'rejected'].includes(b.status)).length,
  };

  const labels = [
    ['all', 'All'],
    ['pending', 'Pending'],
    ['confirmed', 'Confirmed'],
    ['on-trip', 'On Trip'],
    ['completed', 'Completed'],
    ['cancelled', 'Cancelled/Rejected'],
  ];

  const mount = document.getElementById('bkTabs');
  mount.innerHTML = labels
    .map(
      ([k, lbl]) => `
      <button type="button" class="btn btn-sm ${activeTab === k ? 'btn-primary' : 'btn-secondary'}" data-tab="${k}">
        ${lbl} (${counts[k]})
      </button>
    `
    )
    .join('');

  mount.querySelectorAll('[data-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab');
      render();
    })
  );
}

function renderCalendar(bookings) {
  const vehicles = getAll('vehicles').filter((v) => v.status !== 'inactive').slice(0, 12);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(12, 0, 0, 0);
    return d;
  });

  const gridEl = document.getElementById('bkCalendarGrid');
  gridEl.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Vehicle</th>
          ${days.map((d) => `<th>${d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${vehicles
          .map(
            (v) => `
          <tr>
            <td><strong>${escapeHtml(v.name)}</strong><br><span class="text-xs text-muted">${escapeHtml(v.registrationNo)}</span></td>
            ${days
              .map((d) => {
                const start = new Date(d);
                start.setHours(0, 0, 0, 0);
                const end = new Date(d);
                end.setHours(23, 59, 59, 999);
                const bk = bookings.find(
                  (b) =>
                    b.vehicleId === v.id &&
                    ['pending', 'confirmed', 'on-trip'].includes(b.status) &&
                    new Date(b.pickupDateTime) <= end &&
                    new Date(b.returnDateTime) >= start
                );
                if (v.status === 'maintenance') return `<td><span class="badge badge-maintenance">Maint</span></td>`;
                if (bk) return `<td><span class="badge badge-${bk.status}">${escapeHtml(bk.id)}</span></td>`;
                return `<td><span class="text-xs text-muted">Free</span></td>`;
              })
              .join('')}
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function render() {
  const bookings = getAll('bookings').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  renderTabs(bookings);

  document.getElementById('bkTableWrap').hidden = showCalendar;
  document.getElementById('bkCalendarWrap').hidden = !showCalendar;

  if (showCalendar) {
    renderCalendar(bookings);
    return;
  }

  const q = searchEl.value.trim().toLowerCase();
  const filtered = bookings.filter((b) => {
    if (activeTab === 'cancelled') {
      if (!['cancelled', 'rejected'].includes(b.status)) return false;
    } else if (activeTab !== 'all' && b.status !== activeTab) {
      return false;
    }
    if (q) {
      const cust = getById('users', b.userId);
      const veh = getById('vehicles', b.vehicleId);
      const hay = `${b.id} ${cust?.name || ''} ${veh?.name || ''} ${b.pickupHub}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('bkTableBody');
  tbody.innerHTML = filtered.length
    ? filtered
        .map((b) => {
          const cust = getById('users', b.userId);
          const veh = getById('vehicles', b.vehicleId);
          return `
            <tr>
              <td><strong>${escapeHtml(b.id)}</strong></td>
              <td>${escapeHtml(cust?.name || b.userId)}<br><span class="text-xs text-muted">${escapeHtml(cust?.phone || '')}</span></td>
              <td>${escapeHtml(veh?.name || b.vehicleId)}<br><span class="text-xs text-muted">${escapeHtml(veh?.registrationNo || '')}</span></td>
              <td class="text-xs">${formatDateTime(b.pickupDateTime)}<br>&rarr; ${formatDateTime(b.returnDateTime)}<br><strong>${escapeHtml(b.pickupHub)}</strong></td>
              <td><strong>${formatCurrency(b.total)}</strong><br><span class="text-xs text-muted">${b.days}d</span></td>
              <td>${statusBadge(b.status)}</td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${
                    b.status === 'pending'
                      ? `<button type="button" class="btn btn-primary btn-sm" data-approve="${escapeHtml(b.id)}">Approve</button>
                         <button type="button" class="btn btn-danger btn-sm" data-reject="${escapeHtml(b.id)}">Reject</button>`
                      : ''
                  }
                  ${
                    b.status === 'confirmed'
                      ? `<a href="rentals.html?dispatch=${encodeURIComponent(b.id)}" class="btn btn-primary btn-sm">Dispatch</a>
                         <button type="button" class="btn btn-danger btn-sm" data-cancel="${escapeHtml(b.id)}">Cancel</button>`
                      : ''
                  }
                  ${
                    b.status === 'on-trip'
                      ? `<a href="rentals.html?return=${encodeURIComponent(b.id)}" class="btn btn-secondary btn-sm">Return</a>`
                      : ''
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="7" class="text-muted" style="text-align:center;padding:24px;">No bookings found.</td></tr>`;

  tbody.querySelectorAll('[data-approve]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-approve');
      const bk = getById('bookings', id);
      update('bookings', id, { status: 'confirmed', adminNote: 'Approved by Admin.' });
      const veh = bk ? getById('vehicles', bk.vehicleId) : null;
      if (veh && veh.status === 'available') update('vehicles', veh.id, { status: 'booked' });
      logActivity(`Booking ${id} approved`, session.name, 'booking');
      showToast(`Booking ${id} confirmed.`, 'success');
      render();
    })
  );

  tbody.querySelectorAll('[data-reject]').forEach((btn) =>
    btn.addEventListener('click', () => {
      rejectingId = btn.getAttribute('data-reject');
      document.getElementById('bkRejectReason').value = '';
      document.getElementById('bkRejectModal').hidden = false;
    })
  );

  tbody.querySelectorAll('[data-cancel]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-cancel');
      const ok = await showConfirm({ title: `Cancel ${id}?`, message: 'This will cancel the booking and release the vehicle.', danger: true });
      if (!ok) return;
      const bk = getById('bookings', id);
      update('bookings', id, { status: 'cancelled', adminNote: 'Cancelled by Admin.' });
      if (bk) {
        const veh = getById('vehicles', bk.vehicleId);
        if (veh && veh.status === 'booked') update('vehicles', veh.id, { status: 'available' });
      }
      logActivity(`Booking ${id} cancelled by Admin`, session.name, 'booking');
      showToast(`Booking ${id} cancelled.`, 'info');
      render();
    })
  );

  refreshIcons();
}

// Reject Modal
document.getElementById('closeBkRejectBtn').addEventListener('click', () => (document.getElementById('bkRejectModal').hidden = true));
document.getElementById('cancelBkRejectBtn').addEventListener('click', () => (document.getElementById('bkRejectModal').hidden = true));
document.getElementById('bkRejectForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!rejectingId) return;
  const reason = document.getElementById('bkRejectReason').value.trim();
  update('bookings', rejectingId, { status: 'rejected', adminNote: reason });
  logActivity(`Booking ${rejectingId} rejected`, session.name, 'booking');
  showToast(`Booking ${rejectingId} rejected.`, 'warning');
  document.getElementById('bkRejectModal').hidden = true;
  render();
});

// Walk-in Booking Modal
const wiCust = document.getElementById('wiCustomer');
const wiVeh = document.getElementById('wiVehicle');
const wiPick = document.getElementById('wiPickup');
const wiRet = document.getElementById('wiReturn');
const wiAvail = document.getElementById('wiAvailMsg');
const wiSummary = document.getElementById('wiPriceSummary');

function openWalkinModal() {
  const users = getAll('users').filter((u) => u.role === 'user' && !u.blocked);
  const vehicles = getAll('vehicles').filter((v) => v.status !== 'inactive');
  wiCust.innerHTML = users.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)} (${escapeHtml(u.id)})</option>`).join('');
  wiVeh.innerHTML = vehicles.map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)} (${formatCurrency(v.pricePerDay)}/d)</option>`).join('');

  const pad = (n) => String(n).padStart(2, '0');
  const toVal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const now = new Date();
  const plus2 = new Date(Date.now() + 2 * 86400000);
  wiPick.value = toVal(now);
  wiRet.value = toVal(plus2);

  updateWalkinPreview();
  document.getElementById('walkinModal').hidden = false;
}

function updateWalkinPreview() {
  const veh = getById('vehicles', wiVeh.value);
  if (!veh) return;
  const avail = checkVehicleAvailability(veh.id, wiPick.value, wiRet.value);
  const days = calculateRentalDays(wiPick.value, wiRet.value);
  const pricing = computeBookingPricing(veh, days, [], '');
  wiAvail.innerHTML = avail.available
    ? `<span class="badge badge-available">Available</span>`
    : `<span class="badge badge-maintenance">${escapeHtml(avail.reason)}</span>`;
  document.getElementById('saveWalkinBtn').disabled = !avail.available;
  wiSummary.innerHTML = `Duration: <strong>${pricing.days}d</strong> &bull; Total incl. 18% GST: <strong>${formatCurrency(pricing.total)}</strong> &bull; Deposit: <strong>${formatCurrency(pricing.securityDeposit)}</strong>`;
}

[wiVeh, wiPick, wiRet].forEach((el) => el.addEventListener('change', updateWalkinPreview));

document.getElementById('walkinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const veh = getById('vehicles', wiVeh.value);
  if (!veh) return;
  const avail = checkVehicleAvailability(veh.id, wiPick.value, wiRet.value);
  if (!avail.available) {
    showToast(avail.reason, 'error');
    return;
  }
  const days = calculateRentalDays(wiPick.value, wiRet.value);
  const pricing = computeBookingPricing(veh, days, [], '');
  const bkId = nextId('bookings', 'BK-', 3);
  const payId = nextId('payments', 'PAY-', 3);
  const method = document.getElementById('wiMethod').value;
  const nowIso = new Date().toISOString();

  insert('bookings', {
    id: bkId,
    userId: wiCust.value,
    vehicleId: veh.id,
    pickupDateTime: new Date(wiPick.value).toISOString(),
    returnDateTime: new Date(wiRet.value).toISOString(),
    pickupHub: document.getElementById('wiHub').value,
    extras: [],
    days: pricing.days,
    baseAmount: pricing.baseAmount,
    extrasAmount: 0,
    discount: 0,
    gst: pricing.gst,
    securityDeposit: pricing.securityDeposit,
    total: pricing.total,
    status: 'confirmed',
    createdAt: nowIso,
    adminNote: 'Walk-in booking created by Admin.',
  });

  insert('payments', {
    id: payId,
    bookingId: bkId,
    userId: wiCust.value,
    amount: pricing.total,
    method,
    status: 'paid',
    reference: `WALKIN-${Date.now().toString().slice(-5)}`,
    date: nowIso,
  });

  if (veh.status === 'available') update('vehicles', veh.id, { status: 'booked' });
  logActivity(`Walk-in booking ${bkId} created by ${session.name}`, session.name, 'booking');
  showToast(`Walk-in booking ${bkId} confirmed!`, 'success');
  document.getElementById('walkinModal').hidden = true;
  render();
});

document.getElementById('newWalkinBtn').addEventListener('click', openWalkinModal);
document.getElementById('closeWalkinBtn').addEventListener('click', () => (document.getElementById('walkinModal').hidden = true));
document.getElementById('cancelWalkinBtn').addEventListener('click', () => (document.getElementById('walkinModal').hidden = true));
document.getElementById('bkCalendarBtn').addEventListener('click', (e) => {
  showCalendar = !showCalendar;
  e.target.textContent = showCalendar ? 'Table View' : 'Week Schedule';
  render();
});
searchEl.addEventListener('input', render);
window.addEventListener('storage', render);
render();

