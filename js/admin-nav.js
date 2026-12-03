// Shared Admin Header renderer (no customer navbar or footer)

// Render the admin top navigation bar on /admin/* pages
function renderAdminHeader(adminTab) {
  var adminHeader = document.getElementById('adminHeader');
  if (!adminHeader) return;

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

  var linksHtml = '';
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs[i];
    var activeClass = adminTab === t[0] ? 'is-active' : '';
    linksHtml += '<a href="' + t[2] + '" class="admin-tab-link ' + activeClass + '">' + t[1] + '</a>';
  }

  adminHeader.className = 'admin-subnav no-print';
  adminHeader.innerHTML =
    '<div class="admin-header-inner">' +
      '<a href="dashboard.html" class="admin-brand">' +
        '<img src="../images/brand/logo-light.svg" alt="FleetDrive" class="admin-brand-logo" width="132" height="32">' +
        '<span class="admin-brand-label">Admin Panel</span>' +
      '</a>' +
      '<nav class="admin-subnav-links" aria-label="Admin navigation">' + linksHtml + '</nav>' +
      '<div class="admin-header-right">' +
        '<span class="admin-user-name">Admin</span>' +
        '<button type="button" id="adminLogoutBtn" class="admin-logout-btn">Logout</button>' +
      '</div>' +
    '</div>';

  var outBtn = document.getElementById('adminLogoutBtn');
  if (outBtn) {
    outBtn.addEventListener('click', function () {
      logout('login.html', 'admin');
    });
  }
}

