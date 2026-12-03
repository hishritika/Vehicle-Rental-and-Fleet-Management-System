// Shared Header, Admin Sub-navigation, and Footer renderer

// Build account menu HTML for the navbar right slot
function buildNavbarRightHtml(prefix, active, userSession) {
  if (!userSession) {
    return '<div class="desktop-auth nav-right-group">' +
      '<a href="' + prefix + 'auth/login.html" class="btn-nav btn-nav-ghost">Login</a>' +
      '<a href="' + prefix + 'auth/register.html" class="btn-nav btn-nav-primary">Register</a>' +
    '</div>';
  }
  return '<div class="nav-right-group">' +
    '<a href="' + prefix + 'user/dashboard.html" class="nav-link ' + (active === 'my-bookings' ? 'active' : '') + '">My Bookings</a>' +
    '<div class="user-menu">' +
      '<button type="button" class="user-menu-trigger" id="userMenuBtn">' +
        '<span class="user-avatar">' + escapeHtml(userSession.name.charAt(0).toUpperCase()) + '</span>' +
        '<span>' + escapeHtml(userSession.name.split(' ')[0]) + '</span>' +
      '</button>' +
      '<div class="user-dropdown" id="userDropdown" hidden>' +
        '<div class="user-dropdown-header">' +
          '<div style="font-weight:600;font-size:13px;">' + escapeHtml(userSession.name) + '</div>' +
          '<div class="text-xs text-muted">' + escapeHtml(userSession.email) + '</div>' +
        '</div>' +
        '<a class="user-dropdown-item" href="' + prefix + 'user/dashboard.html">My Bookings</a>' +
        '<a class="user-dropdown-item" href="' + prefix + 'user/profile.html">Profile</a>' +
        '<a class="user-dropdown-item" href="' + prefix + 'user/payments.html">Payments</a>' +
        '<button type="button" class="user-dropdown-item is-danger" id="userLogoutBtn">Logout</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

// Render the top customer navigation bar
function renderHeader(prefix, active, userSession) {
  var headerEl = document.getElementById('siteHeader');
  if (!headerEl) return;

  headerEl.className = 'site-header no-print';
  var isVehActive = active === 'vehicles' || active === 'suvs' || active === 'sedans' || active === 'hatchbacks' || active === 'two-wheelers';
  var hamburgerSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';

  var mobileAuth = userSession
    ? '<a href="' + prefix + 'user/dashboard.html" class="nav-link">My Bookings</a>' +
      '<a href="' + prefix + 'user/profile.html" class="nav-link">Profile</a>' +
      '<a href="' + prefix + 'user/payments.html" class="nav-link">Payments</a>' +
      '<button type="button" class="btn btn-danger btn-sm" id="mobileLogoutBtn">Logout</button>'
    : '<div style="display:flex;gap:8px;padding-top:8px;">' +
        '<a href="' + prefix + 'auth/login.html" class="btn btn-secondary btn-block">Login</a>' +
        '<a href="' + prefix + 'auth/register.html" class="btn btn-primary btn-block">Register</a>' +
      '</div>';

  headerEl.innerHTML =
    '<div class="nav-inner">' +
      '<a href="' + prefix + 'index.html" class="brand-link" aria-label="FleetDrive Home">' +
        '<img src="' + prefix + 'images/brand/logo.svg" alt="FleetDrive" class="brand-logo" width="150" height="36">' +
      '</a>' +
      '<nav class="nav-links" aria-label="Main navigation">' +
        '<a href="' + prefix + 'index.html" class="nav-link ' + (active === 'home' ? 'active' : '') + '">Home</a>' +
        '<a href="' + prefix + 'vehicles.html" class="nav-link ' + (isVehActive ? 'active' : '') + '">Vehicles</a>' +
        '<a href="' + prefix + 'about.html" class="nav-link ' + (active === 'about' ? 'active' : '') + '">About</a>' +
        '<a href="' + prefix + 'contact.html" class="nav-link ' + (active === 'contact' ? 'active' : '') + '">Contact</a>' +
      '</nav>' +
      '<div class="nav-actions">' +
        buildNavbarRightHtml(prefix, active, userSession) +
        '<button type="button" class="nav-toggle" id="mobileNavToggle" aria-label="Toggle Menu">' + hamburgerSvg + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="mobile-nav-drawer" id="mobileNavDrawer">' +
      '<a href="' + prefix + 'index.html" class="nav-link">Home</a>' +
      '<a href="' + prefix + 'vehicles.html" class="nav-link">Vehicles</a>' +
      '<a href="' + prefix + 'about.html" class="nav-link">About</a>' +
      '<a href="' + prefix + 'contact.html" class="nav-link">Contact</a>' +
      mobileAuth +
    '</div>';

  attachHeaderEvents(prefix, headerEl);
}

// Wire dropdown, mobile drawer, logout, and scroll shadow events
function attachHeaderEvents(prefix, headerEl) {
  window.addEventListener('scroll', function () {
    if (window.scrollY > 10) headerEl.classList.add('is-scrolled');
    else headerEl.classList.remove('is-scrolled');
  });

  var menuBtn = document.getElementById('userMenuBtn');
  var dropdown = document.getElementById('userDropdown');
  if (menuBtn && dropdown) {
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      dropdown.hidden = !dropdown.hidden;
    });
    document.addEventListener('click', function () { dropdown.hidden = true; });
  }

  var outBtn = document.getElementById('userLogoutBtn');
  if (outBtn) outBtn.addEventListener('click', function () { logout(prefix + 'index.html', 'user'); });

  var mOutBtn = document.getElementById('mobileLogoutBtn');
  if (mOutBtn) mOutBtn.addEventListener('click', function () { logout(prefix + 'index.html', 'user'); });

  var toggle = document.getElementById('mobileNavToggle');
  var drawer = document.getElementById('mobileNavDrawer');
  if (toggle && drawer) {
    toggle.addEventListener('click', function () { drawer.classList.toggle('is-open'); });
  }
}

