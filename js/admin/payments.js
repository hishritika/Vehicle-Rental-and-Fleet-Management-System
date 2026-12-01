/**
 * FleetDrive — Admin Payments & Refunds (js/admin/payments.js)
 */

import { getAll, getById, insert, update, nextId, logActivity } from '../db.js';
import { formatCurrency, formatDateTime, statusBadge, showConfirm, showToast, exportToCsv, escapeHtml } from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'payments', title: 'Payments & Billing' });
if (!session) throw new Error('Redirecting');

const searchEl = document.getElementById('paySearch');
const methodEl = document.getElementById('payMethodFilter');
const statusEl = document.getElementById('payStatusFilter');
const fromEl = document.getElementById('payFromDate');
const toEl = document.getElementById('payToDate');

function getFiltered() {
  const q = searchEl.value.trim().toLowerCase();
  const fromMs = fromEl.value ? new Date(fromEl.value).getTime() : null;
  const toMs = toEl.value ? new Date(toEl.value).getTime() + 86400000 : null;

  return getAll('payments')
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter((p) => {
      if (methodEl.value && p.method !== methodEl.value) return false;
      if (statusEl.value && p.status !== statusEl.value) return false;
      const dMs = new Date(p.date).getTime();
      if (fromMs && dMs < fromMs) return false;
      if (toMs && dMs > toMs) return false;
      if (q) {
        const cust = getById('users', p.userId);
        const hay = `${p.id} ${p.bookingId} ${p.reference} ${cust?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

function render() {
  const all = getAll('payments');
  const paidSum = all.filter((p) => p.status === 'paid').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const pendSum = all.filter((p) => p.status === 'pending').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const refSum = all.filter((p) => p.status === 'refunded').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const digitalCount = all.filter((p) => p.method !== 'Cash').length;
  const digitalPct = all.length ? Math.round((digitalCount / all.length) * 100) : 0;

  document.getElementById('payCollected').textContent = formatCurrency(paidSum);
  document.getElementById('payPending').textContent = formatCurrency(pendSum);
  document.getElementById('payRefunded').textContent = formatCurrency(refSum);
  document.getElementById('payDigitalRatio').textContent = `${digitalPct}%`;

  const list = getFiltered();
  const tbody = document.getElementById('payTableBody');
  const tfoot = document.getElementById('payTableFoot');

  tbody.innerHTML = list.length
    ? list
        .map((p) => {
          const cust = getById('users', p.userId);
          return `
            <tr>
              <td><strong>${escapeHtml(p.id)}</strong></td>
              <td><code>${escapeHtml(p.bookingId)}</code></td>
              <td>${escapeHtml(cust?.name || p.userId)}</td>
              <td>${escapeHtml(p.method)}</td>
              <td class="text-xs"><code>${escapeHtml(p.reference)}</code></td>
              <td class="text-xs">${formatDateTime(p.date)}</td>
              <td><strong>${formatCurrency(p.amount)}</strong></td>
              <td>${statusBadge(p.status)}</td>
              <td>
                <div style="display:flex;gap:6px;">
                  ${
                    p.status === 'pending'
                      ? `<button type="button" class="btn btn-primary btn-sm" data-mark-paid="${escapeHtml(p.id)}">Mark Paid</button>`
                      : ''
                  }
                  ${
                    p.status === 'paid'
                      ? `<button type="button" class="btn btn-danger btn-sm" data-refund="${escapeHtml(p.id)}">Refund</button>`
                      : ''
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No payment records match your filters.</td></tr>`;

  const filteredTotal = list.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  tfoot.innerHTML = `
    <tr style="background:var(--color-bg);font-weight:700;">
      <td colspan="6">Filtered Total (${list.length} transactions)</td>
      <td colspan="3">${formatCurrency(filteredTotal)}</td>
    </tr>
  `;

  tbody.querySelectorAll('[data-mark-paid]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-mark-paid');
      update('payments', id, { status: 'paid' });
      logActivity(`Payment ${id} marked Paid`, session.name, 'payment');
      showToast(`Payment ${id} marked paid.`, 'success');
      render();
    })
  );

  tbody.querySelectorAll('[data-refund]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-refund');
      const ok = await showConfirm({
        title: `Refund Payment ${id}?`,
        message: 'This will mark the transaction as Refunded.',
        confirmText: 'Mark Refunded',
        danger: true,
      });
      if (!ok) return;
      update('payments', id, { status: 'refunded' });
      logActivity(`Payment ${id} refunded by ${session.name}`, session.name, 'payment');
      showToast(`Payment ${id} refunded.`, 'info');
      render();
    })
  );
}

document.getElementById('exportPayCsvBtn').addEventListener('click', () => {
  const list = getFiltered();
  const rows = list.map((p) => {
    const cust = getById('users', p.userId);
    return [p.id, p.bookingId, cust?.name || p.userId, p.method, p.reference, p.date, p.amount, p.status];
  });
  exportToCsv('fleetdrive-payments.csv', ['ID', 'Booking', 'Customer', 'Method', 'Reference', 'Date', 'Amount', 'Status'], rows);
  showToast('Payments exported to CSV.', 'success');
});

document.getElementById('recordPayBtn').addEventListener('click', () => {
  const bookings = getAll('bookings');
  document.getElementById('pmBooking').innerHTML = bookings
    .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.id)} — ${formatCurrency(b.total)}</option>`)
    .join('');
  document.getElementById('payModal').hidden = false;
});

document.getElementById('payForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const bkId = document.getElementById('pmBooking').value;
  const bk = getById('bookings', bkId);
  const id = nextId('payments', 'PAY-', 3);
  insert('payments', {
    id,
    bookingId: bkId,
    userId: bk?.userId || '',
    amount: Number(document.getElementById('pmAmount').value) || 0,
    method: document.getElementById('pmMethod').value,
    status: 'paid',
    reference: document.getElementById('pmRef').value.trim(),
    date: new Date().toISOString(),
  });
  logActivity(`Recorded payment ${id} for ${bkId}`, session.name, 'payment');
  showToast(`Payment ${id} recorded.`, 'success');
  document.getElementById('payModal').hidden = true;
  e.target.reset();
  render();
});

document.getElementById('closePayBtn').addEventListener('click', () => (document.getElementById('payModal').hidden = true));
document.getElementById('cancelPayBtn').addEventListener('click', () => (document.getElementById('payModal').hidden = true));
[searchEl, methodEl, statusEl, fromEl, toEl].forEach((el) => el.addEventListener('input', render));
window.addEventListener('storage', render);
render();

