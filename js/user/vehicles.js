/**
 * FleetDrive — Vehicles Catalog & Filters (js/user/vehicles.js)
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

initCustomerLayout({ activeNav: 'vehicles' });

const vehicles = getAll('vehicles').filter((v) => v.status !== 'inactive');

const els = {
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

let urlPickup = '';
let urlReturn = '';

function populateBrands() {
  const brands = [...new Set(vehicles.map((v) => v.brand))].sort();
  brands.forEach((b) => {
    const opt = document.createElement('option');
    opt.value = b;
    opt.textContent = b;
    els.brand.appendChild(opt);
  });
}

function readFiltersFromUrl() {
  const p = new URLSearchParams(window.location.search);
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
  els.priceVal.textContent = formatCurrency(els.maxPrice.value);
}

function syncUrl() {
  const p = new URLSearchParams();
  if (els.category.value) p.set('category', els.category.value);
  if (els.hub.value) p.set('hub', els.hub.value);
  if (Number(els.maxPrice.value) < 6500) p.set('maxPrice', els.maxPrice.value);
  if (els.fuel.value) p.set('fuel', els.fuel.value);
  if (els.transmission.value) p.set('transmission', els.transmission.value);
  if (els.seats.value) p.set('seats', els.seats.value);
  if (els.brand.value) p.set('brand', els.brand.value);
  if (els.search.value.trim()) p.set('q', els.search.value.trim());
  if (els.sort.value !== 'popular') p.set('sort', els.sort.value);
  if (els.availOnly.checked) p.set('available', '1');
  if (urlPickup) p.set('pickup', urlPickup);
  if (urlReturn) p.set('return', urlReturn);
  const qs = p.toString();
  history.replaceState(null, '', qs ? `vehicles.html?${qs}` : 'vehicles.html');
}

function renderActiveChips() {
  const chips = [];
  if (els.category.value) chips.push({ key: 'category', label: `Category: ${categoryLabel(els.category.value)}` });
  if (els.hub.value) chips.push({ key: 'hub', label: `Hub: ${els.hub.value}` });
  if (Number(els.maxPrice.value) < 6500) chips.push({ key: 'maxPrice', label: `Max ${formatCurrency(els.maxPrice.value)}/day` });
  if (els.fuel.value) chips.push({ key: 'fuel', label: `Fuel: ${els.fuel.value}` });
  if (els.transmission.value) chips.push({ key: 'transmission', label: els.transmission.value });
  if (els.seats.value) chips.push({ key: 'seats', label: `${els.seats.value}+ Seats` });
  if (els.brand.value) chips.push({ key: 'brand', label: els.brand.value });
  if (els.availOnly.checked) chips.push({ key: 'available', label: 'Available only' });
  if (urlPickup && urlReturn) chips.push({ key: 'dates', label: 'Selected trip dates' });

  els.chips.innerHTML = chips
    .map(
      (c) => `<button type="button" class="filter-chip" data-clear="${c.key}">${escapeHtml(c.label)} &times;</button>`
    )
    .join('');

  els.chips.querySelectorAll('[data-clear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-clear');
      if (k === 'category') els.category.value = '';
      if (k === 'hub') els.hub.value = '';
      if (k === 'maxPrice') {
        els.maxPrice.value = '6500';
        els.priceVal.textContent = formatCurrency(6500);
      }
      if (k === 'fuel') els.fuel.value = '';
      if (k === 'transmission') els.transmission.value = '';
      if (k === 'seats') els.seats.value = '';
      if (k === 'brand') els.brand.value = '';
      if (k === 'available') els.availOnly.checked = false;
      if (k === 'dates') {
        urlPickup = '';
        urlReturn = '';
      }
      applyFilters();
    });
  });
}

function applyFilters() {
  syncUrl();
  renderActiveChips();

  const q = els.search.value.trim().toLowerCase();
  const maxP = Number(els.maxPrice.value);
  const minS = Number(els.seats.value) || 0;
  const checkStart = urlPickup || new Date().toISOString();
  const checkEnd = urlReturn || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  let filtered = vehicles.filter((v) => {
    if (els.category.value && v.category !== els.category.value) return false;
    if (els.hub.value && v.hub !== els.hub.value) return false;
    if (v.pricePerDay > maxP) return false;
    if (els.fuel.value && v.fuel !== els.fuel.value) return false;
    if (els.transmission.value && v.transmission !== els.transmission.value) return false;
    if (minS && v.seats < minS) return false;
    if (els.brand.value && v.brand !== els.brand.value) return false;

    const isAvail = checkVehicleAvailability(v.id, checkStart, checkEnd).available;
    if (els.availOnly.checked && !isAvail) return false;

    if (q) {
      const hay = `${v.name} ${v.brand} ${v.registrationNo} ${v.hub}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortMode = els.sort.value;
  if (sortMode === 'price-asc') {
    filtered.sort((a, b) => a.pricePerDay - b.pricePerDay);
  } else if (sortMode === 'price-desc') {
    filtered.sort((a, b) => b.pricePerDay - a.pricePerDay);
  } else {
    filtered.sort((a, b) => {
      const aAvail = checkVehicleAvailability(a.id, checkStart, checkEnd).available;
      const bAvail = checkVehicleAvailability(b.id, checkStart, checkEnd).available;
      if (aAvail && !bAvail) return -1;
      if (!aAvail && bAvail) return 1;
      return 0;
    });
  }

  els.count.textContent = `${filtered.length} vehicle${filtered.length === 1 ? '' : 's'} found`;

  if (filtered.length === 0) {
    els.grid.innerHTML = '';
    els.empty.hidden = false;
    refreshIcons();
    return;
  }

  els.empty.hidden = true;
  const dateParams =
    urlPickup && urlReturn
      ? `&pickup=${encodeURIComponent(urlPickup)}&return=${encodeURIComponent(urlReturn)}`
      : '';

  els.grid.innerHTML = filtered
    .map((v) => {
      const fallback = getVehiclePlaceholderSvg(v.category);
      const canBook = checkVehicleAvailability(v.id, checkStart, checkEnd).available;
      const badgeStatus =
        v.status === 'maintenance' || v.status === 'on-trip' ? v.status : canBook ? 'available' : 'booked';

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
              <div class="text-xs text-muted">${escapeHtml(v.hub)} &bull; ${escapeHtml(v.registrationNo)}</div>
            </div>
            <div class="vehicle-specs-row">
              <span class="vehicle-spec-item"><i data-lucide="users" style="width:14px;height:14px;"></i> ${v.seats} Seats</span>
              <span class="vehicle-spec-item"><i data-lucide="fuel" style="width:14px;height:14px;"></i> ${escapeHtml(v.fuel)}</span>
              <span class="vehicle-spec-item"><i data-lucide="settings-2" style="width:14px;height:14px;"></i> ${escapeHtml(v.transmission)}</span>
            </div>
            <div class="vehicle-card-footer">
              <div class="vehicle-price">${formatCurrency(v.pricePerDay)}<span> / day</span></div>
              <div class="vehicle-card-actions">
                <a href="vehicle.html?id=${encodeURIComponent(v.id)}${dateParams}" class="btn btn-secondary btn-sm">View details</a>
                ${
                  canBook
                    ? `<a href="user/book.html?id=${encodeURIComponent(v.id)}${dateParams}" class="btn btn-primary btn-sm">Book now</a>`
                    : `<button type="button" class="btn btn-secondary btn-sm" disabled>Unavailable</button>`
                }
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  refreshIcons();
}

function clearAllFilters() {
  els.category.value = '';
  els.hub.value = '';
  els.maxPrice.value = '6500';
  els.priceVal.textContent = formatCurrency(6500);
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

function renderSkeletons() {
  els.grid.innerHTML = Array.from({ length: 6 })
    .map(
      () => `
      <div class="card" style="overflow:hidden;">
        <div class="skeleton" style="width:100%;aspect-ratio:16/9;"></div>
        <div style="padding:16px;display:flex;flex-direction:column;gap:10px;">
          <div class="skeleton" style="height:20px;width:70%;"></div>
          <div class="skeleton" style="height:14px;width:45%;"></div>
          <div class="skeleton" style="height:32px;width:100%;margin-top:8px;"></div>
        </div>
      </div>
    `
    )
    .join('');
}

populateBrands();
readFiltersFromUrl();
renderSkeletons();

setTimeout(() => {
  applyFilters();
}, 140);

[els.category, els.hub, els.fuel, els.transmission, els.seats, els.brand, els.sort, els.availOnly].forEach((el) =>
  el.addEventListener('change', applyFilters)
);
els.maxPrice.addEventListener('input', () => {
  els.priceVal.textContent = formatCurrency(els.maxPrice.value);
  applyFilters();
});
els.search.addEventListener('input', applyFilters);
document.getElementById('clearFiltersBtn').addEventListener('click', clearAllFilters);
document.getElementById('emptyClearBtn').addEventListener('click', clearAllFilters);

// Mobile filter drawer
document.getElementById('openFilterBtn')?.addEventListener('click', () => els.panel.classList.add('is-open'));
document.getElementById('closeFilterBtn')?.addEventListener('click', () => els.panel.classList.remove('is-open'));

