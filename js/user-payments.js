/**
 * FleetDrive — My Payments (js/user-payments.js)
 */
// Render customer payment history table
function initUserPaymentsPage() {
  var session = window.FleetAuth.requireUserSession();
  if (!session) return;

  window.FleetNav.renderUnifiedNav({ active: 'my-bookings' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var tbody = document.getElementById('myPaymentsBody');
  var myPayments = DB.getAll('payments')
    .filter(function (p) { return p.userId === session.id; })
    .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });

  if (myPayments.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-muted" style="text-align:center;padding:24px;">No payment records yet.</td></tr>';
    return;
  }

  tbody.innerHTML = myPayments.map(function (p) {
    var bk = DB.getById('bookings', p.bookingId);
    var veh = bk ? DB.getById('vehicles', bk.vehicleId) : null;
    return '<tr>' +
      '<td><strong>' + UI.escapeHtml(p.id) + '</strong></td>' +
      '<td><code>' + UI.escapeHtml(p.bookingId) + '</code></td>' +
      '<td>' + UI.escapeHtml(veh ? veh.name : '—') + '</td>' +
      '<td>' + UI.escapeHtml(p.method) + '</td>' +
      '<td><strong>' + UI.formatCurrency(p.amount) + '</strong></td>' +
      '<td>' + UI.formatDate(p.date) + '</td>' +
      '<td>' + UI.statusBadge(p.status) + '</td>' +
      '<td><a href="invoice.html?id=' + encodeURIComponent(p.bookingId) + '" class="btn btn-secondary btn-sm">Invoice</a></td>' +
    '</tr>';
  }).join('');
}
initUserPaymentsPage();

