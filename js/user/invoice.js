/**
 * FleetDrive — Shared Printable Invoice Modal Helper (js/user/invoice.js)
 */

import { getById, getAll } from '../db.js';
import { formatCurrency, formatDateTime, statusBadge, escapeHtml } from '../ui.js';

export function openInvoiceModal(bookingId) {
  const booking = getById('bookings', bookingId);
  if (!booking) return;

  const vehicle = getById('vehicles', booking.vehicleId);
  const user = getById('users', booking.userId);
  const payment = getAll('payments').find((p) => p.bookingId === booking.id);

  let modal = document.getElementById('invoiceModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'invoiceModal';
    modal.className = 'modal-backdrop';
    modal.hidden = true;
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-dialog modal-lg" role="dialog" aria-modal="true" aria-labelledby="invTitle">
      <div class="modal-header no-print">
        <h4 id="invTitle">Tax Invoice — ${escapeHtml(booking.id)}</h4>
        <button type="button" class="btn btn-ghost btn-sm" id="closeInvBtn" aria-label="Close">&times;</button>
      </div>
      <div class="modal-body" id="invoicePrintBody">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px;padding-bottom:16px;border-bottom:1px solid var(--color-border);">
          <div>
            <img src="../images/brand/logo.svg" alt="FleetDrive" style="height:34px;margin-bottom:8px;">
            <div class="text-xs text-muted">FleetDrive Mobility Pvt. Ltd. &bull; Mathura Cantt, UP 281001</div>
            <div class="text-xs text-muted">GSTIN: 09AABCF1234D1Z5 (Demo)</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700;font-size:18px;">INVOICE #${escapeHtml(booking.id)}</div>
            <div class="text-xs text-muted">Issued: ${formatDateTime(booking.createdAt)}</div>
            <div style="margin-top:4px;">${statusBadge(booking.status)}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0;font-size:13px;">
          <div>
            <div class="text-xs text-muted">BILLED TO</div>
            <strong>${escapeHtml(user?.name || 'Customer')}</strong><br>
            <span>${escapeHtml(user?.email || '')}</span><br>
            <span>${escapeHtml(user?.phone || '')}</span><br>
            <span>DL: <code>${escapeHtml(user?.dlNumber || '—')}</code></span>
          </div>
          <div>
            <div class="text-xs text-muted">TRIP DETAILS</div>
            <strong>${escapeHtml(vehicle?.name || booking.vehicleId)}</strong> (${escapeHtml(vehicle?.registrationNo || '')})<br>
            <span>Hub: ${escapeHtml(booking.pickupHub)}</span><br>
            <span>Pickup: ${formatDateTime(booking.pickupDateTime)}</span><br>
            <span>Return: ${formatDateTime(booking.returnDateTime)}</span>
          </div>
        </div>

        <table class="data-table" style="margin-top:12px;">
          <thead>
            <tr>
              <th>Description</th>
              <th style="text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Base Rental (${booking.days} day${booking.days > 1 ? 's' : ''})</td>
              <td style="text-align:right;">${formatCurrency(booking.baseAmount)}</td>
            </tr>
            ${
              booking.extrasAmount > 0
                ? `<tr><td>Optional Extras</td><td style="text-align:right;">${formatCurrency(booking.extrasAmount)}</td></tr>`
                : ''
            }
            ${
              booking.discount > 0
                ? `<tr><td>Promo Discount</td><td style="text-align:right;">-${formatCurrency(booking.discount)}</td></tr>`
                : ''
            }
            <tr>
              <td>GST (18%)</td>
              <td style="text-align:right;">${formatCurrency(booking.gst)}</td>
            </tr>
            <tr>
              <td><strong>Total Rental Amount</strong></td>
              <td style="text-align:right;"><strong>${formatCurrency(booking.total)}</strong></td>
            </tr>
            <tr>
              <td class="text-muted">Refundable Security Deposit (at pickup)</td>
              <td style="text-align:right;">${formatCurrency(booking.securityDeposit)}</td>
            </tr>
          </tbody>
        </table>

        <div class="text-xs text-muted" style="margin-top:14px;">
          Payment Method: <strong>${escapeHtml(payment?.method || '—')}</strong> &bull;
          Ref: <code>${escapeHtml(payment?.reference || '—')}</code> &bull;
          Status: <strong>${escapeHtml((payment?.status || 'pending').toUpperCase())}</strong>
        </div>
      </div>
      <div class="modal-footer no-print">
        <button type="button" class="btn btn-secondary" id="closeInvFooterBtn">Close</button>
        <button type="button" class="btn btn-primary" id="printInvBtn">Print / Save PDF</button>
      </div>
    </div>
  `;

  modal.hidden = false;
  const close = () => (modal.hidden = true);
  modal.querySelector('#closeInvBtn').addEventListener('click', close);
  modal.querySelector('#closeInvFooterBtn').addEventListener('click', close);
  modal.querySelector('#printInvBtn').addEventListener('click', () => window.print());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
}

