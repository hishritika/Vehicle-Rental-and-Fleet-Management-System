/**
 * FleetDrive — Vehicles Listing & Category Pages Controller (js/vehicles.js)
 */
// Vehicles listing and filter controller
  var DB = window.FleetDB;
  var UI = window.FleetUI;

  // Support category-specific pages (suvs.html, sedans.html, hatchbacks.html, two-wheelers.html)
  var defaultCat = document.body.getAttribute('data-default-category') || '';
  var navKey = defaultCat ? (defaultCat === 'two-wheeler' ? 'two-wheelers' : defaultCat + 's') : 'vehicles';
  window.FleetNav.renderUnifiedNav({ active: navKey });

  var vehicles = DB.getAll('vehicles').filter(function (v) { return v.status !== 'inactive'; });

  var els = {
    grid: document.getElementById('vehiclesGrid'),
    empty: document.getElementById('emptyState'),
    count: document.getElementById('resultsCount'),
    chips: document.getElementById('activeChips'),
    panel: document.getElementById('filterPanel'),
    search: document.getElementById('searchVehicles'),
    sort: document.getElementById('sortVehicles'),
    category: document.getElementById('filterCategory'),
    hub: document.getElementById('filterHub'),
    maxPrice: document.getElementById('filterMaxPrice'),
    priceVal: document.getElementById('priceRangeValue'),
    fuel: document.getElementById('filterFuel'),
    transmission: document.getElementById('filterTransmission'),
    seats: document.getElementById('filterSeats'),
    brand: document.getElementById('filterBrand'),
    availOnly: document.getElementById('filterAvailableOnly'),
  };

  var urlPickup = '';
  var urlReturn = '';

  function populateBrands() {
    var seen = {};
    var brands = [];
    for (var i = 0; i < vehicles.length; i++) {
      if (!seen[vehicles[i].brand]) {
        seen[vehicles[i].brand] = true;
        brands.push(vehicles[i].brand);
      }
    }
    brands.sort();
    for (var j = 0; j < brands.length; j++) {
      var opt = document.createElement('option');
      opt.value = brands[j];
      opt.textContent = brands[j];
      els.brand.appendChild(opt);
    }
  }

  function readFiltersFromUrl() {
    var p = new URLSearchParams(window.location.search);
    if (defaultCat && !p.has('category')) els.category.value = defaultCat;
    if (p.has('category')) els.category.value = p.get('category');
    if (p.has('hub')) els.hub.value = p.get('hub');
    if (p.has('maxPrice')) els.maxPrice.value = p.get('maxPrice');
    if (p.has('fuel')) els.fuel.value = p.get('fuel');
    if (p.has('transmission')) els.transmission.value = p.get('transmission');
    if (p.has('seats')) els.seats.value = p.get('seats');
    if (p.has('brand')) els.brand.value = p.get('brand');
    if (p.has('q')) els.search.value = p.get('q');
    if (p.has('sort')) els.sort.value = p.get('sort');
    if (p.get('available') === '1') els.availOnly.checked = true;
    urlPickup = p.get('pickup') || '';
    urlReturn = p.get('return') || '';
    els.priceVal.textContent = UI.formatCurrency(els.maxPrice.value);
  }

  function renderActiveChips() {
    var chips = [];
    if (els.category.value) chips.push({ key: 'category', label: 'Category: ' + UI.categoryLabel(els.category.value) });
    if (els.hub.value) chips.push({ key: 'hub', label: 'Hub: ' + els.hub.value });
    if (Number(els.maxPrice.value) < 6500) chips.push({ key: 'maxPrice', label: 'Max ' + UI.formatCurrency(els.maxPrice.value) + '/day' });
    if (els.fuel.value) chips.push({ key: 'fuel', label: 'Fuel: ' + els.fuel.value });
    if (els.transmission.value) chips.push({ key: 'transmission', label: els.transmission.value });
    if (els.seats.value) chips.push({ key: 'seats', label: els.seats.value + '+ Seats' });
    if (els.brand.value) chips.push({ key: 'brand', label: els.brand.value });
    if (els.availOnly.checked) chips.push({ key: 'available', label: 'Available only' });
    if (urlPickup && urlReturn) chips.push({ key: 'dates', label: 'Selected trip dates' });

    els.chips.innerHTML = chips.map(function (c) {
      return '<button type="button" class="filter-chip" data-clear="' + c.key + '">' + UI.escapeHtml(c.label) + ' &times;</button>';
    }).join('');

    var chipBtns = els.chips.querySelectorAll('[data-clear]');
    for (var i = 0; i < chipBtns.length; i++) {
      chipBtns[i].addEventListener('click', function () {
        var k = this.getAttribute('data-clear');
        if (k === 'category') els.category.value = '';
        if (k === 'hub') els.hub.value = '';
        if (k === 'maxPrice') { els.maxPrice.value = '6500'; els.priceVal.textContent = UI.formatCurrency(6500); }
        if (k === 'fuel') els.fuel.value = '';
        if (k === 'transmission') els.transmission.value = '';
        if (k === 'seats') els.seats.value = '';
        if (k === 'brand') els.brand.value = '';
        if (k === 'available') els.availOnly.checked = false;
        if (k === 'dates') { urlPickup = ''; urlReturn = ''; }
        applyFilters();
      });
    }
  }

  function applyFilters() {
    renderActiveChips();
    var q = els.search.value.trim().toLowerCase();
    var maxP = Number(els.maxPrice.value);
    var minS = Number(els.seats.value) || 0;
    var todayStr = DB.todayDateStr();
    var tomorrowD = new Date(Date.now() + 86400000);
    var tmrStr = tomorrowD.getFullYear() + '-' + ((tomorrowD.getMonth() + 1 < 10 ? '0' : '') + (tomorrowD.getMonth() + 1)) + '-' + ((tomorrowD.getDate() < 10 ? '0' : '') + tomorrowD.getDate());
    var checkStart = (urlPickup || todayStr).slice(0, 10);
    var checkEnd = (urlReturn || tmrStr).slice(0, 10);

    var filtered = vehicles.filter(function (v) {
      if (els.category.value && v.category !== els.category.value) return false;
      if (els.hub.value && v.hub !== els.hub.value) return false;
      if (v.pricePerDay > maxP) return false;
      if (els.fuel.value && v.fuel !== els.fuel.value) return false;
      if (els.transmission.value && v.transmission !== els.transmission.value) return false;
      if (minS && v.seats < minS) return false;
      if (els.brand.value && v.brand !== els.brand.value) return false;
      var isAvail = DB.checkVehicleAvailability(v.id, checkStart, checkEnd).available;
      if (els.availOnly.checked && !isAvail) return false;
      if (q) {
        var hay = (v.name + ' ' + v.brand + ' ' + v.registrationNo + ' ' + v.hub).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (els.sort.value === 'price-asc') {
      filtered.sort(function (a, b) { return a.pricePerDay - b.pricePerDay; });
    } else if (els.sort.value === 'price-desc') {
      filtered.sort(function (a, b) { return b.pricePerDay - a.pricePerDay; });
    } else {
      filtered.sort(function (a, b) {
        var aa = DB.checkVehicleAvailability(a.id, checkStart, checkEnd).available;
        var ba = DB.checkVehicleAvailability(b.id, checkStart, checkEnd).available;
        if (aa && !ba) return -1;
        if (!aa && ba) return 1;
        return 0;
      });
    }

    els.count.textContent = filtered.length + ' vehicle' + (filtered.length === 1 ? '' : 's') + ' found';

    if (filtered.length === 0) {
      els.grid.innerHTML = '';
      els.empty.hidden = false;
      return;
    }

    els.empty.hidden = true;
    var dateParams = (urlPickup && urlReturn)
      ? '&pickup=' + encodeURIComponent(urlPickup) + '&return=' + encodeURIComponent(urlReturn)
      : '';

    els.grid.innerHTML = filtered.map(function (v) {
      var fb = UI.getVehiclePlaceholderSvg(v.category);
      var canBook = DB.checkVehicleAvailability(v.id, checkStart, checkEnd).available;
      var badgeStatus = (v.status === 'maintenance' || v.status === 'on-trip') ? v.status : (canBook ? 'available' : 'booked');

      return '<article class="vehicle-card">' +
        '<div class="vehicle-media">' +
          '<img src="' + UI.escapeHtml(v.image) + '" alt="' + UI.escapeHtml(v.name) + '" width="400" height="225" loading="lazy" onerror="this.onerror=null;this.src=\'' + fb + '\'">' +
          '<div class="vehicle-card-badges">' +
            '<span class="badge badge-category">' + UI.escapeHtml(UI.categoryLabel(v.category)) + '</span>' +
            UI.statusBadge(badgeStatus) +
          '</div>' +
        '</div>' +
        '<div class="vehicle-card-body">' +
          '<div><h3 class="vehicle-card-title">' + UI.escapeHtml(v.name) + '</h3><div class="text-xs text-muted">' + UI.escapeHtml(v.hub) + ' &bull; ' + UI.escapeHtml(v.registrationNo) + '</div></div>' +
          '<div class="vehicle-specs-row"><span>' + v.seats + ' Seats</span> &bull; <span>' + UI.escapeHtml(v.fuel) + '</span> &bull; <span>' + UI.escapeHtml(v.transmission) + '</span></div>' +
          '<div class="vehicle-card-footer">' +
            '<div class="vehicle-price">' + UI.formatCurrency(v.pricePerDay) + '<span> / day</span></div>' +
            '<div class="vehicle-card-actions">' +
              '<a href="vehicle.html?id=' + encodeURIComponent(v.id) + dateParams + '" class="btn btn-secondary btn-sm">View Details</a>' +
              (canBook
                ? '<a href="user/book.html?id=' + encodeURIComponent(v.id) + dateParams + '" class="btn btn-primary btn-sm">Book Now</a>'
                : '<button type="button" class="btn btn-secondary btn-sm" disabled>Unavailable</button>') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function clearAllFilters() {
    els.category.value = '';
    els.hub.value = '';
    els.maxPrice.value = '6500';
    els.priceVal.textContent = UI.formatCurrency(6500);
    els.fuel.value = '';
    els.transmission.value = '';
    els.seats.value = '';
    els.brand.value = '';
    els.search.value = '';
    els.sort.value = 'popular';
    els.availOnly.checked = false;
    urlPickup = '';
    urlReturn = '';
    applyFilters();
  }

  populateBrands();
  readFiltersFromUrl();
  applyFilters();

  var controls = [els.category, els.hub, els.fuel, els.transmission, els.seats, els.brand, els.sort, els.availOnly];
  for (var i = 0; i < controls.length; i++) controls[i].addEventListener('change', applyFilters);
  els.maxPrice.addEventListener('input', function () {
    els.priceVal.textContent = UI.formatCurrency(els.maxPrice.value);
    applyFilters();
  });
  els.search.addEventListener('input', applyFilters);
  document.getElementById('clearFiltersBtn').addEventListener('click', clearAllFilters);
  document.getElementById('emptyClearBtn').addEventListener('click', clearAllFilters);
  document.getElementById('openFilterBtn').addEventListener('click', function () { els.panel.classList.add('is-open'); });
  document.getElementById('closeFilterBtn').addEventListener('click', function () { els.panel.classList.remove('is-open'); });

