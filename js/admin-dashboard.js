/**
 * FleetDrive — Admin Dashboard Controller (js/admin-dashboard.js)
 * Uses plain HTML/CSS progress bars (zero external chart libraries).
 */
// Initialize admin dashboard page
function initAdminDashboard() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'dashboard' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;

  function isSameDay(isoStr) {
    if (!isoStr) return false;
    var d = new Date(isoStr);
    var t = new Date();
    return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
  }

  function renderKpis(vehicles, bookings, payments) {
    var activeVehicles = vehicles.filter(function (v) { return v.status !== 'inactive'; });
    var todayStr = DB.todayDateStr();
    var endDate = new Date(Date.now() + 86400000);
    var endStr = endDate.getFullYear() + '-' + ((endDate.getMonth() + 1 < 10 ? '0' : '') + (endDate.getMonth() + 1)) + '-' + ((endDate.getDate() < 10 ? '0' : '') + endDate.getDate());

    var availNow = activeVehicles.filter(function (v) { return DB.checkVehicleAvailability(v.id, todayStr, endStr).available; }).length;
    var onTrip = activeVehicles.filter(function (v) { return v.status === 'on-trip'; }).length;
    var inMaint = activeVehicles.filter(function (v) { return v.status === 'maintenance'; }).length;
    var pendingCount = bookings.filter(function (b) { return b.status === 'pending'; }).length;
    var pickupsToday = bookings.filter(function (b) { return (b.status === 'pending' || b.status === 'confirmed') && isSameDay(b.pickupDateTime); }).length;
    var returnsToday = bookings.filter(function (b) { return b.status === 'on-trip' && isSameDay(b.returnDateTime); }).length;

    var now = new Date();
    var monthRev = 0;
    for (var pIdx = 0; pIdx < payments.length; pIdx++) {
      var p = payments[pIdx];
      if (p.status !== 'paid') continue;
      var pd = new Date(p.date);
      if (pd.getMonth() === now.getMonth() && pd.getFullYear() === now.getFullYear()) {
        monthRev += Number(p.amount) || 0;
      }
    }

    document.getElementById('kpiTotalVehicles').textContent = activeVehicles.length;
    document.getElementById('kpiAvailableNow').textContent = availNow;
    document.getElementById('kpiOnTrip').textContent = onTrip;
    document.getElementById('kpiMaintenance').textContent = inMaint;
    document.getElementById('kpiPending').textContent = pendingCount;
    document.getElementById('kpiPickupsToday').textContent = pickupsToday;
    document.getElementById('kpiReturnsToday').textContent = returnsToday;
    document.getElementById('kpiMonthRevenue').textContent = UI.formatCurrency(monthRev);
  }

  function renderAnalyticsBars(vehicles, bookings, payments) {
    var now = new Date();
    var months = [];
    var maxRev = 1;
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var total = 0;
      for (var k = 0; k < payments.length; k++) {
        var pay = payments[k];
        if (pay.status !== 'paid') continue;
        var pd = new Date(pay.date);
        if (pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear()) {
          total += Number(pay.amount) || 0;
        }
      }
      if (total > maxRev) maxRev = total;
      months.push({ label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), total: total });
    }

    document.getElementById('revenueBarsList').innerHTML = months.map(function (m) {
      var pct = Math.round((m.total / maxRev) * 100);
      return '<div><div class="progress-row-head"><span>' + UI.escapeHtml(m.label) + '</span><strong>' + UI.formatCurrency(m.total) + '</strong></div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div></div>';
    }).join('');

    var cats = ['suv', 'sedan', 'hatchback', 'two-wheeler'];
    var vehMap = {};
    for (var v = 0; v < vehicles.length; v++) vehMap[vehicles[v].id] = vehicles[v];

    document.getElementById('categoryBarsList').innerHTML = cats.map(function (c) {
      var inCat = vehicles.filter(function (x) { return x.category === c && x.status !== 'inactive'; });
      var busy = inCat.filter(function (x) { return x.status === 'on-trip' || x.status === 'booked'; }).length;
      var utilPct = inCat.length ? Math.round((busy / inCat.length) * 100) : 0;
      var bkCount = bookings.filter(function (b) { return vehMap[b.vehicleId] && vehMap[b.vehicleId].category === c && b.status !== 'cancelled'; }).length;
      return '<div><div class="progress-row-head"><span>' + UI.escapeHtml(UI.categoryLabel(c)) + ' (' + bkCount + ' bookings)</span><strong>' + utilPct + '% active</strong></div>' +
        '<div class="progress-track"><div class="progress-fill progress-fill-blue" style="width:' + utilPct + '%;"></div></div></div>';
    }).join('');
  }

  function renderAttentionLists(vehicles, bookings, users) {
    var pending = bookings.filter(function (b) { return b.status === 'pending'; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
    var pendingEl = document.getElementById('pendingBookingsList');

    pendingEl.innerHTML = pending.length
      ? pending.map(function (b) {
          var veh = DB.getById('vehicles', b.vehicleId);
          var cust = DB.getById('users', b.userId);
          return '<div class="attention-item">' +
            '<div><strong>' + UI.escapeHtml(b.id) + '</strong> &bull; ' + UI.escapeHtml(cust ? cust.name : b.userId) + '<br>' +
            '<span class="text-xs text-muted">' + UI.escapeHtml(veh ? veh.name : b.vehicleId) + ' &bull; ' + UI.formatDate(b.pickupDateTime) + ' (' + UI.formatCurrency(b.total) + ')</span></div>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-approve="' + UI.escapeHtml(b.id) + '">Approve</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-reject="' + UI.escapeHtml(b.id) + '">Reject</button>' +
            '</div>' +
          '</div>';
        }).join('')
      : '<div class="text-sm text-muted">No pending booking requests.</div>';

    var overdue = bookings.filter(function (b) { return b.status === 'on-trip' && String(b.returnDateTime || '').slice(0, 10) < DB.todayDateStr(); });
    document.getElementById('overdueReturnsList').innerHTML = overdue.length
      ? overdue.map(function (b) {
          var veh = DB.getById('vehicles', b.vehicleId);
          var cust = DB.getById('users', b.userId);
          return '<div class="attention-item"><div><strong>' + UI.escapeHtml(b.id) + '</strong> &bull; ' + UI.escapeHtml(veh ? veh.name : b.vehicleId) + '<br>' +
            '<span class="text-xs text-muted">' + UI.escapeHtml(cust ? cust.name : '') + ' &bull; Due ' + UI.formatDate(b.returnDateTime) + '</span></div>' +
            '<a href="rentals.html" class="btn btn-secondary btn-sm">Check-in</a></div>';
        }).join('')
      : '<div class="text-sm text-muted">No overdue returns.</div>';

    var cutoff = Date.now() + 15 * 86400000;
    var dueAlerts = [];
    for (var i = 0; i < vehicles.length; i++) {
      var v = vehicles[i];
      if (v.insuranceExpiry && new Date(v.insuranceExpiry).getTime() <= cutoff) dueAlerts.push({ name: v.name, kind: 'Insurance', date: v.insuranceExpiry });
      if (v.pucExpiry && new Date(v.pucExpiry).getTime() <= cutoff) dueAlerts.push({ name: v.name, kind: 'PUC', date: v.pucExpiry });
      if (v.nextServiceDueDate && new Date(v.nextServiceDueDate).getTime() <= cutoff) dueAlerts.push({ name: v.name, kind: 'Service', date: v.nextServiceDueDate });
    }
    document.getElementById('dueComplianceList').innerHTML = dueAlerts.length
      ? dueAlerts.slice(0, 5).map(function (a) {
          return '<div class="attention-item"><div><strong>' + UI.escapeHtml(a.name) + '</strong><br><span class="text-xs text-muted">' + a.kind + ' due ' + UI.formatDate(a.date) + '</span></div><span class="badge badge-pending">' + a.kind + '</span></div>';
        }).join('')
      : '<div class="text-sm text-muted">All vehicles compliant for the next 15 days.</div>';

    var kycPending = users.filter(function (u) { return u.role === 'user' && u.kycStatus === 'pending'; });
    var kycEl = document.getElementById('pendingKycList');
    kycEl.innerHTML = kycPending.length
      ? kycPending.map(function (u) {
          return '<div class="attention-item"><div><strong>' + UI.escapeHtml(u.name) + '</strong><br><span class="text-xs text-muted">DL: <code>' + UI.escapeHtml(u.dlNumber || 'Not submitted') + '</code></span></div>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-verify-kyc="' + UI.escapeHtml(u.id) + '">Verify KYC</button></div>';
        }).join('')
      : '<div class="text-sm text-muted">All customer KYC profiles verified.</div>';

    var appBtns = pendingEl.querySelectorAll('[data-approve]');
    for (var a = 0; a < appBtns.length; a++) {
      appBtns[a].addEventListener('click', function () {
        var id = this.getAttribute('data-approve');
        var bk = DB.getById('bookings', id);
        if (!bk) return;
        DB.update('bookings', id, { status: 'confirmed', adminNote: 'Approved by Admin.' });
        var veh = DB.getById('vehicles', bk.vehicleId);
        if (veh && veh.status === 'available') DB.update('vehicles', veh.id, { status: 'booked' });
        DB.logActivity('Booking ' + id + ' approved by ' + (session ? session.name : 'Admin'), 'Admin', 'booking');
        UI.showToast('Booking ' + id + ' approved!', 'success');
        renderAll();
      });
    }

    var rejBtns = pendingEl.querySelectorAll('[data-reject]');
    for (var r = 0; r < rejBtns.length; r++) {
      rejBtns[r].addEventListener('click', function () {
        var id = this.getAttribute('data-reject');
        var reason = window.prompt('Enter rejection reason for ' + id + ':', 'Vehicle unavailable for requested slot');
        if (reason === null) return;
        DB.update('bookings', id, { status: 'rejected', adminNote: reason || 'Rejected by admin.' });
        DB.logActivity('Booking ' + id + ' rejected', 'Admin', 'booking');
        UI.showToast('Booking ' + id + ' rejected.', 'warning');
        renderAll();
      });
    }

    var kycBtns = kycEl.querySelectorAll('[data-verify-kyc]');
    for (var k = 0; k < kycBtns.length; k++) {
      kycBtns[k].addEventListener('click', function () {
        var uid = this.getAttribute('data-verify-kyc');
        var u = DB.getById('users', uid);
        DB.update('users', uid, { kycStatus: 'verified' });
        DB.logActivity('KYC verified for ' + (u ? u.name : uid), 'Admin', 'user');
        UI.showToast('KYC verified!', 'success');
        renderAll();
      });
    }
  }

  function renderActivityFeed() {
    var feed = DB.getAll('activity').slice(0, 10);
    document.getElementById('activityFeedList').innerHTML = feed.length
      ? feed.map(function (a) {
          return '<div class="attention-item"><span>' + UI.escapeHtml(a.message) + '</span><span class="text-xs text-muted">' + UI.formatDate(a.timestamp) + '</span></div>';
        }).join('')
      : '<div class="text-sm text-muted">No activity recorded yet.</div>';
  }

  function renderAll() {
    var vehicles = DB.getAll('vehicles');
    var bookings = DB.getAll('bookings');
    var users = DB.getAll('users');
    var payments = DB.getAll('payments');
    renderKpis(vehicles, bookings, payments);
    renderAnalyticsBars(vehicles, bookings, payments);
    renderAttentionLists(vehicles, bookings, users);
    renderActivityFeed();
  }

  window.addEventListener('storage', renderAll);
  renderAll();
}
initAdminDashboard();

