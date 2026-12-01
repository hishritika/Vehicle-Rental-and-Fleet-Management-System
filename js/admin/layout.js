/**
 * FleetDrive — Shared Admin Sidebar & Topbar Layout (js/admin/layout.js)
 */

import { getAll } from '../db.js';
import { requireRole, logout } from '../auth.js';
import { escapeHtml, refreshIcons } from '../ui.js';

export function initAdminLayout({ activeNav = 'dashboard', title = 'Dashboard' } = {}) {
  const session = requireRole('admin');
  if (!session) return null;

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', href: 'dashboard.html', icon: 'layout-dashboard' },
    { key: 'vehicles', label: 'Vehicles', href: 'vehicles.html', icon: 'car' },
    { key: 'bookings', label: 'Bookings', href: 'bookings.html', icon: 'calendar-check' },
    { key: 'rentals', label: 'Rentals', href: 'rentals.html', icon: 'key-round' },
    { key: 'customers', label: 'Customers', href: 'customers.html', icon: 'users' },
    { key: 'maintenance', label: 'Maintenance', href: 'maintenance.html', icon: 'wrench' },
    { key: 'payments', label: 'Payments', href: 'payments.html', icon: 'credit-card' },
    { key: 'reports', label: 'Reports', href: 'reports.html', icon: 'bar-chart-3' },
  ];

  // Compute live notification alerts
  const bookings = getAll('bookings');
  const vehicles = getAll('vehicles');
  const users = getAll('users');

  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const overdueRentals = bookings.filter(
    (b) => b.status === 'on-trip' && new Date(b.returnDateTime).getTime() < Date.now()
  );
  const soonCutoff = Date.now() + 15 * 24 * 60 * 60 * 1000;
  const dueVehicles = vehicles.filter((v) => {
    const dates = [v.insuranceExpiry, v.pucExpiry, v.nextServiceDueDate].filter(Boolean);
    return dates.some((d) => new Date(d).getTime() <= soonCutoff);
  });
  const pendingKyc = users.filter((u) => u.role === 'user' && u.kycStatus === 'pending');

  const alertCount = pendingBookings.length + overdueRentals.length + dueVehicles.length + pendingKyc.length;

  const sidebarEl = document.getElementById('adminSidebar');
  const backdropEl = document.getElementById('adminSidebarBackdrop');
  const topbarEl = document.getElementById('adminTopbar');

  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="admin-sidebar-brand">
        <a href="dashboard.html" aria-label="FleetDrive Admin">
          <img src="../images/brand/logo-light.svg" alt="FleetDrive" class="brand-full" width="144" height="32">
        </a>
      </div>
      <nav class="admin-nav" aria-label="Admin navigation">
        ${navItems
          .map(
            (item) => `
          <a href="${item.href}" class="admin-nav-link ${activeNav === item.key ? 'is-active' : ''}">
            <i data-lucide="${item.icon}" style="width:18px;height:18px;flex-shrink:0;"></i>
            <span class="nav-text">${item.label}</span>
          </a>
        `
          )
          .join('')}
      </nav>
      <div class="admin-sidebar-footer">
        <a href="../index.html" class="admin-nav-link" target="_blank" rel="noopener">
          <i data-lucide="external-link" style="width:18px;height:18px;flex-shrink:0;"></i>
          <span class="nav-text">Customer Site</span>
        </a>
        <button type="button" class="admin-nav-link" id="adminLogoutBtn" style="background:transparent;border:none;width:100%;text-align:left;cursor:pointer;color:#FCA5A5;">
          <i data-lucide="log-out" style="width:18px;height:18px;flex-shrink:0;"></i>
          <span class="nav-text">Logout</span>
        </button>
      </div>
    `;
  }

  if (topbarEl) {
    topbarEl.innerHTML = `
      <div class="admin-topbar-left">
        <button type="button" class="btn btn-secondary btn-sm admin-mobile-toggle" id="adminMenuBtn" aria-label="Toggle sidebar">
          <i data-lucide="menu" style="width:18px;height:18px;"></i>
        </button>
        <h4 style="margin:0;">${escapeHtml(title)}</h4>
      </div>
      <div class="admin-topbar-right">
        <form class="admin-search-wrap" id="globalAdminSearchForm">
          <i data-lucide="search" class="admin-search-icon" style="width:15px;height:15px;"></i>
          <input type="search" id="globalAdminSearch" class="form-control" placeholder="Jump to booking, plate, customer..." aria-label="Global admin search">
        </form>
        <div style="position:relative;">
          <button type="button" class="notif-btn" id="adminNotifBtn" aria-label="Notifications" aria-expanded="false">
            <i data-lucide="bell" style="width:17px;height:17px;"></i>
            ${alertCount > 0 ? `<span class="notif-count">${alertCount}</span>` : ''}
          </button>
          <div class="notif-dropdown" id="adminNotifDropdown" hidden>
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Operations Alerts (${alertCount})</div>
            <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;">
              <a href="dashboard.html#pending-section" style="display:flex;justify-content:space-between;">
                <span>Pending booking approvals</span><strong>${pendingBookings.length}</strong>
              </a>
              <a href="rentals.html" style="display:flex;justify-content:space-between;">
                <span>Overdue returns</span><strong>${overdueRentals.length}</strong>
              </a>
              <a href="maintenance.html" style="display:flex;justify-content:space-between;">
                <span>Service/Insurance/PUC due (15d)</span><strong>${dueVehicles.length}</strong>
              </a>
              <a href="customers.html" style="display:flex;justify-content:space-between;">
                <span>Unverified customer KYC</span><strong>${pendingKyc.length}</strong>
              </a>
            </div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;padding-left:6px;border-left:1px solid var(--color-border);">
          <span class="user-avatar" style="width:30px;height:30px;border-radius:50%;background:var(--color-ink);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;">
            ${escapeHtml(session.name.charAt(0).toUpperCase())}
          </span>
          <span class="text-sm" style="font-weight:600;">${escapeHtml(session.name)}</span>
        </div>
      </div>
    `;
  }

  // Mobile sidebar toggle
  const toggleSidebar = (open) => {
    sidebarEl?.classList.toggle('is-open', open);
    backdropEl?.classList.toggle('is-open', open);
  };
  document.getElementById('adminMenuBtn')?.addEventListener('click', () => toggleSidebar(true));
  backdropEl?.addEventListener('click', () => toggleSidebar(false));

  // Notification dropdown
  const notifBtn = document.getElementById('adminNotifBtn');
  const notifDrop = document.getElementById('adminNotifDropdown');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = notifDrop.hidden;
    notifDrop.hidden = !open;
    notifBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => {
    if (notifDrop) notifDrop.hidden = true;
  });

  // Global search jump
  document.getElementById('globalAdminSearchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('globalAdminSearch').value.trim();
    if (!q) return;
    if (/^BK-/i.test(q)) window.location.href = `bookings.html?q=${encodeURIComponent(q)}`;
    else if (/^CUST-/i.test(q)) window.location.href = `customers.html?q=${encodeURIComponent(q)}`;
    else window.location.href = `vehicles.html?q=${encodeURIComponent(q)}`;
  });

  document.getElementById('adminLogoutBtn')?.addEventListener('click', () => logout('login.html', 'admin'));

  // Live sync notification bell across tabs when localStorage changes
  const refreshNotifBell = () => {
    const b = getAll('bookings');
    const v = getAll('vehicles');
    const u = getAll('users');
    const pCount = b.filter((x) => x.status === 'pending').length;
    const oCount = b.filter((x) => x.status === 'on-trip' && new Date(x.returnDateTime).getTime() < Date.now()).length;
    const cutoff = Date.now() + 15 * 24 * 60 * 60 * 1000;
    const dCount = v.filter((x) =>
      [x.insuranceExpiry, x.pucExpiry, x.nextServiceDueDate].filter(Boolean).some((d) => new Date(d).getTime() <= cutoff)
    ).length;
    const kCount = u.filter((x) => x.role === 'user' && x.kycStatus === 'pending').length;
    const total = pCount + oCount + dCount + kCount;

    const btn = document.getElementById('adminNotifBtn');
    const drop = document.getElementById('adminNotifDropdown');
    if (btn) {
      let badge = btn.querySelector('.notif-count');
      if (total > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'notif-count';
          btn.appendChild(badge);
        }
        badge.textContent = String(total);
      } else if (badge) {
        badge.remove();
      }
    }
    if (drop) {
      drop.innerHTML = `
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Operations Alerts (${total})</div>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;">
          <a href="dashboard.html#pending-section" style="display:flex;justify-content:space-between;">
            <span>Pending booking approvals</span><strong>${pCount}</strong>
          </a>
          <a href="rentals.html" style="display:flex;justify-content:space-between;">
            <span>Overdue returns</span><strong>${oCount}</strong>
          </a>
          <a href="maintenance.html" style="display:flex;justify-content:space-between;">
            <span>Service/Insurance/PUC due (15d)</span><strong>${dCount}</strong>
          </a>
          <a href="customers.html" style="display:flex;justify-content:space-between;">
            <span>Unverified customer KYC</span><strong>${kCount}</strong>
          </a>
        </div>
      `;
    }
  };
  window.addEventListener('storage', refreshNotifBell);

  refreshIcons();
  return session;
}

