/**
 * FleetDrive — Customer Profile & KYC (js/profile.js)
 */
// Customer profile and KYC form handlers
function initProfilePage() {
  var session = window.FleetAuth.requireUserSession();
  if (!session) return;

  window.FleetNav.renderUnifiedNav({ active: 'my-bookings' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var user = DB.getById('users', session.id);

  if (user) {
    document.getElementById('kycBadgeWrap').innerHTML = '<span class="text-sm text-muted">KYC Status:</span> ' + UI.statusBadge(user.kycStatus || 'pending');
    document.getElementById('profName').value = user.name || '';
    document.getElementById('profEmail').value = user.email || '';
    document.getElementById('profPhone').value = user.phone || '';
    document.getElementById('profHub').value = user.preferredHub || 'Mathura Cantt';
    document.getElementById('profAddress').value = user.address || '';
    document.getElementById('profDl').value = user.dlNumber || '';
    document.getElementById('profDlExp').value = user.dlExpiry || '';
  }

  document.getElementById('profileForm').addEventListener('submit', function (e) {
    e.preventDefault();
    DB.update('users', session.id, {
      name: document.getElementById('profName').value.trim(),
      phone: document.getElementById('profPhone').value.trim(),
      preferredHub: document.getElementById('profHub').value,
      address: document.getElementById('profAddress').value.trim(),
      dlNumber: document.getElementById('profDl').value.trim().toUpperCase(),
      dlExpiry: document.getElementById('profDlExp').value,
    });
    UI.showToast('Profile updated successfully.', 'success');
  });

  document.getElementById('passwordForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var cur = document.getElementById('curPw').value;
    var next = document.getElementById('newPw').value;
    var conf = document.getElementById('confPw').value;
    var errEl = document.getElementById('pwErr');
    errEl.textContent = '';

    if (next.length < 6) { errEl.textContent = 'New password must be at least 6 characters.'; return; }
    if (next !== conf) { errEl.textContent = 'Passwords do not match.'; return; }

    var res = window.FleetAuth.changePassword(session.id, cur, next);
    if (!res.ok) { errEl.textContent = res.error; return; }
    e.target.reset();
    UI.showToast('Password updated successfully.', 'success');
  });
}
initProfilePage();