// Render the dark admin sub-navigation bar on /admin/* pages
function renderAdminSubnav(adminTab) {
  var adminSubnav = document.getElementById('adminSubnav');
  if (!adminSubnav) return;
  var tabs = [
    ['dashboard', 'Dashboard', 'dashboard.html'],
    ['vehicles', 'Vehicles', 'vehicles.html'],
    ['bookings', 'Bookings', 'bookings.html'],
    ['rentals', 'Rentals', 'rentals.html'],
    ['customers', 'Customers', 'customers.html'],
    ['maintenance', 'Maintenance', 'maintenance.html'],
    ['payments', 'Payments', 'payments.html'],
    ['reports', 'Reports', 'reports.html']
  ];
  var adminSession = getSession('admin');
  adminSubnav.className = 'admin-subnav no-print';
  var linksHtml = '';
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs[i];
    linksHtml += '<a href="' + t[2] + '" class="admin-tab-link ' + (adminTab === t[0] ? 'is-active' : '') + '">' + t[1] + '</a>';
  }
  var rightHtml = adminSession
    ? '<a href="../index.html" class="admin-tab-link">&larr; Customer View</a>' +
      '<button type="button" id="adminLogoutBtn" class="admin-tab-link" style="background:transparent;border:none;cursor:pointer;color:#FCA5A5;">Logout Admin</button>'
    : '<a href="../index.html" class="admin-tab-link">&larr; Customer View</a>';

  adminSubnav.innerHTML =
    '<div class="container admin-subnav-inner">' +
      '<div class="admin-subnav-links">' + linksHtml + '</div>' +
      '<div style="display:flex;gap:8px;align-items:center;">' + rightHtml + '</div>' +
    '</div>';

  var admOut = document.getElementById('adminLogoutBtn');
  if (admOut) {
    admOut.addEventListener('click', function () { logout('login.html', 'admin'); });
  }
}

// Render the 4-column customer footer
function renderFooter(prefix) {
  var footerEl = document.getElementById('siteFooter');
  if (!footerEl) return;
  footerEl.className = 'site-footer no-print';
  footerEl.innerHTML =
    '<div class="footer-inner">' +
      '<div class="footer-grid">' +
        '<div>' +
          '<img src="' + prefix + 'images/brand/logo-light.svg" alt="FleetDrive" class="brand-logo" width="150" height="36" style="margin-bottom:14px;">' +
          '<p class="text-sm" style="color:#9AA4B2;max-width:360px;line-height:1.6;">Self-drive cars &amp; two-wheelers across Mathura &amp; Vrindavan. Transparent pricing, zero hidden charges.</p>' +
          '<ul class="footer-contact-list">' +
            '<li class="footer-contact-item"><span>+91 565 240 0123 (24&times;7)</span></li>' +
            '<li class="footer-contact-item"><span>support@fleetdrive.in</span></li>' +
            '<li class="footer-contact-item"><span>Mathura Cantt, Mathura, UP 281001</span></li>' +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<div class="footer-heading">Fleet</div>' +
          '<ul class="footer-list">' +
            '<li><a href="' + prefix + 'vehicles.html">All vehicles</a></li>' +
            '<li><a href="' + prefix + 'suvs.html">SUVs</a></li>' +
            '<li><a href="' + prefix + 'sedans.html">Sedans</a></li>' +
            '<li><a href="' + prefix + 'hatchbacks.html">Hatchbacks</a></li>' +
            '<li><a href="' + prefix + 'two-wheelers.html">Two-Wheelers</a></li>' +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<div class="footer-heading">Our hubs</div>' +
          '<ul class="footer-list">' +
            '<li>Mathura Cantt Hub</li>' +
            '<li>Mathura Junction Hub</li>' +
            '<li>Highway Hub (NH-19)</li>' +
            '<li>Vrindavan Hub</li>' +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<div class="footer-heading">Company</div>' +
          '<ul class="footer-list">' +
            '<li><a href="' + prefix + 'about.html">About</a></li>' +
            '<li><a href="' + prefix + 'contact.html">Contact</a></li>' +
            '<li><a href="' + prefix + 'index.html#faq">FAQ</a></li>' +
            '<li><a href="' + prefix + 'about.html#terms">Terms</a></li>' +
            '<li><a href="' + prefix + 'about.html#privacy">Privacy</a></li>' +
            '<li><a href="' + prefix + 'admin/login.html" class="footer-staff-link">Staff login &rarr;</a></li>' +
          '</ul>' +
        '</div>' +
      '</div>' +
      '<div class="footer-bottom">' +
        '<span>&copy; 2026 FleetDrive &mdash; Vehicle Rental &amp; Fleet Management System</span>' +
        '<span>Mathura &amp; Vrindavan Fleet Operations</span>' +
      '</div>' +
    '</div>';
}

// Render header, admin subnav, and footer
function renderUnifiedNav(options) {
  var opts = options || {};
  var prefix = getRootPrefix();
  var userSession = getSession('user');
  renderHeader(prefix, opts.active || '', userSession);
  renderAdminSubnav(opts.adminTab || '');
  renderFooter(prefix);
}

var FleetNav = { renderUnifiedNav: renderUnifiedNav };
