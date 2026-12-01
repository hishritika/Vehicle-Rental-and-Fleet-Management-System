/**
 * FleetDrive — Admin Customers & KYC (js/admin/customers.js)
 */

import { getAll, getById, insert, update, nextId, logActivity } from '../db.js';
import { hashPasswordSync } from '../auth.js';
import { formatCurrency, formatDate, statusBadge, showConfirm, showToast, escapeHtml } from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'customers', title: 'Customers & KYC' });
if (!session) throw new Error('Redirecting');

const searchEl = document.getElementById('custSearch');
const kycEl = document.getElementById('custKycFilter');
const hubEl = document.getElementById('custHubFilter');

const urlQ = new URLSearchParams(window.location.search).get('q');
if (urlQ) searchEl.value = urlQ;

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const bookings = getAll('bookings');
  const customers = getAll('users').filter((u) => {
    if (u.role !== 'user') return false;
    if (kycEl.value && u.kycStatus !== kycEl.value) return false;
    if (hubEl.value && u.preferredHub !== hubEl.value) return false;
    if (q && !`${u.id} ${u.name} ${u.email} ${u.phone} ${u.dlNumber || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const tbody = document.getElementById('custTableBody');
  tbody.innerHTML = customers.length
    ? customers
        .map((c) => {
          const bkCount = bookings.filter((b) => b.userId === c.id).length;
          return `
            <tr>
              <td><strong>${escapeHtml(c.id)}</strong></td>
              <td>${escapeHtml(c.name)}<br><span class="text-xs text-muted">${escapeHtml(c.email)}</span></td>
              <td>${escapeHtml(c.phone)}</td>
              <td><code>${escapeHtml(c.dlNumber || '—')}</code></td>
              <td>${escapeHtml(c.preferredHub || '—')}</td>
              <td>${bkCount}</td>
              <td>${statusBadge(c.kycStatus || 'pending')}</td>
              <td>${c.blocked ? statusBadge('blocked') : '<span class="badge badge-available">Active</span>'}</td>
              <td><button type="button" class="btn btn-secondary btn-sm" data-view="${escapeHtml(c.id)}">Profile &amp; KYC</button></td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No customers found.</td></tr>`;

  tbody.querySelectorAll('[data-view]').forEach((btn) =>
    btn.addEventListener('click', () => openCustomerDrawer(btn.getAttribute('data-view')))
  );
}

function openCustomerDrawer(userId) {
  const c = getById('users', userId);
  if (!c) return;
  const bookings = getAll('bookings').filter((b) => b.userId === c.id);
  const totalSpent = bookings
    .filter((b) => !['cancelled', 'rejected'].includes(b.status))
    .reduce((s, b) => s + (Number(b.total) || 0), 0);

  document.getElementById('custDrawerTitle').textContent = `${c.name} (${c.id})`;
  document.getElementById('custDrawerBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${statusBadge(c.kycStatus || 'pending')}
        ${c.blocked ? statusBadge('blocked') : '<span class="badge badge-available">Account Active</span>'}
      </div>

      <div class="card card-padded" style="padding:14px;font-size:13px;display:flex;flex-direction:column;gap:6px;">
        <div><strong>Email:</strong> ${escapeHtml(c.email)}</div>
        <div><strong>Phone:</strong> ${escapeHtml(c.phone)}</div>
        <div><strong>Address:</strong> ${escapeHtml(c.address || '—')}</div>
        <div><strong>Preferred Hub:</strong> ${escapeHtml(c.preferredHub || '—')}</div>
        <div><strong>Driving Licence:</strong> <code>${escapeHtml(c.dlNumber || 'Not provided')}</code> (Exp: ${formatDate(c.dlExpiry)})</div>
        <div><strong>Total Spent:</strong> ${formatCurrency(totalSpent)} across ${bookings.length} booking(s)</div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" id="verifyKycBtn">Verify KYC</button>
        <button type="button" class="btn btn-danger btn-sm" id="rejectKycBtn">Reject KYC</button>
        <button type="button" class="btn btn-secondary btn-sm" id="toggleBlockBtn">${c.blocked ? 'Unblock Account' : 'Block Account'}</button>
      </div>

      <div>
        <h5 style="margin-bottom:8px;">Booking History</h5>
        ${
          bookings.length
            ? bookings
                .map(
                  (b) => `
                <div class="attention-item" style="margin-bottom:6px;">
                  <div><strong>${escapeHtml(b.id)}</strong> &bull; ${formatDate(b.pickupDateTime)}</div>
                  <div style="display:flex;gap:8px;align-items:center;">
                    <span>${formatCurrency(b.total)}</span>
                    ${statusBadge(b.status)}
                  </div>
                </div>
              `
                )
                .join('')
            : '<p class="text-sm text-muted">No bookings yet.</p>'
        }
      </div>
    </div>
  `;

  document.getElementById('verifyKycBtn').addEventListener('click', () => {
    update('users', c.id, { kycStatus: 'verified' });
    logActivity(`KYC verified for ${c.name}`, session.name, 'user');
    showToast(`KYC verified for ${c.name}.`, 'success');
    openCustomerDrawer(c.id);
    render();
  });

  document.getElementById('rejectKycBtn').addEventListener('click', () => {
    update('users', c.id, { kycStatus: 'rejected' });
    logActivity(`KYC rejected for ${c.name}`, session.name, 'user');
    showToast(`KYC rejected for ${c.name}.`, 'warning');
    openCustomerDrawer(c.id);
    render();
  });

  document.getElementById('toggleBlockBtn').addEventListener('click', async () => {
    const action = c.blocked ? 'Unblock' : 'Block';
    const ok = await showConfirm({
      title: `${action} ${c.name}?`,
      message: c.blocked ? 'Customer will be able to sign in again.' : 'Blocked customers cannot log in or create bookings.',
      danger: !c.blocked,
    });
    if (!ok) return;
    update('users', c.id, { blocked: !c.blocked });
    logActivity(`${action}ed customer ${c.name}`, session.name, 'user');
    showToast(`Customer ${action.toLowerCase()}ed.`, 'info');
    openCustomerDrawer(c.id);
    render();
  });

  document.getElementById('custDrawer').hidden = false;
}

document.getElementById('addCustForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = nextId('users', 'CUST-', 3);
  const name = document.getElementById('acName').value.trim();
  insert('users', {
    id,
    name,
    email: document.getElementById('acEmail').value.trim().toLowerCase(),
    phone: document.getElementById('acPhone').value.trim(),
    passwordHash: hashPasswordSync('User@123'),
    role: 'user',
    dlNumber: document.getElementById('acDl').value.trim().toUpperCase(),
    dlExpiry: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    kycStatus: 'pending',
    address: 'Mathura, UP',
    preferredHub: document.getElementById('acHub').value,
    createdAt: new Date().toISOString(),
    blocked: false,
  });
  logActivity(`Customer ${name} (${id}) added by Admin`, session.name, 'user');
  showToast(`Customer ${id} added (default password: User@123).`, 'success');
  document.getElementById('addCustModal').hidden = true;
  e.target.reset();
  render();
});

document.getElementById('closeCustDrawerBtn').addEventListener('click', () => (document.getElementById('custDrawer').hidden = true));
document.getElementById('addCustBtn').addEventListener('click', () => (document.getElementById('addCustModal').hidden = false));
document.getElementById('closeAddCustBtn').addEventListener('click', () => (document.getElementById('addCustModal').hidden = true));
document.getElementById('cancelAddCustBtn').addEventListener('click', () => (document.getElementById('addCustModal').hidden = true));

[searchEl, kycEl, hubEl].forEach((el) => el.addEventListener('input', render));
window.addEventListener('storage', render);
render();

