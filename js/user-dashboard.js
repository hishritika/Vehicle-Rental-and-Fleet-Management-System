/**
 * FleetDrive — My Bookings Dashboard (js/user-dashboard.js)
 */
// Initialize customer bookings dashboard
function initUserDashboard() {
  var session = window.FleetAuth.requireUserSession();
  if (!session) return;

  window.FleetNav.renderUnifiedNav({ active: 'my-bookings' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  document.getElementById('dashGreeting').textContent = 'Welcome, ' + session.name.split(' ')[0];

  var activeTab = 'upcoming';
  var TAB_STATUSES = {
    upcoming: ['pending', 'confirmed'],
    active: ['on-trip'],
    completed: ['completed'],
    cancelled: ['cancelled', 'rejected'],
  };

  function renderTimeline(status) {
    if (status === 'cancelled' || status === 'rejected') {
      return '<div class="booking-timeline"><span class="badge badge-' + status + '">' + (status === 'rejected' ? 'Rejected by Admin' : 'Cancelled') + '</span></div>';
    }
    var steps = [
      { key: 'pending', label: 'Requested' },
      { key: 'confirmed', label: 'Confirmed' },
      { key: 'on-trip', label: 'On Trip' },
      { key: 'completed', label: 'Completed' },
    ];
    var order = steps.map(function (s) { return s.key; });
    var currentIdx = order.indexOf(status);

    return '<div class="booking-timeline">' +
      steps.map(function (st, idx) {
        var cls = idx < currentIdx ? 'is-done' : (idx === currentIdx ? 'is-current' : '');
        return '<span class="timeline-step ' + cls + '"><span class="timeline-dot"></span><span>' + st.label + '</span></span>' +
          (idx < steps.length - 1 ? '<span style="color:#CBD5E1;">&rarr;</span>' : '');
      }).join('') +
    '</div>';
  }

  function renderDashboard() {
    var myBookings = DB.getAll('bookings')
      .filter(function (b) { return b.userId === session.id; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });

    var upcomingActive = myBookings.filter(function (b) { return b.status === 'pending' || b.status === 'confirmed' || b.status === 'on-trip'; }).length;
    var totalSpent = 0;
    for (var sIdx = 0; sIdx < myBookings.length; sIdx++) {
      if (myBookings[sIdx].status !== 'cancelled' && myBookings[sIdx].status !== 'rejected') {
        totalSpent += Number(myBookings[sIdx].total) || 0;
      }
    }

    document.getElementById('statUpcoming').textContent = upcomingActive;
    document.getElementById('statTotal').textContent = myBookings.length;
    document.getElementById('statSpent').textContent = UI.formatCurrency(totalSpent);

    var allowed = TAB_STATUSES[activeTab] || [];
    var list = myBookings.filter(function (b) { return allowed.indexOf(b.status) !== -1; });
    var mount = document.getElementById('bookingsList');

    if (list.length === 0) {
      mount.innerHTML = '<div class="empty-state"><h4>No bookings in this tab</h4><a href="../vehicles.html" class="btn btn-primary btn-sm" style="margin-top:12px;">Browse Vehicles</a></div>';
      return;
    }

    mount.innerHTML = list.map(function (b) {
      var veh = DB.getById('vehicles', b.vehicleId);
      var fb = UI.getVehiclePlaceholderSvg(veh ? veh.category : 'sedan');
      var canCancel = b.status === 'pending' || b.status === 'confirmed';

      return '<article class="booking-card">' +
        '<div class="vehicle-media" style="border-radius:8px;">' +
          '<img src="../' + UI.escapeHtml(veh ? veh.image : '') + '" alt="' + UI.escapeHtml(veh ? veh.name : 'Vehicle') + '" width="400" height="225" onerror="this.onerror=null;this.src=\'' + fb + '\'">' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">' +
            '<div><div style="display:flex;align-items:center;gap:8px;"><strong>' + UI.escapeHtml(b.id) + '</strong>' + UI.statusBadge(b.status) + '</div>' +
              '<h4 style="margin-top:4px;">' + UI.escapeHtml(veh ? veh.name : b.vehicleId) + '</h4>' +
              '<div class="text-xs text-muted">' + UI.escapeHtml(b.pickupHub) + ' &bull; ' + b.days + ' day(s)</div>' +
            '</div>' +
            '<div style="text-align:right;"><div style="font-size:18px;font-weight:700;">' + UI.formatCurrency(b.total) + '</div><div class="text-xs text-muted">Deposit: ' + UI.formatCurrency(b.securityDeposit) + '</div></div>' +
          '</div>' +
          '<div class="text-sm text-muted"><strong>Pickup:</strong> ' + UI.formatDate(b.pickupDateTime) + ' &bull; <strong>Return:</strong> ' + UI.formatDate(b.returnDateTime) + '</div>' +
          renderTimeline(b.status) +
          (b.adminNote ? '<div class="demo-hint-box" style="margin-top:4px;"><strong>Admin Note:</strong> ' + UI.escapeHtml(b.adminNote) + '</div>' : '') +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">' +
            '<a href="invoice.html?id=' + encodeURIComponent(b.id) + '" class="btn btn-secondary btn-sm">View / Print Invoice</a>' +
            '<a href="../vehicle.html?id=' + encodeURIComponent(b.vehicleId) + '" class="btn btn-ghost btn-sm">View Vehicle</a>' +
            (canCancel ? '<button type="button" class="btn btn-danger btn-sm" data-cancel="' + UI.escapeHtml(b.id) + '">Cancel Booking</button>' : '') +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    var cancelBtns = mount.querySelectorAll('[data-cancel]');
    for (var i = 0; i < cancelBtns.length; i++) {
      cancelBtns[i].addEventListener('click', function () {
        var id = this.getAttribute('data-cancel');
        var bk = DB.getById('bookings', id);
        if (!bk) return;
        if (!window.confirm('Cancel booking ' + id + '?')) return;
        DB.update('bookings', id, { status: 'cancelled', adminNote: 'Cancelled by customer.' });
        var veh = DB.getById('vehicles', bk.vehicleId);
        if (veh && veh.status === 'booked') DB.update('vehicles', veh.id, { status: 'available' });
        DB.logActivity('Booking ' + id + ' cancelled by ' + session.name, session.name, 'booking');
        UI.showToast('Booking ' + id + ' cancelled.', 'info');
        renderDashboard();
      });
    }
  }

  var tabBtns = document.querySelectorAll('#bookingTabs .tab-pill');
  for (var t = 0; t < tabBtns.length; t++) {
    tabBtns[t].addEventListener('click', function () {
      for (var k = 0; k < tabBtns.length; k++) tabBtns[k].classList.remove('is-active');
      this.classList.add('is-active');
      activeTab = this.getAttribute('data-tab');
      renderDashboard();
    });
  }

  window.addEventListener('storage', renderDashboard);
  renderDashboard();
}
initUserDashboard();

