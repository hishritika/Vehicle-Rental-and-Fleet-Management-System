/**
 * FleetDrive — My Payments & Invoices (js/user/payments.js)
 */

import { getAll, getById } from '../db.js';
import { requireRole } from '../auth.js';
import { formatCurrency, formatDateTime, statusBadge, escapeHtml } from '../ui.js';
import { initCustomerLayout } from './layout.js';
import { openInvoiceModal } from './invoice.js';

const session = requireRole('user');
if (!session) throw new Error('Redirecting to login');

initCustomerLayout();

const tbody = document.getElementById('myPaymentsBody');
const myPayments = getAll('payments')
  .filter((p) => p.userId === session.id)
  .sort((a, b) => new Date(b.date) - new Date(a.date));

if (myPayments.length === 0) {
  tbody.innerHTML = `<tr><td colspan="8" class="text-muted" style="text-align:center;padding:24px;">No payment records yet.</td></tr>`;
} else {
  tbody.innerHTML = myPayments
    .map((p) => {
      const booking = getById('bookings', p.bookingId);
      const veh = booking ? getById('vehicles', booking.vehicleId) : null;
      return `
        <tr>
          <td><strong>${escapeHtml(p.id)}</strong></td>
          <td><code>${escapeHtml(p.bookingId)}</code></td>
          <td>${escapeHtml(veh?.name || '—')}</td>
          <td>${escapeHtml(p.method)}</td>
          <td><strong>${formatCurrency(p.amount)}</strong></td>
          <td>${formatDateTime(p.date)}</td>
          <td>${statusBadge(p.status)}</td>
          <td>
            <button type="button" class="btn btn-secondary btn-sm" data-invoice="${escapeHtml(p.bookingId)}">Invoice</button>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-invoice]').forEach((btn) =>
    btn.addEventListener('click', () => openInvoiceModal(btn.getAttribute('data-invoice')))
  );
}

