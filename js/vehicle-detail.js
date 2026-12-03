/**
 * FleetDrive — Vehicle Details Page (js/vehicle-detail.js)
 */
// Render vehicle details page
function initVehicleDetailPage() {
  window.FleetNav.renderUnifiedNav({ active: 'vehicles' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var Auth = window.FleetAuth;

  var params = new URLSearchParams(window.location.search);
  var vehicleId = params.get('id');
  var mount = document.getElementById('vehicleDetailMount');
  var vehicles = DB.getAll('vehicles');
  var vehicle = (vehicleId && DB.getById('vehicles', vehicleId)) || vehicles[0];

  function toDateInputValue(date) {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  if (!vehicle) {
    mount.innerHTML = '<div class="empty-state" style="margin-top:24px;"><h4>Vehicle not found</h4><a href="vehicles.html" class="btn btn-primary" style="margin-top:12px;">Back to Fleet</a></div>';
    return;
  }

  document.title = vehicle.name + ' — FleetDrive';
  document.getElementById('breadcrumbName').textContent = vehicle.name;

  var fb = UI.getVehiclePlaceholderSvg(vehicle.category);
  var deposit = vehicle.category === 'two-wheeler' ? 2000 : 5000;
  var todayStr = DB.todayDateStr();
  var tomorrow = new Date(Date.now() + 86400000);
  var plus3 = new Date(Date.now() + 3 * 86400000);

  var initPickup = (params.get('pickup') || toDateInputValue(tomorrow)).slice(0, 10);
  var initReturn = (params.get('return') || toDateInputValue(plus3)).slice(0, 10);

  mount.innerHTML =
    '<div class="detail-layout">' +
      '<div style="display:flex;flex-direction:column;gap:24px;">' +
        '<div class="card" style="overflow:hidden;">' +
          '<div class="vehicle-media">' +
            '<img src="' + UI.escapeHtml(vehicle.image) + '" alt="' + UI.escapeHtml(vehicle.name) + '" width="800" height="450" onerror="this.onerror=null;this.src=\'' + fb + '\'">' +
          '</div>' +
          '<div class="card-padded">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">' +
              '<div>' +
                '<div style="display:flex;gap:8px;margin-bottom:8px;">' +
                  '<span class="badge badge-category">' + UI.escapeHtml(UI.categoryLabel(vehicle.category)) + '</span>' +
                  UI.statusBadge(vehicle.status) +
                '</div>' +
                '<h2>' + UI.escapeHtml(vehicle.name) + '</h2>' +
                '<p class="text-sm text-muted" style="margin-top:4px;">Hub: <strong>' + UI.escapeHtml(vehicle.hub) + '</strong> &bull; Plate: <code>' + UI.escapeHtml(vehicle.registrationNo) + '</code></p>' +
              '</div>' +
              '<div style="text-align:right;">' +
                '<div class="vehicle-price" style="font-size:28px;">' + UI.formatCurrency(vehicle.pricePerDay) + '<span> / day</span></div>' +
                '<div class="text-xs text-muted">Excl. 18% GST</div>' +
              '</div>' +
            '</div>' +
            '<div class="spec-grid" style="margin-top:24px;">' +
              '<div class="spec-tile"><div class="text-xs text-muted">Seats</div><strong>' + vehicle.seats + ' Persons</strong></div>' +
              '<div class="spec-tile"><div class="text-xs text-muted">Fuel Type</div><strong>' + UI.escapeHtml(vehicle.fuel) + '</strong></div>' +
              '<div class="spec-tile"><div class="text-xs text-muted">Transmission</div><strong>' + UI.escapeHtml(vehicle.transmission) + '</strong></div>' +
              '<div class="spec-tile"><div class="text-xs text-muted">Mileage</div><strong>' + UI.escapeHtml(vehicle.mileage || '18 km/l') + '</strong></div>' +
            '</div>' +
            '<div style="margin-top:24px;"><h4 style="margin-bottom:10px;">Included Features</h4>' +
              '<ul class="features-list">' + (vehicle.features || []).map(function (f) { return '<li class="feature-pill">' + UI.escapeHtml(f) + '</li>'; }).join('') + '</ul>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card card-padded"><h4 style="margin-bottom:12px;">Rental Terms</h4>' +
          '<div class="spec-grid">' +
            '<div class="spec-tile"><div class="text-xs text-muted">Fuel Policy</div><div class="text-sm"><strong>Same-to-Same</strong></div></div>' +
            '<div class="spec-tile"><div class="text-xs text-muted">Daily Limit</div><div class="text-sm"><strong>300 km / day</strong></div></div>' +
            '<div class="spec-tile"><div class="text-xs text-muted">Deposit</div><div class="text-sm"><strong>' + UI.formatCurrency(deposit) + '</strong> (Refundable)</div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<aside class="card card-padded detail-booking-card">' +
        '<h4 style="margin-bottom:4px;">Book this vehicle</h4>' +
        '<p class="text-xs text-muted" style="margin-bottom:16px;">Instant availability &amp; live fare calculation</p>' +
        '<div style="display:flex;flex-direction:column;gap:12px;">' +
          '<div class="form-group"><label class="form-label" for="detailPickup">Pickup Date</label><input type="date" id="detailPickup" class="form-control" min="' + todayStr + '" value="' + UI.escapeHtml(initPickup) + '"></div>' +
          '<div class="form-group"><label class="form-label" for="detailReturn">Return Date</label><input type="date" id="detailReturn" class="form-control" min="' + todayStr + '" value="' + UI.escapeHtml(initReturn) + '"></div>' +
        '</div>' +
        '<div id="availabilityBox" style="margin-top:14px;"></div>' +
        '<div id="priceBreakdown" style="margin-top:16px;padding-top:14px;border-top:1px solid #E4E8EE;display:flex;flex-direction:column;gap:8px;font-size:14px;"></div>' +
        '<button type="button" id="proceedBookBtn" class="btn btn-primary btn-lg btn-block" style="margin-top:18px;">Book Now</button>' +
      '</aside>' +
    '</div>';

  var pickupEl = document.getElementById('detailPickup');
  var returnEl = document.getElementById('detailReturn');
  var availBox = document.getElementById('availabilityBox');
  var priceBox = document.getElementById('priceBreakdown');
  var bookBtn = document.getElementById('proceedBookBtn');

  function updateSummary() {
    var avail = DB.checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
    var days = DB.calculateRentalDays(pickupEl.value, returnEl.value);
    var pricing = DB.computeBookingPricing(vehicle, days, [], '');

    if (avail.available) {
      availBox.innerHTML = '<div class="badge badge-available">Available for selected dates</div>';
      bookBtn.disabled = false;
    } else {
      availBox.innerHTML = '<div class="badge badge-maintenance">' + UI.escapeHtml(avail.reason) + '</div>';
      bookBtn.disabled = true;
    }

    priceBox.innerHTML =
      '<div style="display:flex;justify-content:space-between;"><span class="text-muted">' + UI.formatCurrency(vehicle.pricePerDay) + ' &times; ' + pricing.days + ' day(s)</span><strong>' + UI.formatCurrency(pricing.baseAmount) + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between;"><span class="text-muted">GST (18%)</span><strong>' + UI.formatCurrency(pricing.gst) + '</strong></div>' +
      '<div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid #E4E8EE;font-size:16px;"><strong>Total Payable</strong><strong>' + UI.formatCurrency(pricing.total) + '</strong></div>' +
      '<div class="text-xs text-muted">+ ' + UI.formatCurrency(pricing.securityDeposit) + ' refundable deposit at pickup</div>';
  }

  pickupEl.addEventListener('change', updateSummary);
  returnEl.addEventListener('change', updateSummary);
  updateSummary();

  bookBtn.addEventListener('click', function () {
    var target = 'user/book.html?id=' + encodeURIComponent(vehicle.id) + '&pickup=' + encodeURIComponent(pickupEl.value) + '&return=' + encodeURIComponent(returnEl.value);
    var session = Auth.getSession('user');
    if (!session) {
      window.location.href = 'auth/login.html?redirect=' + encodeURIComponent('../' + target);
      return;
    }
    window.location.href = target;
  });

  var similar = vehicles.filter(function (v) { return v.category === vehicle.category && v.id !== vehicle.id && v.status !== 'inactive'; }).slice(0, 3);
  document.getElementById('similarGrid').innerHTML = similar.map(function (v) {
    var sfb = UI.getVehiclePlaceholderSvg(v.category);
    return '<article class="vehicle-card">' +
      '<div class="vehicle-media"><img src="' + UI.escapeHtml(v.image) + '" alt="' + UI.escapeHtml(v.name) + '" width="400" height="225" loading="lazy" onerror="this.onerror=null;this.src=\'' + sfb + '\'"></div>' +
      '<div class="vehicle-card-body"><h4 class="vehicle-card-title">' + UI.escapeHtml(v.name) + '</h4><div class="text-xs text-muted">' + UI.escapeHtml(v.hub) + '</div>' +
      '<div class="vehicle-card-footer"><div class="vehicle-price">' + UI.formatCurrency(v.pricePerDay) + '<span> / day</span></div><a href="vehicle.html?id=' + encodeURIComponent(v.id) + '" class="btn btn-secondary btn-sm">View Details</a></div></div>' +
    '</article>';
  }).join('');
}
initVehicleDetailPage();

