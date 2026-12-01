/**
 * FleetDrive — Shared Customer Portal Header & Footer (js/user/layout.js)
 *
 * Uses relative paths so the site works from any Live Server root.
 */

import { getSession, logout, getRootPrefix } from '../auth.js';
import { escapeHtml, refreshIcons } from '../ui.js';

export function initCustomerLayout({ activeNav = '', transparentHero = false } = {}) {
  const prefix = getRootPrefix();
  const session = getSession('user');
  const isUser = session && session.role === 'user';

  const headerMount = document.getElementById('siteHeader');
  if (headerMount) {
    headerMount.className = `site-header${transparentHero ? ' is-transparent' : ''}`;
    const logoSrc = transparentHero ? `${prefix}images/brand/logo-light.svg` : `${prefix}images/brand/logo.svg`;

    const authHtml = isUser
      ? `
        <div class="user-menu">
          <button type="button" class="user-menu-trigger" id="userMenuBtn" aria-expanded="false" aria-haspopup="true">
            <span class="user-avatar">${escapeHtml(session.name.charAt(0).toUpperCase())}</span>
            <span>${escapeHtml(session.name.split(' ')[0])}</span>
            <i data-lucide="chevron-down" style="width:14px;height:14px;"></i>
          </button>
          <div class="user-dropdown" id="userDropdown" hidden>
            <div class="user-dropdown-header">
              <div style="font-weight:600;font-size:13px;">${escapeHtml(session.name)}</div>
              <div class="text-xs text-muted">${escapeHtml(session.email)}</div>
            </div>
            <a class="user-dropdown-item" href="${prefix}user/dashboard.html">
              <i data-lucide="calendar-check" style="width:15px;height:15px;"></i> My Bookings
            </a>
            <a class="user-dropdown-item" href="${prefix}user/profile.html">
              <i data-lucide="user" style="width:15px;height:15px;"></i> Profile &amp; KYC
            </a>
            <a class="user-dropdown-item" href="${prefix}user/payments.html">
              <i data-lucide="receipt" style="width:15px;height:15px;"></i> My Payments
            </a>
            <button type="button" class="user-dropdown-item is-danger" id="userLogoutBtn">
              <i data-lucide="log-out" style="width:15px;height:15px;"></i> Logout
            </button>
          </div>
        </div>
      `
      : `
        <div class="desktop-auth" style="display:flex;gap:8px;">
          <a href="${prefix}auth/login.html" class="btn btn-secondary btn-sm">Login</a>
          <a href="${prefix}auth/register.html" class="btn btn-primary btn-sm">Sign up</a>
        </div>
      `;

    const mobileAuthHtml = isUser
      ? `
        <a href="${prefix}user/dashboard.html" class="nav-link">My Bookings</a>
        <a href="${prefix}user/profile.html" class="nav-link">Profile &amp; KYC</a>
        <a href="${prefix}user/payments.html" class="nav-link">My Payments</a>
        <button type="button" class="btn btn-danger btn-sm" id="mobileLogoutBtn">Logout</button>
      `
      : `
        <div style="display:flex;gap:8px;padding-top:8px;">
          <a href="${prefix}auth/login.html" class="btn btn-secondary btn-block">Login</a>
          <a href="${prefix}auth/register.html" class="btn btn-primary btn-block">Sign up</a>
        </div>
      `;

    headerMount.innerHTML = `
      <div class="container nav-inner">
        <a href="${prefix}index.html" class="brand-link" aria-label="FleetDrive Home">
          <img src="${logoSrc}" alt="FleetDrive" class="brand-logo" id="headerLogoImg" width="162" height="36">
        </a>
        <nav class="nav-links" aria-label="Primary navigation">
          <a href="${prefix}index.html" class="nav-link ${activeNav === 'home' ? 'active' : ''}">Home</a>
          <a href="${prefix}vehicles.html" class="nav-link ${activeNav === 'vehicles' ? 'active' : ''}">Vehicles</a>
          <a href="${prefix}index.html#how-it-works" class="nav-link">How it works</a>
          <a href="${prefix}about.html" class="nav-link ${activeNav === 'about' ? 'active' : ''}">About</a>
          <a href="${prefix}contact.html" class="nav-link ${activeNav === 'contact' ? 'active' : ''}">Contact</a>
        </nav>
        <div class="nav-actions">
          ${authHtml}
          <button type="button" class="nav-toggle" id="mobileNavToggle" aria-label="Open menu" aria-expanded="false">
            <i data-lucide="menu" style="width:20px;height:20px;"></i>
          </button>
        </div>
      </div>
      <div class="mobile-nav-drawer" id="mobileNavDrawer">
        <a href="${prefix}index.html" class="nav-link">Home</a>
        <a href="${prefix}vehicles.html" class="nav-link">Vehicles</a>
        <a href="${prefix}index.html#how-it-works" class="nav-link">How it works</a>
        <a href="${prefix}about.html" class="nav-link">About</a>
        <a href="${prefix}contact.html" class="nav-link">Contact</a>
        ${mobileAuthHtml}
      </div>
    `;

    // Dropdown toggle
    const menuBtn = document.getElementById('userMenuBtn');
    const dropdown = document.getElementById('userDropdown');
    if (menuBtn && dropdown) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !dropdown.hidden;
        dropdown.hidden = isOpen;
        menuBtn.setAttribute('aria-expanded', String(!isOpen));
      });
      document.addEventListener('click', () => {
        dropdown.hidden = true;
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    }

    // Logout handlers
    document.getElementById('userLogoutBtn')?.addEventListener('click', () => logout(`${prefix}index.html`, 'user'));
    document.getElementById('mobileLogoutBtn')?.addEventListener('click', () => logout(`${prefix}index.html`, 'user'));

    // Mobile drawer toggle
    const navToggle = document.getElementById('mobileNavToggle');
    const mobileDrawer = document.getElementById('mobileNavDrawer');
    if (navToggle && mobileDrawer) {
      navToggle.addEventListener('click', () => {
        const open = mobileDrawer.classList.toggle('is-open');
        navToggle.setAttribute('aria-expanded', String(open));
      });
    }

    // Scroll behavior for transparent hero header
    if (transparentHero) {
      const logoEl = document.getElementById('headerLogoImg');
      const onScroll = () => {
        const scrolled = window.scrollY > 40;
        headerMount.classList.toggle('is-scrolled', scrolled);
        if (logoEl) {
          logoEl.src = scrolled ? `${prefix}images/brand/logo.svg` : `${prefix}images/brand/logo-light.svg`;
        }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  const footerMount = document.getElementById('siteFooter');
  if (footerMount) {
    footerMount.className = 'site-footer no-print';
    footerMount.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <img src="${prefix}images/brand/logo-light.svg" alt="FleetDrive" class="brand-logo" width="162" height="36" style="margin-bottom:12px;">
            <p class="text-sm" style="color:#94A3B8;max-width:280px;">
              Self-drive cars &amp; two-wheelers across Mathura and Vrindavan. Transparent pricing, zero hidden charges.
            </p>
          </div>
          <div>
            <div class="footer-heading">Explore</div>
            <ul class="footer-list">
              <li><a href="${prefix}vehicles.html">All Vehicles</a></li>
              <li><a href="${prefix}vehicles.html?category=suv">SUVs &amp; 4x4</a></li>
              <li><a href="${prefix}vehicles.html?category=sedan">Executive Sedans</a></li>
              <li><a href="${prefix}vehicles.html?category=two-wheeler">Bikes &amp; Scooters</a></li>
            </ul>
          </div>
          <div>
            <div class="footer-heading">Mathura Hubs</div>
            <ul class="footer-list">
              <li>Mathura Cantt Hub</li>
              <li>Mathura Junction Hub</li>
              <li>NH-19 Highway Hub</li>
              <li>Vrindavan Gate Hub</li>
            </ul>
          </div>
          <div>
            <div class="footer-heading">Support</div>
            <ul class="footer-list">
              <li><a href="${prefix}about.html">About FleetDrive</a></li>
              <li><a href="${prefix}contact.html">Contact &amp; Helpline</a></li>
              <li><a href="${prefix}user/dashboard.html">My Bookings</a></li>
              <li>+91 565 240 0123 (24&times;7)</li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; 2026 FleetDrive – Vehicle Rental &amp; Fleet Management System (Academic Demo).</span>
          <a href="${prefix}admin/login.html" class="staff-login-link">Staff login &rarr;</a>
        </div>
      </div>
    `;
  }

  refreshIcons();
}

