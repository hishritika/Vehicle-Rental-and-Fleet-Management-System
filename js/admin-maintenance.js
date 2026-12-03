/**
 * FleetDrive — Admin Maintenance & Service Logs (js/admin-maintenance.js)
 */
// Initialize admin maintenance logs page
function initAdminMaintenance() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'maintenance' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var searchEl = document.getElementById('mtSearch');
  var statusEl = document.getElementById('mtStatusFilter');
  var typeEl = document.getElementById('mtTypeFilter');

  function render() {
    var logs = DB.getAll('maintenance');
    var openLogs = logs.filter(function (m) { return m.status !== 'done'; });
    var doneLogs = logs.filter(function (m) { return m.status === 'done'; });
    var now = new Date();
    var monthCost = 0;
    var totalCost = 0;
    for (var mIdx = 0; mIdx < logs.length; mIdx++) {
      var mItem = logs[mIdx];
      var c = Number(mItem.cost) || 0;
      totalCost += c;
      var d = new Date(mItem.date);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
        monthCost += c;
      }
    }

    document.getElementById('mtOpenCount').textContent = openLogs.length;
    document.getElementById('mtDoneCount').textContent = doneLogs.length;
    document.getElementById('mtMonthCost').textContent = UI.formatCurrency(monthCost);
    document.getElementById('mtTotalCost').textContent = UI.formatCurrency(totalCost);

    var q = searchEl.value.trim().toLowerCase();
    var filtered = logs.filter(function (m) {
      if (statusEl.value && m.status !== statusEl.value) return false;
      if (typeEl.value && m.type !== typeEl.value) return false;
      if (q) {
        var veh = DB.getById('vehicles', m.vehicleId);
        if ((m.id + ' ' + (veh ? veh.name : '') + ' ' + m.serviceCenter + ' ' + m.description).toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });

    var tbody = document.getElementById('mtTableBody');
    tbody.innerHTML = filtered.length
      ? filtered.map(function (m) {
          var veh = DB.getById('vehicles', m.vehicleId);
          return '<tr>' +
            '<td><strong>' + UI.escapeHtml(m.id) + '</strong></td>' +
            '<td>' + UI.escapeHtml(veh ? veh.name : m.vehicleId) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(veh ? veh.registrationNo : '') + '</span></td>' +
            '<td>' + UI.escapeHtml(m.type) + '</td>' +
            '<td class="text-xs">' + UI.escapeHtml(m.serviceCenter) + '</td>' +
            '<td class="text-xs">' + UI.formatDate(m.date) + '</td>' +
            '<td><strong>' + UI.formatCurrency(m.cost) + '</strong></td>' +
            '<td class="text-xs">' + UI.escapeHtml(m.description) + '</td>' +
            '<td>' + UI.statusBadge(m.status) + '</td>' +
            '<td>' + (m.status !== 'done'
              ? '<button type="button" class="btn btn-primary btn-sm" data-done="' + UI.escapeHtml(m.id) + '">Mark Done</button>'
              : '<span class="text-xs text-muted">Closed</span>') + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No maintenance records found.</td></tr>';

    var btns = tbody.querySelectorAll('[data-done]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var id = this.getAttribute('data-done');
        var m = DB.getById('maintenance', id);
        DB.update('maintenance', id, { status: 'done' });
        if (m) DB.update('vehicles', m.vehicleId, { status: 'available' });
        DB.logActivity('Maintenance ' + id + ' completed; vehicle back to Available', 'Admin', 'maintenance');
        UI.showToast('Maintenance ' + id + ' done! Vehicle is now Available.', 'success');
        render();
      });
    }
  }

  document.getElementById('scheduleMaintBtn').addEventListener('click', function () {
    var vehs = DB.getAll('vehicles').filter(function (v) { return v.status !== 'inactive' && v.status !== 'on-trip'; });
    document.getElementById('mtVehicle').innerHTML = vehs.map(function (v) {
      return '<option value="' + UI.escapeHtml(v.id) + '">' + UI.escapeHtml(v.name) + ' (' + UI.escapeHtml(v.registrationNo) + ')</option>';
    }).join('');
    document.getElementById('mtDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('mtModal').hidden = false;
  });

  document.getElementById('mtForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var vehicleId = document.getElementById('mtVehicle').value;
    var veh = DB.getById('vehicles', vehicleId);
    var id = DB.nextId('maintenance', 'MT-', 3);
    DB.insert('maintenance', {
      id: id, vehicleId: vehicleId, type: document.getElementById('mtType').value,
      serviceCenter: document.getElementById('mtCenter').value.trim(),
      date: document.getElementById('mtDate').value,
      cost: Number(document.getElementById('mtCost').value) || 0,
      description: document.getElementById('mtDesc').value.trim(), status: 'in-progress',
    });
    DB.update('vehicles', vehicleId, { status: 'maintenance' });
    DB.logActivity((veh ? veh.name : vehicleId) + ' sent to maintenance (' + id + ')', 'Admin', 'maintenance');
    UI.showToast('Vehicle sent to maintenance (' + id + ').', 'warning');
    document.getElementById('mtModal').hidden = true;
    e.target.reset();
    render();
  });

  document.getElementById('closeMtBtn').addEventListener('click', function () { document.getElementById('mtModal').hidden = true; });
  document.getElementById('cancelMtBtn').addEventListener('click', function () { document.getElementById('mtModal').hidden = true; });
  [searchEl, statusEl, typeEl].forEach(function (el) { el.addEventListener('input', render); });
  window.addEventListener('storage', render);
  render();
}
initAdminMaintenance();

