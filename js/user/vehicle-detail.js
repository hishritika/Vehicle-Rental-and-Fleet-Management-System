/**
 * FleetDrive — Vehicle Detail Page (js/user/vehicle-detail.js)
 */

import {
  getAll,
  getById,
  checkVehicleAvailability,
  calculateRentalDays,
  computeBookingPricing,
} from '../db.js';
import { getSession } from '../auth.js';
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

const params = new URLSearchParams(window.location.search);
const vehicleId = params.get('id');
const mount = document.getElementById('vehicleDetailMount');
const vehicles = getAll('vehicles');
const vehicle = (vehicleId && getById('vehicles', vehicleId)) || vehicles[0];

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

if (!vehicle) {
  mount.innerHTML = `<div class="empty-state" style="margin-top:24px;"><h4>Vehicle not found</h4><a href="vehicles.html" class="btn btn-primary" style="margin-top:12px;">Back to Fleet</a></div>`;
} else {
  document.title = `${vehicle.name} — FleetDrive`;
  document.getElementById('breadcrumbName').textContent = vehicle.name;

  const fallback = getVehiclePlaceholderSvg(vehicle.category);
  const deposit = vehicle.category === 'two-wheeler' ? 2000 : 5000;

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const plus3 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  tomorrow.setHours(10, 0, 0, 0);
  plus3.setHours(10, 0, 0, 0);

  const initPickup = params.get('pickup') || toLocalInputValue(tomorrow);
  const initReturn = params.get('return') || toLocalInputValue(plus3);

  mount.innerHTML = `
    <div class="detail-layout">
      <div style="display:flex;flex-direction:column;gap:24px;">
        <div class="card" style="overflow:hidden;">
          <div class="vehicle-media">
            <img src="${escapeHtml(vehicle.image)}" alt="${escapeHtml(vehicle.name)}" width="800" height="450"
                 onerror="this.onerror=null;this.src='${fallback}'">
          </div>
          <div class="card-padded">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;gap:8px;margin-bottom:8px;">
                  <span class="badge badge-category">${escapeHtml(categoryLabel(vehicle.category))}</span>
                  ${statusBadge(vehicle.status)}
                </div>
                <h2>${escapeHtml(vehicle.name)}</h2>
                <p class="text-sm text-muted" style="margin-top:4px;">
                  Hub: <strong>${escapeHtml(vehicle.hub)}</strong> &bull; Plate: <code>${escapeHtml(vehicle.registrationNo)}</code>
                </p>
              </div>
              <div style="text-align:right;">
                <div class="vehicle-price" style="font-size:28px;">${formatCurrency(vehicle.pricePerDay)}<span> / day</span></div>
                <div class="text-xs text-muted">Excl. 18% GST</div>
              </div>
            </div>

            <div class="spec-grid" style="margin-top:24px;">
              <div class="spec-tile">
                <div class="text-xs text-muted">Seats</div>
                <strong>${vehicle.seats} Persons</strong>
              </div>
              <div class="spec-tile">
                <div class="text-xs text-muted">Fuel Type</div>
                <strong>${escapeHtml(vehicle.fuel)}</strong>
              </div>
              <div class="spec-tile">
                <div class="text-xs text-muted">Transmission</div>
                <strong>${escapeHtml(vehicle.transmission)}</strong>
              </div>
              <div class="spec-tile">
                <div class="text-xs text-muted">Mileage</div>
                <strong>${escapeHtml(vehicle.mileage || '18 km/l')}</strong>
              </div>
            </div>

            <div style="margin-top:24px;">
              <h4 style="margin-bottom:10px;">Included Features</h4>
              <ul class="features-list">
                ${(vehicle.features || []).map((f) => `<li class="feature-pill">${escapeHtml(f)}</li>`).join('')}
              </ul>
            </div>
          </div>
        </div>

        <div class="card card-padded">
          <h4 style="margin-bottom:12px;">Rental Terms &amp; Policies</h4>
          <div class="spec-grid">
            <div class="spec-tile">
              <div class="text-xs text-muted">Fuel Policy</div>
              <div class="text-sm"><strong>Same-to-Same</strong> (return at pickup level)</div>
            </div>
            <div class="spec-tile">
              <div class="text-xs text-muted">Kilometer Limit</div>
              <div class="text-sm"><strong>300 km / day</strong> (₹10/km extra)</div>
            </div>
            <div class="spec-tile">
              <div class="text-xs text-muted">Security Deposit</div>
              <div class="text-sm"><strong>${formatCurrency(deposit)}</strong> (100% refundable)</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Sticky Booking Card -->
      <aside class="card card-padded detail-booking-card">
        <h4 style="margin-bottom:4px;">Book this vehicle</h4>
        <p class="text-xs text-muted" style="margin-bottom:16px;">Instant availability &amp; live fare calculation</p>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="form-group">
            <label class="form-label" for="detailPickup">Pickup Date &amp; Time</label>
            <input type="datetime-local" id="detailPickup" class="form-control" value="${escapeHtml(initPickup)}">
          </div>
          <div class="form-group">
            <label class="form-label" for="detailReturn">Return Date &amp; Time</label>
            <input type="datetime-local" id="detailReturn" class="form-control" value="${escapeHtml(initReturn)}">
          </div>
        </div>

        <div id="availabilityBox" style="margin-top:14px;"></div>

        <div id="priceBreakdown" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--color-border);display:flex;flex-direction:column;gap:8px;font-size:14px;"></div>

        <button type="button" id="proceedBookBtn" class="btn btn-primary btn-lg btn-block" style="margin-top:18px;">
          Book now
        </button>
      </aside>
    </div>
  `;

  const pickupInput = document.getElementById('detailPickup');
  const returnInput = document.getElementById('detailReturn');
  const availBox = document.getElementById('availabilityBox');
  const priceBox = document.getElementById('priceBreakdown');
  const bookBtn = document.getElementById('proceedBookBtn');

  function updateSummary() {
    const avail = checkVehicleAvailability(vehicle.id, pickupInput.value, returnInput.value);
    const days = calculateRentalDays(pickupInput.value, returnInput.value);
    const pricing = computeBookingPricing(vehicle, days, [], '');

    if (avail.available) {
      availBox.innerHTML = `<div class="badge badge-available">Available for selected dates</div>`;
      bookBtn.disabled = false;
    } else {
      availBox.innerHTML = `<div class="badge badge-maintenance">${escapeHtml(avail.reason)}</div>`;
      bookBtn.disabled = true;
    }

    priceBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;">
        <span class="text-muted">${formatCurrency(vehicle.pricePerDay)} &times; ${pricing.days} day${pricing.days > 1 ? 's' : ''}</span>
        <strong>${formatCurrency(pricing.baseAmount)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span class="text-muted">GST (18%)</span>
        <strong>${formatCurrency(pricing.gst)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid var(--color-border);font-size:16px;">
        <strong>Total Payable</strong>
        <strong>${formatCurrency(pricing.total)}</strong>
      </div>
      <div class="text-xs text-muted">
        + ${formatCurrency(pricing.securityDeposit)} refundable security deposit at pickup
      </div>
    `;
  }

  pickupInput.addEventListener('change', updateSummary);
  returnInput.addEventListener('change', updateSummary);
  updateSummary();

  bookBtn.addEventListener('click', () => {
    const targetUrl = `user/book.html?id=${encodeURIComponent(vehicle.id)}&pickup=${encodeURIComponent(pickupInput.value)}&return=${encodeURIComponent(returnInput.value)}`;
    const session = getSession('user');
    if (!session || session.role !== 'user') {
      window.location.href = `auth/login.html?redirect=${encodeURIComponent(`../${targetUrl}`)}`;
      return;
    }
    window.location.href = targetUrl;
  });

  // Similar vehicles
  const similar = vehicles
    .filter((v) => v.category === vehicle.category && v.id !== vehicle.id && v.status !== 'inactive')
    .slice(0, 3);
  document.getElementById('similarGrid').innerHTML = similar
    .map((v) => {
      const fb = getVehiclePlaceholderSvg(v.category);
      return `
        <article class="vehicle-card">
          <div class="vehicle-media">
            <img src="${escapeHtml(v.image)}" alt="${escapeHtml(v.name)}" width="400" height="225" loading="lazy"
                 onerror="this.onerror=null;this.src='${fb}'">
            <div class="vehicle-card-badges">
              <span class="badge badge-category">${escapeHtml(categoryLabel(v.category))}</span>
              ${statusBadge(v.status)}
            </div>
          </div>
          <div class="vehicle-card-body">
            <h4 class="vehicle-card-title">${escapeHtml(v.name)}</h4>
            <div class="text-xs text-muted">${escapeHtml(v.hub)}</div>
            <div class="vehicle-card-footer">
              <div class="vehicle-price">${formatCurrency(v.pricePerDay)}<span> / day</span></div>
              <a href="vehicle.html?id=${encodeURIComponent(v.id)}" class="btn btn-secondary btn-sm">View details</a>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

refreshIcons();

