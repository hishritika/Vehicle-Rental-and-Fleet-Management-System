/**
 * FleetDrive — Printable Tax Invoice Page (js/invoice.js)
 */
// Render printable tax invoice
function initInvoicePage() {
  window.FleetNav.renderUnifiedNav({ active: 'my-bookings' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var params = new URLSearchParams(window.location.search);
  var bookingId = params.get('id');
  var bookings = DB.getAll('bookings');
  var booking = (bookingId && DB.getById('bookings', bookingId)) || bookings[0];
  var container = document.getElementById('invoiceContainer');

  if (!booking) {
    container.innerHTML = '<p class="text-muted">Booking not found.</p>';
    return;
  }

  var vehicle = DB.getById('vehicles', booking.vehicleId);
  var user = DB.getById('users', booking.userId);
  var payments = DB.getAll('payments');
  var payment = null;
  for (var i = 0; i < payments.length; i++) {
    if (payments[i].bookingId === booking.id) { payment = payments[i]; break; }
  }

  document.title = 'Invoice ' + booking.id + ' — FleetDrive';

  container.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px;padding-bottom:16px;border-bottom:1px solid #E4E8EE;">' +
      '<div>' +
        '<img src="../images/brand/logo.svg" alt="FleetDrive" style="height:34px;margin-bottom:8px;">' +
        '<div class="text-xs text-muted">FleetDrive Mobility Pvt. Ltd. &bull; Mathura Cantt, UP 281001</div>' +
      '</div>' +
      '<div style="text-align:right;">' +
        '<div style="font-weight:700;font-size:20px;">INVOICE #' + UI.escapeHtml(booking.id) + '</div>' +
        '<div class="text-xs text-muted">Issued: ' + UI.formatDate(booking.createdAt) + '</div>' +
        '<div style="margin-top:6px;">' + UI.statusBadge(booking.status) + '</div>' +
      '</div>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin:18px 0;font-size:14px;">' +
      '<div><div class="text-xs text-muted">BILLED TO</div><strong>' + UI.escapeHtml(user ? user.name : 'Customer') + '</strong><br>' +
        UI.escapeHtml(user ? user.email : '') + '<br>' + UI.escapeHtml(user ? user.phone : '') + '<br>DL: <code>' + UI.escapeHtml(user && user.dlNumber ? user.dlNumber : '—') + '</code></div>' +
      '<div><div class="text-xs text-muted">TRIP DETAILS</div><strong>' + UI.escapeHtml(vehicle ? vehicle.name : booking.vehicleId) + '</strong> (' + UI.escapeHtml(vehicle ? vehicle.registrationNo : '') + ')<br>' +
        'Hub: ' + UI.escapeHtml(booking.pickupHub) + '<br>Pickup: ' + UI.formatDate(booking.pickupDateTime) + '<br>Return: ' + UI.formatDate(booking.returnDateTime) + '</div>' +
    '</div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Description</th><th style="text-align:right;">Amount</th></tr></thead><tbody>' +
      '<tr><td>Base Rental (' + booking.days + ' day(s))</td><td style="text-align:right;">' + UI.formatCurrency(booking.baseAmount) + '</td></tr>' +
      (booking.extrasAmount > 0 ? '<tr><td>Optional Extras</td><td style="text-align:right;">' + UI.formatCurrency(booking.extrasAmount) + '</td></tr>' : '') +
      (booking.discount > 0 ? '<tr><td>Promo Discount</td><td style="text-align:right;">-' + UI.formatCurrency(booking.discount) + '</td></tr>' : '') +
      '<tr><td>GST (18%)</td><td style="text-align:right;">' + UI.formatCurrency(booking.gst) + '</td></tr>' +
      '<tr><td><strong>Total Rental Amount</strong></td><td style="text-align:right;"><strong>' + UI.formatCurrency(booking.total) + '</strong></td></tr>' +
      '<tr><td class="text-muted">Refundable Security Deposit (at pickup)</td><td style="text-align:right;">' + UI.formatCurrency(booking.securityDeposit) + '</td></tr>' +
    '</tbody></table></div>' +
    '<div class="text-xs text-muted" style="margin-top:16px;">Payment Method: <strong>' + UI.escapeHtml(payment ? payment.method : '—') + '</strong> &bull; Ref: <code>' + UI.escapeHtml(payment ? payment.reference : '—') + '</code></div>';

  document.getElementById('printInvoiceBtn').addEventListener('click', function () {
    window.print();
  });
}
initInvoicePage();

