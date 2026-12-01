/**
 * FleetDrive — Customer Home Page (js/user/home.js)
 */

import { getAll, checkVehicleAvailability } from '../db.js';
import {
  formatCurrency,
  statusBadge,
  categoryLabel,
  getVehiclePlaceholderSvg,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initCustomerLayout } from './layout.js';

initCustomerLayout({ activeNav: 'home', transparentHero: true });

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function setupHeroSearch() {
  const pickupEl = document.getElementById('heroPickup');
  const returnEl = document.getElementById('heroReturn');
  const form = document.getElementById('heroSearchForm');

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const plus3Days = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  tomorrow.setHours(10, 0, 0, 0);
  plus3Days.setHours(10, 0, 0, 0);

  if (pickupEl) pickupEl.value = toLocalInputValue(tomorrow);
  if (returnEl) returnEl.value = toLocalInputValue(plus3Days);

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const hub = document.getElementById('heroHub').value;
    const category = document.getElementById('heroCategory').value;
    if (hub) params.set('hub', hub);
    if (category) params.set('category', category);
    if (pickupEl.value) params.set('pickup', pickupEl.value);
    if (returnEl.value) params.set('return', returnEl.value);
    window.location.href = `vehicles.html?${params.toString()}`;
  });
}

function renderCategories(vehicles) {
  const mount = document.getElementById('categoryGrid');
  if (!mount) return;

  const categories = [
    { key: 'hatchback', title: 'Hatchbacks', img: 'images/vehicles/maruti-swift.jpg' },
    { key: 'sedan', title: 'Sedans', img: 'images/vehicles/volkswagen-virtus.jpg' },
    { key: 'suv', title: 'SUVs & 4x4', img: 'images/vehicles/hyundai-creta.jpg' },
    { key: 'two-wheeler', title: 'Two-Wheelers', img: 'images/vehicles/royal-enfield-meteor.jpg' },
  ];

  mount.innerHTML = categories
    .map((cat) => {
      const items = vehicles.filter((v) => v.category === cat.key && v.status !== 'inactive');
      const minPrice = items.length ? Math.min(...items.map((v) => v.pricePerDay)) : 0;
      const fallback = getVehiclePlaceholderSvg(cat.key);
      return `
        <a href="vehicles.html?category=${cat.key}" class="category-tile">
          <div class="vehicle-media">
            <img src="${cat.img}" alt="${escapeHtml(cat.title)}" width="400" height="225" loading="lazy"
                 onerror="this.onerror=null;this.src='${fallback}'">
          </div>
          <div class="category-tile-body">
            <div>
              <h4 style="font-size:17px;">${escapeHtml(cat.title)}</h4>
              <span class="text-xs text-muted">${items.length} vehicles</span>
            </div>
            <span class="badge badge-category">from ${formatCurrency(minPrice)}/day</span>
          </div>
        </a>
      `;
    })
    .join('');
}

function renderFeatured(vehicles) {
  const mount = document.getElementById('featuredGrid');
  const subtitle = document.getElementById('featuredSubtitle');
  if (!mount) return;

  const nowIso = new Date().toISOString();
  const todayEndIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const active = vehicles.filter((v) => v.status !== 'inactive');
  const isAvailToday = (v) => checkVehicleAvailability(v.id, nowIso, todayEndIso).available;
  const availableCount = active.filter(isAvailToday).length;
  if (subtitle) {
    subtitle.textContent = `${availableCount} of ${active.length} vehicles available today for instant booking`;
  }

  // Show available vehicles first, then others (6 cards total)
  const sorted = [...active].sort((a, b) => {
    const aAvail = isAvailToday(a);
    const bAvail = isAvailToday(b);
    if (aAvail && !bAvail) return -1;
    if (!aAvail && bAvail) return 1;
    return 0;
  });

  const featured = sorted.slice(0, 6);

  mount.innerHTML = featured
    .map((v) => {
      const fallback = getVehiclePlaceholderSvg(v.category);
      const isAvail = isAvailToday(v);
      const badgeStatus =
        v.status === 'maintenance' || v.status === 'on-trip' ? v.status : isAvail ? 'available' : 'booked';
      return `
        <article class="vehicle-card">
          <div class="vehicle-media">
            <img src="${escapeHtml(v.image)}" alt="${escapeHtml(v.name)}" width="400" height="225" loading="lazy"
                 onerror="this.onerror=null;this.src='${fallback}'">
            <div class="vehicle-card-badges">
              <span class="badge badge-category">${escapeHtml(categoryLabel(v.category))}</span>
              ${statusBadge(badgeStatus)}
            </div>
          </div>
          <div class="vehicle-card-body">
            <div>
              <h3 class="vehicle-card-title">${escapeHtml(v.name)}</h3>
              <div class="text-xs text-muted">${escapeHtml(v.hub)}</div>
            </div>
            <div class="vehicle-specs-row">
              <span class="vehicle-spec-item"><i data-lucide="users" style="width:14px;height:14px;"></i> ${v.seats} Seats</span>
              <span class="vehicle-spec-item"><i data-lucide="fuel" style="width:14px;height:14px;"></i> ${escapeHtml(v.fuel)}</span>
              <span class="vehicle-spec-item"><i data-lucide="settings-2" style="width:14px;height:14px;"></i> ${escapeHtml(v.transmission)}</span>
            </div>
            <div class="vehicle-card-footer">
              <div class="vehicle-price">${formatCurrency(v.pricePerDay)}<span> / day</span></div>
              <div class="vehicle-card-actions">
                <a href="vehicle.html?id=${encodeURIComponent(v.id)}" class="btn btn-secondary btn-sm">View</a>
                ${
                  isAvail
                    ? `<a href="user/book.html?id=${encodeURIComponent(v.id)}" class="btn btn-primary btn-sm">Book now</a>`
                    : `<button type="button" class="btn btn-secondary btn-sm" disabled>Unavailable</button>`
                }
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function setupFaqAccordion() {
  const list = document.getElementById('faqList');
  if (!list) return;
  list.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const panel = btn.nextElementSibling;
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      if (panel) panel.hidden = expanded;
    });
  });
}

const vehicles = getAll('vehicles');
setupHeroSearch();
renderCategories(vehicles);
renderFeatured(vehicles);
setupFaqAccordion();
refreshIcons();

