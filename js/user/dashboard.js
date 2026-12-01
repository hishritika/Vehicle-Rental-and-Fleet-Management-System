/**
 * FleetDrive — My Bookings Dashboard (js/user/dashboard.js)
 */

import { getAll, getById, update, logActivity } from '../db.js';
import { requireRole } from '../auth.js';
import {
  formatCurrency,
  formatDateTime,
  statusBadge,
  getVehiclePlaceholderSvg,
  showConfirm,
  showToast,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initCustomerLayout } from './layout.js';
import { openInvoiceModal } from './invoice.js';

const session = requireRole('user');
if (!session) throw new Error('Redirecting to login');

initCustomerLayout();

document.getElementById('dashGreeting').textContent = `Welcome, ${session.name.split(' ')[0]}`;

let activeTab = 'upcoming';

const TAB_STATUSES = {
  upcoming: ['pending', 'confirmed'],
  active: ['on-trip'],
  completed: ['completed'],
  cancelled: ['cancelled', 'rejected'],
};

function renderTimeline(status) {
  if (status === 'cancelled' || status === 'rejected') {
    return `<div class="booking-timeline"><span class="badge badge-${status}">${status === 'rejected' ? 'Rejected by Admin' : 'Cancelled'}</span></div>`;
  }
  const steps = [
    { key: 'pending', label: 'Requested' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'on-trip', label: 'On Trip' },
    { key: 'completed', label: 'Completed' },
  ];
  const order = steps.map((s) => s.key);
  const currentIdx = order.indexOf(status);

  return `
    <div class="booking-timeline" aria-label="Booking progress">
      ${steps
        .map((st, idx) => {
          const cls = idx < currentIdx ? 'is-done' : idx === currentIdx ? 'is-current' : '';
          return `
            <span class="timeline-step ${cls}">
              <span class="timeline-dot"></span>
              <span>${st.label}</span>
            </span>
            ${idx < steps.length - 1 ? '<span style="color:#CBD5E1;">&rarr;</span>' : ''}
          `;
        })
        .join('')}
    </div>
  `;
}

function renderDashboard() {
  const myBookings = getAll('bookings')
    .filter((b) => b.userId === session.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const upcomingActive = myBookings.filter((b) => ['pending', 'confirmed', 'on-trip'].includes(b.status)).length;
  const totalSpent = myBookings
    .filter((b) => !['cancelled', 'rejected'].includes(b.status))
    .reduce((sum, b) => sum + (Number(b.total) || 0), 0);

  document.getElementById('statUpcoming').textContent = upcomingActive;
  document.getElementById('statTotal').textContent = myBookings.length;
  document.getElementById('statSpent').textContent = formatCurrency(totalSpent);

  const allowed = TAB_STATUSES[activeTab] || [];
  const list = myBookings.filter((b) => allowed.includes(b.status));
  const mount = document.getElementById('bookingsList');

  if (list.length === 0) {
    mount.innerHTML = `
      <div class="empty-state">
        <h4>No bookings in this tab</h4>
        <p class="text-sm text-muted" style="margin:8px auto 16px;">Ready for your next self-drive trip in Mathura?</p>
        <a href="../vehicles.html" class="btn btn-primary btn-sm">Browse Vehicles</a>
      </div>
    `;
    return;
  }

  mount.innerHTML = list
    .map((b) => {
      const veh = getById('vehicles', b.vehicleId);
      const fallback = getVehiclePlaceholderSvg(veh?.category || 'sedan');
      const canCancel = b.status === 'pending' || b.status === 'confirmed';

      return `
        <article class="booking-card">
          <div class="vehicle-media" style="border-radius:8px;">
            <img src="../${escapeHtml(veh?.image || '')}" alt="${escapeHtml(veh?.name || 'Vehicle')}" width="400" height="225"
                 onerror="this.onerror=null;this.src='${fallback}'">
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <strong>${escapeHtml(b.id)}</strong>
                  ${statusBadge(b.status)}
                </div>
                <h4 style="margin-top:4px;">${escapeHtml(veh?.name || b.vehicleId)}</h4>
                <div class="text-xs text-muted">${escapeHtml(b.pickupHub)} &bull; ${b.days} day${b.days > 1 ? 's' : ''}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:18px;font-weight:700;">${formatCurrency(b.total)}</div>
                <div class="text-xs text-muted">Deposit: ${formatCurrency(b.securityDeposit)}</div>
              </div>
            </div>

            <div class="text-sm text-muted">
              <strong>Pickup:</strong> ${formatDateTime(b.pickupDateTime)} &nbsp;&bull;&nbsp;
              <strong>Return:</strong> ${formatDateTime(b.returnDateTime)}
            </div>

            ${renderTimeline(b.status)}

            ${
              b.adminNote
                ? `<div class="demo-hint-box" style="margin-top:4px;"><strong>Admin Note:</strong> ${escapeHtml(b.adminNote)}</div>`
                : ''
            }

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-invoice="${escapeHtml(b.id)}">
                <i data-lucide="file-text" style="width:14px;height:14px;"></i> Download Invoice
              </button>
              <a href="../vehicle.html?id=${encodeURIComponent(b.vehicleId)}" class="btn btn-ghost btn-sm">View Vehicle</a>
              ${
                canCancel
                  ? `<button type="button" class="btn btn-danger btn-sm" data-cancel="${escapeHtml(b.id)}">Cancel Booking</button>`
                  : ''
              }
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  mount.querySelectorAll('[data-invoice]').forEach((btn) =>
    btn.addEventListener('click', () => openInvoiceModal(btn.getAttribute('data-invoice')))
  );

  mount.querySelectorAll('[data-cancel]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-cancel');
      const bk = getById('bookings', id);
      if (!bk) return;
      const hoursUntilPickup = (new Date(bk.pickupDateTime).getTime() - Date.now()) / (1000 * 60 * 60);
      const feeMsg =
        hoursUntilPickup > 24
          ? 'Free cancellation (>24 hours before pickup).'
          : 'Cancelling within 24 hours of pickup incurs a ₹500 cancellation fee.';

      const confirmed = await showConfirm({
        title: `Cancel Booking ${id}?`,
        message: `${feeMsg} Are you sure you want to cancel?`,
        confirmText: 'Yes, Cancel Booking',
        danger: true,
      });
      if (!confirmed) return;

      update('bookings', id, {
        status: 'cancelled',
        adminNote: hoursUntilPickup > 24 ? 'Cancelled by customer (free cancellation).' : 'Cancelled by customer (<24h fee ₹500).',
      });

      // Release vehicle if it was marked booked for this booking
      const veh = getById('vehicles', bk.vehicleId);
      if (veh && veh.status === 'booked') {
        update('vehicles', veh.id, { status: 'available' });
      }

      logActivity(`Booking ${id} cancelled by ${session.name}`, session.name, 'booking');
      showToast(`Booking ${id} cancelled.`, 'info');
      renderDashboard();
    })
  );

  refreshIcons();
}

document.querySelectorAll('#bookingTabs .tab-pill').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#bookingTabs .tab-pill').forEach((t) => t.classList.remove('is-active'));
    tab.classList.add('is-active');
    activeTab = tab.getAttribute('data-tab');
    renderDashboard();
  });
});

// Auto-refresh when admin updates status in another tab
window.addEventListener('storage', renderDashboard);
renderDashboard();

