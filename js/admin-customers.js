/**
 * FleetDrive — Admin Customers & KYC (js/admin-customers.js)
 */
// Initialize admin customers and KYC page
function initAdminCustomers() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'customers' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var searchEl = document.getElementById('custSearch');
  var kycEl = document.getElementById('custKycFilter');
  var hubEl = document.getElementById('custHubFilter');

  function render() {
    var q = searchEl.value.trim().toLowerCase();
    var bookings = DB.getAll('bookings');
    var customers = DB.getAll('users').filter(function (u) {
      if (u.role !== 'user') return false;
      if (kycEl.value && u.kycStatus !== kycEl.value) return false;
      if (hubEl.value && u.preferredHub !== hubEl.value) return false;
      if (q && (u.id + ' ' + u.name + ' ' + u.email + ' ' + u.phone + ' ' + (u.dlNumber || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var tbody = document.getElementById('custTableBody');
    tbody.innerHTML = customers.length
      ? customers.map(function (c) {
          var bkCount = bookings.filter(function (b) { return b.userId === c.id; }).length;
          return '<tr><td><strong>' + UI.escapeHtml(c.id) + '</strong></td>' +
            '<td>' + UI.escapeHtml(c.name) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(c.email) + '</span></td>' +
            '<td>' + UI.escapeHtml(c.phone) + '</td>' +
            '<td><code>' + UI.escapeHtml(c.dlNumber || '—') + '</code></td>' +
            '<td>' + UI.escapeHtml(c.preferredHub || '—') + '</td>' +
            '<td>' + bkCount + '</td>' +
            '<td>' + UI.statusBadge(c.kycStatus || 'pending') + '</td>' +
            '<td>' + (c.blocked ? UI.statusBadge('blocked') : '<span class="badge badge-available">Active</span>') + '</td>' +
            '<td><button type="button" class="btn btn-secondary btn-sm" data-view="' + UI.escapeHtml(c.id) + '">Profile &amp; KYC</button></td></tr>';
        }).join('')
      : '<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No customers found.</td></tr>';

    var btns = tbody.querySelectorAll('[data-view]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { openCustomerDrawer(this.getAttribute('data-view')); });
    }
  }

  function openCustomerDrawer(userId) {
    var c = DB.getById('users', userId);
    if (!c) return;
    var bookings = DB.getAll('bookings').filter(function (b) { return b.userId === c.id; });
    var totalSpent = 0;
    for (var bIdx = 0; bIdx < bookings.length; bIdx++) {
      if (bookings[bIdx].status !== 'cancelled' && bookings[bIdx].status !== 'rejected') {
        totalSpent += Number(bookings[bIdx].total) || 0;
      }
    }

    document.getElementById('custDrawerTitle').textContent = c.name + ' (' + c.id + ')';
    document.getElementById('custDrawerBody').innerHTML =
      '<div style="display:flex;flex-direction:column;gap:14px;">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + UI.statusBadge(c.kycStatus || 'pending') +
          (c.blocked ? UI.statusBadge('blocked') : '<span class="badge badge-available">Account Active</span>') + '</div>' +
        '<div class="card card-padded" style="padding:14px;font-size:13px;display:flex;flex-direction:column;gap:6px;">' +
          '<div><strong>Email:</strong> ' + UI.escapeHtml(c.email) + '</div>' +
          '<div><strong>Phone:</strong> ' + UI.escapeHtml(c.phone) + '</div>' +
          '<div><strong>Driving Licence:</strong> <code>' + UI.escapeHtml(c.dlNumber || 'Not provided') + '</code></div>' +
          '<div><strong>Total Spent:</strong> ' + UI.formatCurrency(totalSpent) + ' across ' + bookings.length + ' booking(s)</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-primary btn-sm" id="verifyKycBtn">Verify KYC</button>' +
          '<button type="button" class="btn btn-danger btn-sm" id="rejectKycBtn">Reject KYC</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="toggleBlockBtn">' + (c.blocked ? 'Unblock Account' : 'Block Account') + '</button>' +
        '</div>' +
      '</div>';

    document.getElementById('verifyKycBtn').addEventListener('click', function () {
      DB.update('users', c.id, { kycStatus: 'verified' });
      UI.showToast('KYC verified for ' + c.name + '.', 'success');
      openCustomerDrawer(c.id);
      render();
    });
    document.getElementById('rejectKycBtn').addEventListener('click', function () {
      DB.update('users', c.id, { kycStatus: 'rejected' });
      UI.showToast('KYC rejected for ' + c.name + '.', 'warning');
      openCustomerDrawer(c.id);
      render();
    });
    document.getElementById('toggleBlockBtn').addEventListener('click', function () {
      DB.update('users', c.id, { blocked: !c.blocked });
      UI.showToast('Account status updated.', 'info');
      openCustomerDrawer(c.id);
      render();
    });
    document.getElementById('custDrawer').hidden = false;
  }

  document.getElementById('addCustForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = DB.nextId('users', 'CUST-', 3);
    var name = document.getElementById('acName').value.trim();
    DB.insert('users', {
      id: id, name: name, email: document.getElementById('acEmail').value.trim().toLowerCase(),
      phone: document.getElementById('acPhone').value.trim(), password: 'User@123', // Demo only
      role: 'user', dlNumber: document.getElementById('acDl').value.trim().toUpperCase(),
      dlExpiry: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10), kycStatus: 'pending',
      address: 'Mathura, UP', preferredHub: document.getElementById('acHub').value,
      createdAt: new Date().toISOString(), blocked: false,
    });
    UI.showToast('Customer ' + id + ' added.', 'success');
    document.getElementById('addCustModal').hidden = true;
    e.target.reset();
    render();
  });

  document.getElementById('closeCustDrawerBtn').addEventListener('click', function () { document.getElementById('custDrawer').hidden = true; });
  document.getElementById('addCustBtn').addEventListener('click', function () { document.getElementById('addCustModal').hidden = false; });
  document.getElementById('closeAddCustBtn').addEventListener('click', function () { document.getElementById('addCustModal').hidden = true; });
  document.getElementById('cancelAddCustBtn').addEventListener('click', function () { document.getElementById('addCustModal').hidden = true; });
  [searchEl, kycEl, hubEl].forEach(function (el) { el.addEventListener('input', render); });
  window.addEventListener('storage', render);
  render();
}
initAdminCustomers();

