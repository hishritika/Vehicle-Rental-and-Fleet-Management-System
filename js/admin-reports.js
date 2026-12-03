/**
 * FleetDrive — Admin Reports & Reset Demo Data (js/admin-reports.js)
 */
// Initialize admin reports and demo reset page
function initAdminReports() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'reports' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var fromEl = document.getElementById('repFrom');
  var toEl = document.getElementById('repTo');

  var now = new Date();
  fromEl.value = new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString().slice(0, 10);
  toEl.value = now.toISOString().slice(0, 10);

  function getFilteredBookings() {
    var fromMs = fromEl.value ? new Date(fromEl.value).getTime() : 0;
    var toMs = toEl.value ? new Date(toEl.value).getTime() + 86400000 : Infinity;
    return DB.getAll('bookings').filter(function (b) {
      if (b.status === 'cancelled' || b.status === 'rejected') return false;
      var t = new Date(b.createdAt).getTime();
      return t >= fromMs && t <= toMs;
    });
  }

  function render() {
    var bookings = getFilteredBookings();
    var vehicles = DB.getAll('vehicles');
    var maintenance = DB.getAll('maintenance');
    var vehMap = {};
    for (var i = 0; i < vehicles.length; i++) vehMap[vehicles[i].id] = vehicles[i];

    var cats = ['suv', 'sedan', 'hatchback', 'two-wheeler'];
    document.getElementById('repCatBody').innerHTML = cats.map(function (c) {
      var list = bookings.filter(function (b) { return vehMap[b.vehicleId] && vehMap[b.vehicleId].category === c; });
      var rev = 0;
      for (var rIdx = 0; rIdx < list.length; rIdx++) rev += Number(list[rIdx].total) || 0;
      return '<tr><td><strong>' + UI.escapeHtml(UI.categoryLabel(c)) + '</strong></td><td>' + list.length + '</td><td>' + UI.formatCurrency(rev) + '</td></tr>';
    }).join('');

    var hubs = ['Mathura Cantt', 'Mathura Junction', 'Highway Hub', 'Vrindavan Hub'];
    document.getElementById('repHubBody').innerHTML = hubs.map(function (h) {
      var list = bookings.filter(function (b) { return b.pickupHub === h; });
      var rev = 0;
      for (var hIdx = 0; hIdx < list.length; hIdx++) rev += Number(list[hIdx].total) || 0;
      return '<tr><td><strong>' + UI.escapeHtml(h) + '</strong></td><td>' + list.length + '</td><td>' + UI.formatCurrency(rev) + '</td></tr>';
    }).join('');

    var byVeh = {};
    for (var j = 0; j < bookings.length; j++) {
      var b = bookings[j];
      if (!byVeh[b.vehicleId]) byVeh[b.vehicleId] = { count: 0, rev: 0 };
      byVeh[b.vehicleId].count += 1;
      byVeh[b.vehicleId].rev += Number(b.total) || 0;
    }
    var top5 = Object.keys(byVeh).map(function (k) { return [k, byVeh[k]]; })
      .sort(function (a, b) { return b[1].count - a[1].count || b[1].rev - a[1].rev; }).slice(0, 5);

    document.getElementById('repTopVehBody').innerHTML = top5.length
      ? top5.map(function (pair) {
          var v = vehMap[pair[0]];
          return '<tr><td><strong>' + UI.escapeHtml(v ? v.name : pair[0]) + '</strong></td><td>' + pair[1].count + '</td><td>' + UI.formatCurrency(pair[1].rev) + '</td></tr>';
        }).join('')
      : '<tr><td colspan="3" class="text-muted">No bookings in selected range.</td></tr>';

    var maintCost = 0;
    var openMaint = 0;
    for (var mIdx = 0; mIdx < maintenance.length; mIdx++) {
      maintCost += Number(maintenance[mIdx].cost) || 0;
      if (maintenance[mIdx].status !== 'done') openMaint += 1;
    }
    var totalRevenue = 0;
    for (var bIdx = 0; bIdx < bookings.length; bIdx++) {
      totalRevenue += Number(bookings[bIdx].total) || 0;
    }
    document.getElementById('repMaintSummary').innerHTML =
      '<div class="attention-item"><span>Total Booking Revenue (Range)</span><strong>' + UI.formatCurrency(totalRevenue) + '</strong></div>' +
      '<div class="attention-item"><span>Total Maintenance Spend</span><strong>' + UI.formatCurrency(maintCost) + '</strong></div>' +
      '<div class="attention-item"><span>Open Service Logs</span><strong>' + openMaint + '</strong></div>' +
      '<div class="attention-item"><span>Active Fleet Size</span><strong>' + vehicles.filter(function (v) { return v.status !== 'inactive'; }).length + ' vehicles</strong></div>';
  }

  document.getElementById('printRepBtn').addEventListener('click', function () { window.print(); });
  document.getElementById('resetDemoBtn').addEventListener('click', function () {
    if (!window.confirm('Reset all localStorage demo data back to initial 45 vehicles & seed bookings?')) return;
    DB.resetAllData();
    UI.showToast('Demo data reset!', 'success');
    render();
  });

  fromEl.addEventListener('change', render);
  toEl.addEventListener('change', render);
  window.addEventListener('storage', render);
  render();
}
initAdminReports();

