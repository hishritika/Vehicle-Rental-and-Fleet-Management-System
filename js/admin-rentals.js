/**
 * FleetDrive — Admin Rentals (Dispatch & Return) (js/admin-rentals.js)
 */
// Initialize admin rentals (dispatch and return) page
function initAdminRentals() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'rentals' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var activeBookingIdForCheckout = null;
  var activeRentalIdForCheckin = null;

  function render() {
    var bookings = DB.getAll('bookings');
    var rentals = DB.getAll('rentals');
    var todayStr = DB.todayDateStr();
    var confirmed = bookings.filter(function (b) { return b.status === 'confirmed'; });
    var onTrip = bookings.filter(function (b) { return b.status === 'on-trip'; });
    var overdue = onTrip.filter(function (b) { return String(b.returnDateTime || '').slice(0, 10) < todayStr; });
    var depositsHeld = 0;
    for (var dIdx = 0; dIdx < onTrip.length; dIdx++) {
      depositsHeld += Number(onTrip[dIdx].securityDeposit) || 0;
    }

    document.getElementById('rnReadyCount').textContent = confirmed.length;
    document.getElementById('rnActiveCount').textContent = onTrip.length;
    document.getElementById('rnOverdueCount').textContent = overdue.length;
    document.getElementById('rnDepositsHeld').textContent = UI.formatCurrency(depositsHeld);

    var readyBody = document.getElementById('readyDispatchBody');
    readyBody.innerHTML = confirmed.length
      ? confirmed.map(function (b) {
          var cust = DB.getById('users', b.userId);
          var veh = DB.getById('vehicles', b.vehicleId);
          return '<tr><td><strong>' + UI.escapeHtml(b.id) + '</strong></td><td>' + UI.escapeHtml(cust ? cust.name : b.userId) + '</td>' +
            '<td>' + UI.escapeHtml(veh ? veh.name : b.vehicleId) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(veh ? veh.registrationNo : '') + '</span></td>' +
            '<td class="text-xs">' + UI.escapeHtml(b.pickupHub) + '<br>' + UI.formatDate(b.pickupDateTime) + '</td>' +
            '<td>' + UI.formatCurrency(b.securityDeposit) + '</td>' +
            '<td><button type="button" class="btn btn-primary btn-sm" data-checkout="' + UI.escapeHtml(b.id) + '">Check-Out</button></td></tr>';
        }).join('')
      : '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:20px;">No confirmed bookings waiting for dispatch.</td></tr>';

    var activeBody = document.getElementById('activeRentalsBody');
    activeBody.innerHTML = onTrip.length
      ? onTrip.map(function (b) {
          var r = null;
          for (var i = 0; i < rentals.length; i++) { if (rentals[i].bookingId === b.id) { r = rentals[i]; break; } }
          var cust = DB.getById('users', b.userId);
          var veh = DB.getById('vehicles', b.vehicleId);
          var isOverdue = String(b.returnDateTime || '').slice(0, 10) < todayStr;
          return '<tr><td><strong>' + UI.escapeHtml(r ? r.id : '—') + '</strong></td><td><code>' + UI.escapeHtml(b.id) + '</code></td>' +
            '<td>' + UI.escapeHtml(cust ? cust.name : b.userId) + '<br><span class="text-xs text-muted">' + UI.escapeHtml(veh ? veh.name : '') + '</span></td>' +
            '<td class="text-xs">' + (r ? r.checkoutOdometer : 0).toLocaleString('en-IN') + ' km &bull; ' + UI.escapeHtml(r ? r.checkoutFuel : '100%') + '</td>' +
            '<td class="text-xs">' + UI.formatDate(b.returnDateTime) + '</td>' +
            '<td>' + UI.statusBadge(isOverdue ? 'overdue' : 'on-trip') + '</td>' +
            '<td><button type="button" class="btn btn-secondary btn-sm" data-checkin="' + UI.escapeHtml(r ? r.id : '') + '" data-bk="' + UI.escapeHtml(b.id) + '">Check-In</button></td></tr>';
        }).join('')
      : '<tr><td colspan="7" class="text-muted" style="text-align:center;padding:20px;">No active trips on road.</td></tr>';

    document.getElementById('completedRentalsBody').innerHTML = rentals.filter(function (r) { return r.returnTime; }).slice(0, 12).map(function (r) {
      var bk = DB.getById('bookings', r.bookingId);
      var veh = bk ? DB.getById('vehicles', bk.vehicleId) : null;
      return '<tr><td><strong>' + UI.escapeHtml(r.id) + '</strong></td><td><code>' + UI.escapeHtml(r.bookingId) + '</code></td>' +
        '<td>' + UI.escapeHtml(veh ? veh.name : '—') + '</td>' +
        '<td class="text-xs">' + (r.checkoutOdometer || 0).toLocaleString('en-IN') + ' &rarr; ' + (r.returnOdometer || 0).toLocaleString('en-IN') + ' km</td>' +
        '<td>' + UI.formatCurrency(r.lateFee || 0) + '</td><td>' + UI.formatCurrency(r.depositRefund || 0) + '</td>' +
        '<td class="text-xs">' + UI.escapeHtml(r.handledBy || '—') + '</td></tr>';
    }).join('');

    var coBtns = readyBody.querySelectorAll('[data-checkout]');
    for (var i = 0; i < coBtns.length; i++) {
      coBtns[i].addEventListener('click', function () { openCheckout(this.getAttribute('data-checkout')); });
    }
    var ciBtns = activeBody.querySelectorAll('[data-checkin]');
    for (var j = 0; j < ciBtns.length; j++) {
      ciBtns[j].addEventListener('click', function () { openCheckin(this.getAttribute('data-checkin'), this.getAttribute('data-bk')); });
    }
  }

  function openCheckout(bookingId) {
    var bk = DB.getById('bookings', bookingId);
    if (!bk) return;
    var veh = DB.getById('vehicles', bk.vehicleId);
    var cust = DB.getById('users', bk.userId);
    activeBookingIdForCheckout = bookingId;
    document.getElementById('coSummary').textContent = bk.id + ' — ' + (cust ? cust.name : '') + ' • ' + (veh ? veh.name : '');
    document.getElementById('coOdo').value = veh ? veh.odometerKm : 0;
    document.getElementById('checkoutModal').hidden = false;
  }

  function openCheckin(rentalId, bookingId) {
    var bk = DB.getById('bookings', bookingId);
    if (!bk) return;
    var rental = rentalId ? DB.getById('rentals', rentalId) : null;
    var veh = DB.getById('vehicles', bk.vehicleId);
    activeRentalIdForCheckin = rental ? rental.id : null;
    document.getElementById('checkinForm').dataset.bookingId = bookingId;

    var todayStr = DB.todayDateStr();
    var dueStr = String(bk.returnDateTime || '').slice(0, 10);
    var extraDays = todayStr > dueStr ? DB.daysBetween(dueStr, todayStr) : 0;
    var perDayRate = (veh && veh.category === 'two-wheeler') ? 200 : 500;
    var lateFee = extraDays * perDayRate;
    var refund = Math.max(0, (Number(bk.securityDeposit) || 0) - lateFee);

    document.getElementById('ciSummary').textContent = bk.id + ' — ' + (veh ? veh.name : '') + ' • Due ' + UI.formatDate(dueStr) + (extraDays > 0 ? ' (' + extraDays + ' day(s) late)' : ' (On time)');
    document.getElementById('ciOdo').value = (rental ? rental.checkoutOdometer : (veh ? veh.odometerKm : 0)) + 120;
    document.getElementById('ciLateFee').value = lateFee;
    document.getElementById('ciRefund').value = refund;
    document.getElementById('ciDamage').value = 'None';
    document.getElementById('checkinModal').hidden = false;
  }

  document.getElementById('checkoutForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var bk = DB.getById('bookings', activeBookingIdForCheckout);
    if (!bk) return;
    var odo = Number(document.getElementById('coOdo').value);
    var rnId = DB.nextId('rentals', 'RN-', 3);
    DB.insert('rentals', {
      id: rnId, bookingId: bk.id, checkoutOdometer: odo, checkoutFuel: document.getElementById('coFuel').value,
      checkoutTime: new Date().toISOString(), returnOdometer: null, returnFuel: null, returnTime: null,
      damageNotes: document.getElementById('coNotes').value.trim(), lateFee: 0, depositRefund: 0,
      handledBy: document.getElementById('coOfficer').value.trim(),
    });
    DB.update('bookings', bk.id, { status: 'on-trip', adminNote: 'Dispatched (' + rnId + ').' });
    DB.update('vehicles', bk.vehicleId, { status: 'on-trip', odometerKm: odo });
    DB.logActivity('Dispatched ' + bk.id + ' (' + rnId + ')', 'Admin', 'rental');
    UI.showToast('Vehicle dispatched! Rental ' + rnId + ' active.', 'success');
    document.getElementById('checkoutModal').hidden = true;
    render();
  });

  document.getElementById('checkinForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var bk = DB.getById('bookings', e.target.dataset.bookingId);
    if (!bk) return;
    var returnOdo = Number(document.getElementById('ciOdo').value);
    var lateFee = Number(document.getElementById('ciLateFee').value) || 0;
    var refund = Number(document.getElementById('ciRefund').value) || 0;
    var nowIso = new Date().toISOString();

    if (activeRentalIdForCheckin) {
      DB.update('rentals', activeRentalIdForCheckin, {
        returnOdometer: returnOdo, returnFuel: document.getElementById('ciFuel').value,
        returnTime: nowIso, damageNotes: document.getElementById('ciDamage').value.trim() || 'None',
        lateFee: lateFee, depositRefund: refund,
      });
    }
    if (lateFee > 0) {
      DB.insert('payments', {
        id: DB.nextId('payments', 'PAY-', 3), bookingId: bk.id, userId: bk.userId,
        amount: lateFee, method: 'Cash', status: 'paid', reference: 'LATE-' + bk.id, date: nowIso,
      });
    }
    DB.update('bookings', bk.id, { status: 'completed', adminNote: 'Returned. Late fee: ' + UI.formatCurrency(lateFee) + ', Refund: ' + UI.formatCurrency(refund) });
    DB.update('vehicles', bk.vehicleId, { status: 'available', odometerKm: returnOdo });
    DB.logActivity('Returned ' + bk.id + ' — vehicle back to Available', 'Admin', 'rental');
    UI.showToast('Return completed for ' + bk.id + '!', 'success');
    document.getElementById('checkinModal').hidden = true;
    render();
  });

  document.getElementById('closeCoBtn').addEventListener('click', function () { document.getElementById('checkoutModal').hidden = true; });
  document.getElementById('cancelCoBtn').addEventListener('click', function () { document.getElementById('checkoutModal').hidden = true; });
  document.getElementById('closeCiBtn').addEventListener('click', function () { document.getElementById('checkinModal').hidden = true; });
  document.getElementById('cancelCiBtn').addEventListener('click', function () { document.getElementById('checkinModal').hidden = true; });

  render();
  var p = new URLSearchParams(window.location.search);
  if (p.get('dispatch')) openCheckout(p.get('dispatch'));
  if (p.get('return')) {
    var bkId = p.get('return');
    var rentals = DB.getAll('rentals');
    var match = null;
    for (var k = 0; k < rentals.length; k++) { if (rentals[k].bookingId === bkId) { match = rentals[k]; break; } }
    openCheckin(match ? match.id : '', bkId);
  }
  window.addEventListener('storage', render);
}
initAdminRentals();

