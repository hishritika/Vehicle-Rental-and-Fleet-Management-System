/**
 * FleetDrive — Admin Bookings Management (js/admin-bookings.js)
 */
// Initialize admin bookings management page
function initAdminBookings() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'bookings' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var activeTab = 'all';
  var searchEl = document.getElementById('bkSearch');

  function renderTabs(bookings) {
    var counts = {
      all: bookings.length,
      pending: bookings.filter(function (b) { return b.status === 'pending'; }).length,
      confirmed: bookings.filter(function (b) { return b.status === 'confirmed'; }).length,
      'on-trip': bookings.filter(function (b) { return b.status === 'on-trip'; }).length,
      completed: bookings.filter(function (b) { return b.status === 'completed'; }).length,
      cancelled: bookings.filter(function (b) { return b.status === 'cancelled' || b.status === 'rejected'; }).length,
    };
    var labels = [['all', 'All'], ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['on-trip', 'On Trip'], ['completed', 'Completed'], ['cancelled', 'Cancelled/Rejected']];
    var mount = document.getElementById('bkTabs');
    mount.innerHTML = labels.map(function (l) {
      return '<button type="button" class="btn btn-sm ' + (activeTab === l[0] ? 'btn-primary' : 'btn-secondary') + '" data-tab="' + l[0] + '">' + l[1] + ' (' + counts[l[0]] + ')</button>';
    }).join('');
    var btns = mount.querySelectorAll('[data-tab]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { activeTab = this.getAttribute('data-tab'); render(); });
    }
  }

  function render() {
    var bookings = DB.getAll('bookings').sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
    renderTabs(bookings);

    var q = searchEl.value.trim().toLowerCase();
    var filtered = bookings.filter(function (b) {
      if (activeTab === 'cancelled') { if (b.status !== 'cancelled' && b.status !== 'rejected') return false; }
      else if (activeTab !== 'all' && b.status !== activeTab) return false;
      if (q) {
        var cust = DB.getById('users', b.userId);
        var veh = DB.getById('vehicles', b.vehicleId);
        if ((b.id + ' ' + (cust ? cust.name : '') + ' ' + (veh ? veh.name : '') + ' ' + b.pickupHub).toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });

    var tbody = document.getElementById('bkTableBody');
    tbody.innerHTML = filtered.length
      ? filtered.map(function (b) {
          var cust = DB.getById('users', b.userId);
          var veh = DB.getById('vehicles', b.vehicleId);
          var actions = '';
          if (b.status === 'pending') {
            actions += '<button type="button" class="btn btn-primary btn-sm" data-approve="' + UI.escapeHtml(b.id) + '">Approve</button> ';
            actions += '<button type="button" class="btn btn-danger btn-sm" data-reject="' + UI.escapeHtml(b.id) + '">Reject</button>';
          } else if (b.status === 'confirmed') {
            actions += '<a href="rentals.html?dispatch=' + encodeURIComponent(b.id) + '" class="btn btn-primary btn-sm">Dispatch</a> ';
            actions += '<button type="button" class="btn btn-danger btn-sm" data-cancel="' + UI.escapeHtml(b.id) + '">Cancel</button>';
          } else if (b.status === 'on-trip') {
            actions += '<a href="rentals.html?return=' + encodeURIComponent(b.id) + '" class="btn btn-secondary btn-sm">Return</a>';
          }
          return '<tr>' +
            '<td><strong>' + UI.escapeHtml(b.id) + '</strong></td>' +
            '<td>' + UI.escapeHtml(cust ? cust.name : b.userId) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(cust ? cust.phone : '') + '</span></td>' +
            '<td>' + UI.escapeHtml(veh ? veh.name : b.vehicleId) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(veh ? veh.registrationNo : '') + '</span></td>' +
            '<td class="text-xs">' + UI.formatDate(b.pickupDateTime) + ' &rarr; ' + UI.formatDate(b.returnDateTime) + '<br><strong>' + UI.escapeHtml(b.pickupHub) + '</strong></td>' +
            '<td><strong>' + UI.formatCurrency(b.total) + '</strong><br><span class="text-xs text-muted">' + b.days + 'd</span></td>' +
            '<td>' + UI.statusBadge(b.status) + '</td>' +
            '<td><div style="display:flex;gap:6px;flex-wrap:wrap;">' + actions + '</div></td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="7" class="text-muted" style="text-align:center;padding:24px;">No bookings found.</td></tr>';

    var appBtns = tbody.querySelectorAll('[data-approve]');
    for (var a = 0; a < appBtns.length; a++) {
      appBtns[a].addEventListener('click', function () {
        var id = this.getAttribute('data-approve');
        var bk = DB.getById('bookings', id);
        DB.update('bookings', id, { status: 'confirmed', adminNote: 'Approved by Admin.' });
        var veh = bk ? DB.getById('vehicles', bk.vehicleId) : null;
        if (veh && veh.status === 'available') DB.update('vehicles', veh.id, { status: 'booked' });
        DB.logActivity('Booking ' + id + ' approved', 'Admin', 'booking');
        UI.showToast('Booking ' + id + ' confirmed.', 'success');
        render();
      });
    }
    var rejBtns = tbody.querySelectorAll('[data-reject]');
    for (var r = 0; r < rejBtns.length; r++) {
      rejBtns[r].addEventListener('click', function () {
        var id = this.getAttribute('data-reject');
        var reason = window.prompt('Reason for rejecting ' + id + ':', 'Requested slot unavailable');
        if (reason === null) return;
        DB.update('bookings', id, { status: 'rejected', adminNote: reason || 'Rejected by Admin.' });
        DB.logActivity('Booking ' + id + ' rejected', 'Admin', 'booking');
        UI.showToast('Booking ' + id + ' rejected.', 'warning');
        render();
      });
    }
    var canBtns = tbody.querySelectorAll('[data-cancel]');
    for (var c = 0; c < canBtns.length; c++) {
      canBtns[c].addEventListener('click', function () {
        var id = this.getAttribute('data-cancel');
        if (!window.confirm('Cancel booking ' + id + '?')) return;
        var bk = DB.getById('bookings', id);
        DB.update('bookings', id, { status: 'cancelled', adminNote: 'Cancelled by Admin.' });
        if (bk) {
          var veh = DB.getById('vehicles', bk.vehicleId);
          if (veh && veh.status === 'booked') DB.update('vehicles', veh.id, { status: 'available' });
        }
        DB.logActivity('Booking ' + id + ' cancelled by Admin', 'Admin', 'booking');
        UI.showToast('Booking ' + id + ' cancelled.', 'info');
        render();
      });
    }
  }

  var wiCust = document.getElementById('wiCustomer');
  var wiVeh = document.getElementById('wiVehicle');
  var wiPick = document.getElementById('wiPickup');
  var wiRet = document.getElementById('wiReturn');
  var wiAvail = document.getElementById('wiAvailMsg');
  var wiSummary = document.getElementById('wiPriceSummary');

  function updateWalkinPreview() {
    var veh = DB.getById('vehicles', wiVeh.value);
    if (!veh) return;
    var avail = DB.checkVehicleAvailability(veh.id, wiPick.value, wiRet.value);
    var days = DB.calculateRentalDays(wiPick.value, wiRet.value);
    var pricing = DB.computeBookingPricing(veh, days, [], '');
    wiAvail.innerHTML = avail.available
      ? '<span class="badge badge-available">Available</span>'
      : '<span class="badge badge-maintenance">' + UI.escapeHtml(avail.reason) + '</span>';
    document.getElementById('saveWalkinBtn').disabled = !avail.available;
    wiSummary.innerHTML = 'Duration: <strong>' + pricing.days + 'd</strong> &bull; Total incl. 18% GST: <strong>' + UI.formatCurrency(pricing.total) + '</strong>';
  }

  document.getElementById('newWalkinBtn').addEventListener('click', function () {
    var users = DB.getAll('users').filter(function (u) { return u.role === 'user' && !u.blocked; });
    var vehicles = DB.getAll('vehicles').filter(function (v) { return v.status !== 'inactive'; });
    wiCust.innerHTML = users.map(function (u) { return '<option value="' + UI.escapeHtml(u.id) + '">' + UI.escapeHtml(u.name) + ' (' + UI.escapeHtml(u.id) + ')</option>'; }).join('');
    wiVeh.innerHTML = vehicles.map(function (v) { return '<option value="' + UI.escapeHtml(v.id) + '">' + UI.escapeHtml(v.name) + ' (' + UI.formatCurrency(v.pricePerDay) + '/d)</option>'; }).join('');
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function toVal(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    var todayStr = DB.todayDateStr();
    wiPick.min = todayStr;
    wiRet.min = todayStr;
    wiPick.value = todayStr;
    wiRet.value = toVal(new Date(Date.now() + 2 * 86400000));
    updateWalkinPreview();
    document.getElementById('walkinModal').hidden = false;
  });

  [wiVeh, wiPick, wiRet].forEach(function (el) { el.addEventListener('change', updateWalkinPreview); });

  document.getElementById('walkinForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var veh = DB.getById('vehicles', wiVeh.value);
    if (!veh) return;
    var days = DB.calculateRentalDays(wiPick.value, wiRet.value);
    var pricing = DB.computeBookingPricing(veh, days, [], '');
    var bkId = DB.nextId('bookings', 'BK-', 3);
    var payId = DB.nextId('payments', 'PAY-', 3);
    var todayStr = DB.todayDateStr();

    DB.insert('bookings', {
      id: bkId, userId: wiCust.value, vehicleId: veh.id,
      pickupDateTime: wiPick.value,
      returnDateTime: wiRet.value,
      pickupHub: document.getElementById('wiHub').value,
      extras: [], days: pricing.days, baseAmount: pricing.baseAmount, extrasAmount: 0, discount: 0,
      gst: pricing.gst, securityDeposit: pricing.securityDeposit, total: pricing.total,
      status: 'confirmed', createdAt: todayStr, adminNote: 'Walk-in booking created by Admin.',
    });
    DB.insert('payments', {
      id: payId, bookingId: bkId, userId: wiCust.value, amount: pricing.total,
      method: document.getElementById('wiMethod').value, status: 'paid',
      reference: 'WALKIN-' + Date.now().toString().slice(-5), date: todayStr,
    });
    if (veh.status === 'available') DB.update('vehicles', veh.id, { status: 'booked' });
    DB.logActivity('Walk-in booking ' + bkId + ' created', 'Admin', 'booking');
    UI.showToast('Walk-in booking ' + bkId + ' confirmed!', 'success');
    document.getElementById('walkinModal').hidden = true;
    render();
  });

  document.getElementById('closeWalkinBtn').addEventListener('click', function () { document.getElementById('walkinModal').hidden = true; });
  document.getElementById('cancelWalkinBtn').addEventListener('click', function () { document.getElementById('walkinModal').hidden = true; });
  searchEl.addEventListener('input', render);
  window.addEventListener('storage', render);
  render();
}
initAdminBookings();

