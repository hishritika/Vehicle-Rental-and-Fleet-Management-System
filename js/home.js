/**
 * FleetDrive — Home Page Controller (js/home.js)
 */
// Home page setup and featured fleet rendering
  window.FleetNav.renderUnifiedNav({ active: 'home' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var vehicles = DB.getAll('vehicles').filter(function (v) { return v.status !== 'inactive'; });
  var activeFeaturedCategory = 'all';

  function toDateInputValue(date) {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function setupHeroSearch() {
    var pickupEl = document.getElementById('heroPickup');
    var returnEl = document.getElementById('heroReturn');
    var form = document.getElementById('heroSearchForm');

    var todayStr = DB.todayDateStr();
    var tomorrow = new Date(Date.now() + 86400000);
    var plus3 = new Date(Date.now() + 3 * 86400000);

    if (pickupEl) {
      pickupEl.min = todayStr;
      pickupEl.value = toDateInputValue(tomorrow);
    }
    if (returnEl) {
      returnEl.min = todayStr;
      returnEl.value = toDateInputValue(plus3);
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (pickupEl.value < todayStr) {
          UI.showToast('Pickup date cannot be in the past.', 'error');
          return;
        }
        if (returnEl.value <= pickupEl.value) {
          UI.showToast('Return date must be after pickup date.', 'error');
          return;
        }
        var params = new URLSearchParams();
        var hub = document.getElementById('heroHub').value;
        var cat = document.getElementById('heroCategory').value;
        if (hub) params.set('hub', hub);
        if (cat) params.set('category', cat);
        if (pickupEl.value) params.set('pickup', pickupEl.value);
        if (returnEl.value) params.set('return', returnEl.value);
        window.location.href = 'vehicles.html?' + params.toString();
      });
    }
  }

  function renderCategories() {
    var mount = document.getElementById('categoryGrid');
    if (!mount) return;
    var cats = [
      { key: 'hatchback', title: 'Hatchbacks', href: 'hatchbacks.html', img: 'images/vehicles/maruti-swift.jpg' },
      { key: 'sedan', title: 'Sedans', href: 'sedans.html', img: 'images/vehicles/volkswagen-virtus.jpg' },
      { key: 'suv', title: 'SUVs & 4x4', href: 'suvs.html', img: 'images/vehicles/hyundai-creta.jpg' },
      { key: 'two-wheeler', title: 'Two-Wheelers', href: 'two-wheelers.html', img: 'images/vehicles/royal-enfield-meteor.jpg' },
    ];

    mount.innerHTML = cats.map(function (c) {
      var list = vehicles.filter(function (v) { return v.category === c.key; });
      var minPrice = list.length ? Math.min.apply(null, list.map(function (v) { return v.pricePerDay; })) : 0;
      var fb = UI.getVehiclePlaceholderSvg(c.key);
      return '<a href="' + c.href + '" class="category-tile">' +
        '<div class="vehicle-media">' +
          '<img src="' + c.img + '" alt="' + UI.escapeHtml(c.title) + '" width="400" height="225" loading="lazy" onerror="this.onerror=null;this.src=\'' + fb + '\'">' +
        '</div>' +
        '<div class="category-tile-body">' +
          '<div><h4 style="font-size:17px;">' + UI.escapeHtml(c.title) + '</h4><span class="text-xs text-muted">' + list.length + ' vehicles</span></div>' +
          '<span class="badge badge-category">from ' + UI.formatCurrency(minPrice) + '/day</span>' +
        '</div>' +
      '</a>';
    }).join('');
  }

  function renderFeatured() {
    var mount = document.getElementById('featuredGrid');
    var subtitle = document.getElementById('featuredSubtitle');
    if (!mount) return;

    var nowStr = DB.todayDateStr();
    var endDate = new Date(Date.now() + 86400000);
    var endStr = toDateInputValue(endDate);
    var isAvailToday = function (v) { return DB.checkVehicleAvailability(v.id, nowStr, endStr).available; };

    var availCount = vehicles.filter(isAvailToday).length;
    if (subtitle) {
      subtitle.textContent = availCount + ' of ' + vehicles.length + ' vehicles available today for instant booking';
    }

    var pool = activeFeaturedCategory === 'all'
      ? vehicles
      : vehicles.filter(function (v) { return v.category === activeFeaturedCategory; });

    var sorted = pool.slice().sort(function (a, b) {
      var aa = isAvailToday(a);
      var ba = isAvailToday(b);
      if (aa && !ba) return -1;
      if (!aa && ba) return 1;
      return 0;
    });

    var featured = sorted.slice(0, 6);
    mount.innerHTML = featured.map(function (v) {
      var fb = UI.getVehiclePlaceholderSvg(v.category);
      var isAvail = isAvailToday(v);
      var badgeStatus = (v.status === 'maintenance' || v.status === 'on-trip') ? v.status : (isAvail ? 'available' : 'booked');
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
              '<a href="vehicle.html?id=' + encodeURIComponent(v.id) + '" class="btn btn-secondary btn-sm">View Details</a>' +
              (isAvail
                ? '<a href="user/book.html?id=' + encodeURIComponent(v.id) + '" class="btn btn-primary btn-sm">Book Now</a>'
                : '<button type="button" class="btn btn-secondary btn-sm" disabled>Unavailable</button>') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  // Category tabs on Home
  var tabs = document.querySelectorAll('#featuredTabs .tab-pill');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', function () {
      for (var j = 0; j < tabs.length; j++) tabs[j].classList.remove('is-active');
      this.classList.add('is-active');
      activeFeaturedCategory = this.getAttribute('data-cat');
      renderFeatured();
    });
  }

  // FAQ Accordion
  var faqTriggers = document.querySelectorAll('#faqList .faq-trigger');
  for (var k = 0; k < faqTriggers.length; k++) {
    faqTriggers[k].addEventListener('click', function () {
      var panel = this.nextElementSibling;
      var expanded = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', String(!expanded));
      if (panel) panel.hidden = expanded;
    });
  }

setupHeroSearch();
renderCategories();
renderFeatured();

