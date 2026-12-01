/**
 * FleetDrive — Customer Profile & KYC (js/user/profile.js)
 */

import { getById, update } from '../db.js';
import { requireRole, changePassword } from '../auth.js';
import { statusBadge, showToast } from '../ui.js';
import { initCustomerLayout } from './layout.js';

const session = requireRole('user');
if (!session) throw new Error('Redirecting to login');

initCustomerLayout();

const user = getById('users', session.id);

if (user) {
  document.getElementById('kycBadgeWrap').innerHTML = `<span class="text-sm text-muted">KYC Status:</span> ${statusBadge(user.kycStatus || 'pending')}`;
  document.getElementById('profName').value = user.name || '';
  document.getElementById('profEmail').value = user.email || '';
  document.getElementById('profPhone').value = user.phone || '';
  document.getElementById('profHub').value = user.preferredHub || 'Mathura Cantt';
  document.getElementById('profAddress').value = user.address || '';
  document.getElementById('profDl').value = user.dlNumber || '';
  document.getElementById('profDlExp').value = user.dlExpiry || '';
}

document.getElementById('profileForm').addEventListener('submit', (e) => {
  e.preventDefault();
  update('users', session.id, {
    name: document.getElementById('profName').value.trim(),
    phone: document.getElementById('profPhone').value.trim(),
    preferredHub: document.getElementById('profHub').value,
    address: document.getElementById('profAddress').value.trim(),
    dlNumber: document.getElementById('profDl').value.trim().toUpperCase(),
    dlExpiry: document.getElementById('profDlExp').value,
  });
  showToast('Profile updated successfully.', 'success');
});

document.getElementById('passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cur = document.getElementById('curPw').value;
  const next = document.getElementById('newPw').value;
  const conf = document.getElementById('confPw').value;
  const errEl = document.getElementById('pwErr');
  errEl.textContent = '';

  if (next.length < 6) {
    errEl.textContent = 'New password must be at least 6 characters.';
    return;
  }
  if (next !== conf) {
    errEl.textContent = 'Passwords do not match.';
    return;
  }

  const res = await changePassword(session.id, cur, next);
  if (!res.ok) {
    errEl.textContent = res.error;
    return;
  }

  e.target.reset();
  showToast('Password updated successfully.', 'success');
});

