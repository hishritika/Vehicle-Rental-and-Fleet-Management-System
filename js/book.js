/**
 * FleetDrive — 3-Step Booking & Checkout (js/book.js)
 */
// Initialize 3-step booking flow
function initBookPage() {
  var session = window.FleetAuth.requireUserSession();
  if (!session) return;

  window.FleetNav.renderUnifiedNav();

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var params = new URLSearchParams(window.location.search);
  var vehicles = DB.getAll('vehicles');
  var vehicle = (params.get('id') && DB.getById('vehicles', params.get('id'))) || vehicles[0];
  var userRecord = DB.getById('users', session.id);

  function toDateInputValue(date) {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  var hubEl = document.getElementById('bookHub');
  var pickupEl = document.getElementById('bookPickup');
  var returnEl = document.getElementById('bookReturn');
  var availAlert = document.getElementById('bookAvailAlert');
  var suggestionsEl = document.getElementById('bookSuggestions');
  var couponInput = document.getElementById('couponInput');
  var couponMsg = document.getElementById('couponMsg');
  var summaryCard = document.getElementById('orderSummaryCard');

  var appliedCoupon = '';
  var todayStr = DB.todayDateStr();
  var tomorrow = new Date(Date.now() + 86400000);
  var plus3 = new Date(Date.now() + 3 * 86400000);

  hubEl.value = vehicle.hub || 'Mathura Cantt';
  pickupEl.min = todayStr;
  returnEl.min = todayStr;
  pickupEl.value = (params.get('pickup') || toDateInputValue(tomorrow)).slice(0, 10);
  returnEl.value = (params.get('return') || toDateInputValue(plus3)).slice(0, 10);

  if (vehicle.category !== 'two-wheeler') {
    document.getElementById('helmetOption').hidden = true;
  }

  document.getElementById('driverName').value = (userRecord && userRecord.name) || session.name;
  document.getElementById('driverPhone').value = (userRecord && userRecord.phone) || '';
  document.getElementById('driverDl').value = (userRecord && userRecord.dlNumber) || '';
  document.getElementById('driverDlExpiry').value = (userRecord && userRecord.dlExpiry) || '';

  function getSelectedExtras() {
    var cbs = document.querySelectorAll('.extra-cb:checked');
    var list = [];
    for (var i = 0; i < cbs.length; i++) list.push(cbs[i].value);
    return list;
  }

  function getPricing() {
    var days = DB.calculateRentalDays(pickupEl.value, returnEl.value);
    return DB.computeBookingPricing(vehicle, days, getSelectedExtras(), appliedCoupon);
  }

  function renderSummary() {
    var pricing = getPricing();
    var fb = UI.getVehiclePlaceholderSvg(vehicle.category);
    var extrasRows = getSelectedExtras().map(function (id) {
      var ex = DB.EXTRAS_CATALOG[id];
      if (!ex) return '';
      return '<div style="display:flex;justify-content:space-between;"><span class="text-muted">' + UI.escapeHtml(ex.label) + '</span><span>' + (ex.ratePerDay === 0 ? 'Free' : UI.formatCurrency(ex.ratePerDay * pricing.days)) + '</span></div>';
    }).join('');

    summaryCard.innerHTML =
      '<div class="vehicle-media" style="border-radius:8px;margin-bottom:14px;">' +
        '<img src="../' + UI.escapeHtml(vehicle.image) + '" alt="' + UI.escapeHtml(vehicle.name) + '" width="400" height="225" onerror="this.onerror=null;this.src=\'' + fb + '\'">' +
      '</div>' +
      '<span class="badge badge-category">' + UI.escapeHtml(UI.categoryLabel(vehicle.category)) + '</span>' +
      '<h4 style="margin-top:6px;">' + UI.escapeHtml(vehicle.name) + '</h4>' +
      '<div class="text-xs text-muted" style="margin-bottom:14px;">' + UI.escapeHtml(hubEl.value) + ' &bull; ' + UI.escapeHtml(vehicle.registrationNo) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid #E4E8EE;font-size:14px;">' +
        '<div style="display:flex;justify-content:space-between;"><span class="text-muted">Duration</span><strong>' + pricing.days + ' day(s)</strong></div>' +
        '<div style="display:flex;justify-content:space-between;"><span class="text-muted">Base fare (' + UI.formatCurrency(vehicle.pricePerDay) + '/d)</span><span>' + UI.formatCurrency(pricing.baseAmount) + '</span></div>' +
        extrasRows +
        (pricing.discount > 0 ? '<div style="display:flex;justify-content:space-between;color:#15803D;"><span>Promo (' + pricing.couponApplied + ')</span><span>-' + UI.formatCurrency(pricing.discount) + '</span></div>' : '') +
        '<div style="display:flex;justify-content:space-between;"><span class="text-muted">GST (18%)</span><span>' + UI.formatCurrency(pricing.gst) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid #E4E8EE;font-size:17px;"><strong>Total Payable</strong><strong>' + UI.formatCurrency(pricing.total) + '</strong></div>' +
        '<div class="text-xs text-muted">Refundable security deposit: <strong>' + UI.formatCurrency(pricing.securityDeposit) + '</strong></div>' +
      '</div>';
  }

  function checkAvailabilityAndSuggest() {
    var avail = DB.checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
    var nextBtn = document.getElementById('toStep2Btn');
    if (avail.available) {
      availAlert.innerHTML = '<span class="badge badge-available">Available for selected dates</span>';
      suggestionsEl.innerHTML = '';
      nextBtn.disabled = false;
    } else {
      availAlert.innerHTML = '<span class="badge badge-maintenance">' + UI.escapeHtml(avail.reason) + '</span>';
      nextBtn.disabled = true;
      var alts = vehicles.filter(function (v) {
        return v.id !== vehicle.id && v.category === vehicle.category && DB.checkVehicleAvailability(v.id, pickupEl.value, returnEl.value).available;
      }).slice(0, 2);
      suggestionsEl.innerHTML = alts.length
        ? '<div class="demo-hint-box"><strong>Similar available alternatives:</strong><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">' +
          alts.map(function (a) {
            return '<a class="btn btn-secondary btn-sm" href="book.html?id=' + encodeURIComponent(a.id) + '&pickup=' + encodeURIComponent(pickupEl.value) + '&return=' + encodeURIComponent(returnEl.value) + '">' + UI.escapeHtml(a.name) + ' (' + UI.formatCurrency(a.pricePerDay) + '/d)</a>';
          }).join('') + '</div></div>'
        : '';
    }
    renderSummary();
  }

  function goToStep(step) {
    document.getElementById('step1Panel').hidden = step !== 1;
    document.getElementById('step2Panel').hidden = step !== 2;
    document.getElementById('step3Panel').hidden = step !== 3;
    document.getElementById('successPanel').hidden = step !== 4;
    var items = document.querySelectorAll('#checkoutStepper .stepper-item');
    for (var i = 0; i < items.length; i++) {
      var s = Number(items[i].getAttribute('data-step'));
      items[i].classList.toggle('is-active', s === step);
      items[i].classList.toggle('is-done', s < step);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  hubEl.addEventListener('change', checkAvailabilityAndSuggest);
  pickupEl.addEventListener('change', checkAvailabilityAndSuggest);
  returnEl.addEventListener('change', checkAvailabilityAndSuggest);
  var cbs = document.querySelectorAll('.extra-cb');
  for (var i = 0; i < cbs.length; i++) cbs[i].addEventListener('change', renderSummary);

  document.getElementById('applyCouponBtn').addEventListener('click', function () {
    var code = couponInput.value.trim().toUpperCase();
    if (code === 'WELCOME10') {
      appliedCoupon = 'WELCOME10';
      couponMsg.innerHTML = '<span style="color:#15803D;font-weight:600;">WELCOME10 applied! 10% discount added.</span>';
    } else {
      appliedCoupon = '';
      couponMsg.innerHTML = '<span style="color:#DC2626;">Invalid code. Try WELCOME10.</span>';
    }
    renderSummary();
  });

  document.getElementById('toStep2Btn').addEventListener('click', function () {
    var avail = DB.checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
    if (!avail.available) { UI.showToast(avail.reason, 'error'); return; }
    goToStep(2);
  });

  document.getElementById('backTo1Btn').addEventListener('click', function () { goToStep(1); });
  document.getElementById('toStep3Btn').addEventListener('click', function () {
    var dl = document.getElementById('driverDl').value.trim().toUpperCase();
    var exp = document.getElementById('driverDlExpiry').value;
    var terms = document.getElementById('acceptTermsCb').checked;
    document.getElementById('driverDlErr').textContent = '';
    document.getElementById('driverDlExpiryErr').textContent = '';
    document.getElementById('termsErr').textContent = '';

    var ok = true;
    if (!/^[A-Z]{2}[- ]?\d{2}[A-Z0-9 -]{4,}$/.test(dl)) { document.getElementById('driverDlErr').textContent = 'Enter a valid DL number (e.g. UP-852019004512).'; ok = false; }
    if (!exp || new Date(exp) <= new Date()) { document.getElementById('driverDlExpiryErr').textContent = 'Licence expiry must be in the future.'; ok = false; }
    if (!terms) { document.getElementById('termsErr').textContent = 'Please accept the rental terms.'; ok = false; }
    if (!ok) return;

    DB.update('users', session.id, {
      name: document.getElementById('driverName').value.trim() || session.name,
      phone: document.getElementById('driverPhone').value.trim(),
      dlNumber: dl,
      dlExpiry: exp,
    });
    goToStep(3);
  });

  document.getElementById('backTo2Btn').addEventListener('click', function () { goToStep(2); });
  var radios = document.querySelectorAll('input[name="payMethod"]');
  for (var r = 0; r < radios.length; r++) {
    radios[r].addEventListener('change', function () {
      var cards = document.querySelectorAll('.payment-method-card');
      for (var c = 0; c < cards.length; c++) cards[c].classList.remove('is-selected');
      this.closest('.payment-method-card').classList.add('is-selected');
      document.getElementById('upiFields').hidden = this.value !== 'UPI';
      document.getElementById('cardFields').hidden = this.value !== 'Card';
      document.getElementById('cashNote').hidden = this.value !== 'Cash';
    });
  }

  document.getElementById('payConfirmBtn').addEventListener('click', function () {
    var checked = document.querySelector('input[name="payMethod"]:checked');
    var method = checked ? checked.value : 'UPI';
    document.getElementById('payFieldErr').textContent = '';
    document.getElementById('cardErr').textContent = '';

    if (method === 'UPI' && document.getElementById('upiId').value.indexOf('@') === -1) {
      document.getElementById('payFieldErr').textContent = 'Enter a valid UPI ID.';
      return;
    }
    if (method === 'Card') {
      var num = document.getElementById('cardNumber').value.replace(/\s+/g, '');
      var exp = document.getElementById('cardExpiry').value.trim();
      var cvv = document.getElementById('cardCvv').value.trim();
      if (num.length < 12 || !/^\d{2}\/\d{2}$/.test(exp) || cvv.length < 3) {
        document.getElementById('cardErr').textContent = 'Enter valid card number, MM/YY expiry, and CVV.';
        return;
      }
    }

    var pricing = getPricing();
    var bookingId = DB.nextId('bookings', 'BK-', 3);
    var paymentId = DB.nextId('payments', 'PAY-', 3);
    var nowIso = new Date().toISOString();

    var booking = {
      id: bookingId,
      userId: session.id,
      vehicleId: vehicle.id,
      pickupDateTime: pickupEl.value,
      returnDateTime: returnEl.value,
      pickupHub: hubEl.value,
      extras: getSelectedExtras(),
      days: pricing.days,
      baseAmount: pricing.baseAmount,
      extrasAmount: pricing.extrasAmount,
      discount: pricing.discount,
      gst: pricing.gst,
      securityDeposit: pricing.securityDeposit,
      total: pricing.total,
      status: 'pending',
      createdAt: DB.todayDateStr(),
      adminNote: '',
    };

    var payment = {
      id: paymentId,
      bookingId: bookingId,
      userId: session.id,
      amount: pricing.total,
      method: method,
      status: method === 'Cash' ? 'pending' : 'paid',
      reference: method.toUpperCase() + '-' + Date.now().toString().slice(-6),
      date: DB.todayDateStr(),
    };

    DB.insert('bookings', booking);
    DB.insert('payments', payment);
    DB.logActivity('New booking ' + bookingId + ' submitted by ' + session.name + ' (' + vehicle.name + ')', session.name, 'booking');

    document.getElementById('successBookingId').textContent = bookingId;
    document.getElementById('viewInvoiceLink').href = 'invoice.html?id=' + encodeURIComponent(bookingId);
    document.getElementById('successSummary').innerHTML =
      '<div><strong>Vehicle:</strong> ' + UI.escapeHtml(vehicle.name) + '</div>' +
      '<div><strong>Pickup Hub:</strong> ' + UI.escapeHtml(booking.pickupHub) + '</div>' +
      '<div><strong>Schedule:</strong> ' + UI.formatDate(booking.pickupDateTime) + ' &rarr; ' + UI.formatDate(booking.returnDateTime) + '</div>' +
      '<div><strong>Total:</strong> ' + UI.formatCurrency(booking.total) + ' (' + method + ')</div>';

    goToStep(4);
    UI.showToast('Booking ' + bookingId + ' created!', 'success');
  });

  checkAvailabilityAndSuggest();
}
initBookPage();

