/**
 * FleetDrive — 3-Step Booking & Checkout (js/user/book.js)
 */

import {
  getAll,
  getById,
  insert,
  update,
  nextId,
  logActivity,
  checkVehicleAvailability,
  calculateRentalDays,
  computeBookingPricing,
  EXTRAS_CATALOG,
} from '../db.js';
import { requireRole } from '../auth.js';
import {
  formatCurrency,
  formatDateTime,
  categoryLabel,
  getVehiclePlaceholderSvg,
  showToast,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initCustomerLayout } from './layout.js';

const session = requireRole('user');
if (!session) throw new Error('Redirecting to login');

initCustomerLayout();

const params = new URLSearchParams(window.location.search);
const vehicles = getAll('vehicles');
const vehicle =
  (params.get('id') && getById('vehicles', params.get('id'))) ||
  vehicles.find((v) => v.status === 'available') ||
  vehicles[0];

const userRecord = getById('users', session.id);

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// DOM refs
const hubEl = document.getElementById('bookHub');
const pickupEl = document.getElementById('bookPickup');
const returnEl = document.getElementById('bookReturn');
const availAlert = document.getElementById('bookAvailAlert');
const suggestionsEl = document.getElementById('bookSuggestions');
const couponInput = document.getElementById('couponInput');
const couponMsg = document.getElementById('couponMsg');
const summaryCard = document.getElementById('orderSummaryCard');

let appliedCoupon = '';
let currentStep = 1;

// Initialize dates & hub
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
const plus3 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
tomorrow.setHours(10, 0, 0, 0);
plus3.setHours(10, 0, 0, 0);

hubEl.value = vehicle.hub || 'Mathura Cantt';
pickupEl.value = params.get('pickup') || toLocalInputValue(tomorrow);
returnEl.value = params.get('return') || toLocalInputValue(plus3);

if (vehicle.category !== 'two-wheeler') {
  document.getElementById('helmetOption').hidden = true;
}

// Pre-fill Driver Details
document.getElementById('driverName').value = userRecord?.name || session.name;
document.getElementById('driverPhone').value = userRecord?.phone || '';
document.getElementById('driverDl').value = userRecord?.dlNumber || '';
document.getElementById('driverDlExpiry').value = userRecord?.dlExpiry || '';

function getSelectedExtras() {
  return Array.from(document.querySelectorAll('.extra-cb:checked')).map((cb) => cb.value);
}

function getPricing() {
  const days = calculateRentalDays(pickupEl.value, returnEl.value);
  return computeBookingPricing(vehicle, days, getSelectedExtras(), appliedCoupon);
}

function renderSummary() {
  const pricing = getPricing();
  const fallback = getVehiclePlaceholderSvg(vehicle.category);
  const extrasRows = getSelectedExtras()
    .map((id) => {
      const ex = EXTRAS_CATALOG[id];
      if (!ex) return '';
      return `
        <div style="display:flex;justify-content:space-between;">
          <span class="text-muted">${escapeHtml(ex.label)}</span>
          <span>${ex.ratePerDay === 0 ? 'Free' : formatCurrency(ex.ratePerDay * pricing.days)}</span>
        </div>
      `;
    })
    .join('');

  summaryCard.innerHTML = `
    <div class="vehicle-media" style="border-radius:8px;margin-bottom:14px;">
      <img src="${escapeHtml(vehicle.image)}" alt="${escapeHtml(vehicle.name)}" width="400" height="225"
           onerror="this.onerror=null;this.src='${fallback}'">
    </div>
    <span class="badge badge-category">${escapeHtml(categoryLabel(vehicle.category))}</span>
    <h4 style="margin-top:6px;">${escapeHtml(vehicle.name)}</h4>
    <div class="text-xs text-muted" style="margin-bottom:14px;">${escapeHtml(hubEl.value)} &bull; ${escapeHtml(vehicle.registrationNo)}</div>

    <div style="display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid var(--color-border);font-size:14px;">
      <div style="display:flex;justify-content:space-between;">
        <span class="text-muted">Duration</span>
        <strong>${pricing.days} day${pricing.days > 1 ? 's' : ''}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span class="text-muted">Base fare (${formatCurrency(vehicle.pricePerDay)}/day)</span>
        <span>${formatCurrency(pricing.baseAmount)}</span>
      </div>
      ${extrasRows}
      ${
        pricing.discount > 0
          ? `<div style="display:flex;justify-content:space-between;color:var(--color-available-text);">
               <span>Promo (${pricing.couponApplied})</span>
               <span>-${formatCurrency(pricing.discount)}</span>
             </div>`
          : ''
      }
      <div style="display:flex;justify-content:space-between;">
        <span class="text-muted">GST (18%)</span>
        <span>${formatCurrency(pricing.gst)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid var(--color-border);font-size:17px;">
        <strong>Total Payable</strong>
        <strong>${formatCurrency(pricing.total)}</strong>
      </div>
      <div class="text-xs text-muted">
        Refundable security deposit: <strong>${formatCurrency(pricing.securityDeposit)}</strong> (collected at pickup)
      </div>
    </div>
  `;
}

function checkAvailabilityAndSuggest() {
  const avail = checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
  const nextBtn = document.getElementById('toStep2Btn');

  if (avail.available) {
    availAlert.innerHTML = `<span class="badge badge-available">Available for selected dates</span>`;
    suggestionsEl.innerHTML = '';
    nextBtn.disabled = false;
  } else {
    availAlert.innerHTML = `<span class="badge badge-maintenance">${escapeHtml(avail.reason)}</span>`;
    nextBtn.disabled = true;

    const alts = vehicles
      .filter(
        (v) =>
          v.id !== vehicle.id &&
          v.category === vehicle.category &&
          checkVehicleAvailability(v.id, pickupEl.value, returnEl.value).available
      )
      .slice(0, 2);

    if (alts.length) {
      suggestionsEl.innerHTML = `
        <div class="demo-hint-box" style="margin-top:8px;">
          <strong>Similar available alternatives:</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            ${alts
              .map(
                (a) =>
                  `<a class="btn btn-secondary btn-sm" href="book.html?id=${encodeURIComponent(a.id)}&pickup=${encodeURIComponent(pickupEl.value)}&return=${encodeURIComponent(returnEl.value)}">${escapeHtml(a.name)} (${formatCurrency(a.pricePerDay)}/day)</a>`
              )
              .join('')}
          </div>
        </div>
      `;
    } else {
      suggestionsEl.innerHTML = '';
    }
  }
  renderSummary();
}

function goToStep(step) {
  currentStep = step;
  document.getElementById('step1Panel').hidden = step !== 1;
  document.getElementById('step2Panel').hidden = step !== 2;
  document.getElementById('step3Panel').hidden = step !== 3;
  document.getElementById('successPanel').hidden = step !== 4;

  document.querySelectorAll('#checkoutStepper .stepper-item').forEach((item) => {
    const s = Number(item.getAttribute('data-step'));
    item.classList.toggle('is-active', s === step);
    item.classList.toggle('is-done', s < step);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Listeners Step 1
[hubEl, pickupEl, returnEl].forEach((el) => el.addEventListener('change', checkAvailabilityAndSuggest));
document.querySelectorAll('.extra-cb').forEach((cb) => cb.addEventListener('change', renderSummary));

document.getElementById('applyCouponBtn').addEventListener('click', () => {
  const code = couponInput.value.trim().toUpperCase();
  if (code === 'WELCOME10') {
    appliedCoupon = 'WELCOME10';
    couponMsg.innerHTML = `<span style="color:var(--color-available-text);font-weight:600;">WELCOME10 applied! 10% discount added.</span>`;
  } else {
    appliedCoupon = '';
    couponMsg.innerHTML = `<span style="color:var(--color-danger);">Invalid code. Try WELCOME10.</span>`;
  }
  renderSummary();
});

document.getElementById('toStep2Btn').addEventListener('click', () => {
  const avail = checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
  if (!avail.available) {
    showToast(avail.reason, 'error');
    return;
  }
  goToStep(2);
});

// Listeners Step 2
document.getElementById('backTo1Btn').addEventListener('click', () => goToStep(1));
document.getElementById('toStep3Btn').addEventListener('click', () => {
  const dlInput = document.getElementById('driverDl');
  const dlExpInput = document.getElementById('driverDlExpiry');
  const termsCb = document.getElementById('acceptTermsCb');
  const dlErr = document.getElementById('driverDlErr');
  const expErr = document.getElementById('driverDlExpiryErr');
  const termsErr = document.getElementById('termsErr');

  dlErr.textContent = '';
  expErr.textContent = '';
  termsErr.textContent = '';

  const dl = dlInput.value.trim().toUpperCase();
  const exp = dlExpInput.value;
  let ok = true;

  if (!/^[A-Z]{2}[- ]?\d{2}[A-Z0-9 -]{4,}$/.test(dl)) {
    dlErr.textContent = 'Enter a valid Driving Licence number (e.g. UP-852019004512).';
    ok = false;
  }
  if (!exp || new Date(exp) <= new Date()) {
    expErr.textContent = 'Driving Licence expiry date must be in the future.';
    ok = false;
  }
  if (!termsCb.checked) {
    termsErr.textContent = 'Please accept the rental terms to proceed.';
    ok = false;
  }
  if (!ok) return;

  // Save updated DL on user profile
  update('users', session.id, {
    name: document.getElementById('driverName').value.trim() || session.name,
    phone: document.getElementById('driverPhone').value.trim(),
    dlNumber: dl,
    dlExpiry: exp,
  });

  goToStep(3);
});

// Listeners Step 3 (Payment)
document.getElementById('backTo2Btn').addEventListener('click', () => goToStep(2));

document.querySelectorAll('input[name="payMethod"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    document.querySelectorAll('.payment-method-card').forEach((c) => c.classList.remove('is-selected'));
    radio.closest('.payment-method-card').classList.add('is-selected');
    const method = radio.value;
    document.getElementById('upiFields').hidden = method !== 'UPI';
    document.getElementById('cardFields').hidden = method !== 'Card';
    document.getElementById('cashNote').hidden = method !== 'Cash';
  });
});

document.getElementById('payConfirmBtn').addEventListener('click', () => {
  const method = document.querySelector('input[name="payMethod"]:checked')?.value || 'UPI';
  document.getElementById('payFieldErr').textContent = '';
  document.getElementById('cardErr').textContent = '';

  if (method === 'UPI') {
    const upi = document.getElementById('upiId').value.trim();
    if (!upi.includes('@')) {
      document.getElementById('payFieldErr').textContent = 'Enter a valid UPI ID (e.g. name@upi).';
      return;
    }
  } else if (method === 'Card') {
    const num = document.getElementById('cardNumber').value.replace(/\s+/g, '');
    const exp = document.getElementById('cardExpiry').value.trim();
    const cvv = document.getElementById('cardCvv').value.trim();
    if (num.length < 12 || !/^\d{2}\/\d{2}$/.test(exp) || cvv.length < 3) {
      document.getElementById('cardErr').textContent = 'Enter valid card number, MM/YY expiry, and CVV.';
      return;
    }
  }

  // Re-verify availability right before committing
  const avail = checkVehicleAvailability(vehicle.id, pickupEl.value, returnEl.value);
  if (!avail.available) {
    showToast(avail.reason, 'error');
    goToStep(1);
    return;
  }

  const btn = document.getElementById('payConfirmBtn');
  btn.classList.add('is-loading');

  setTimeout(() => {
    btn.classList.remove('is-loading');
    const pricing = getPricing();
    const bookingId = nextId('bookings', 'BK-', 3);
    const paymentId = nextId('payments', 'PAY-', 3);
    const nowIso = new Date().toISOString();

    const booking = {
      id: bookingId,
      userId: session.id,
      vehicleId: vehicle.id,
      pickupDateTime: new Date(pickupEl.value).toISOString(),
      returnDateTime: new Date(returnEl.value).toISOString(),
      pickupHub: hubEl.value,
      extras: getSelectedExtras(),
      days: pricing.days,
      baseAmount: pricing.baseAmount,
      extrasAmount: pricing.extrasAmount,
      discount: pricing.discount,
      gst: pricing.gst,
      securityDeposit: pricing.securityDeposit,
      total: pricing.total,
      status: 'pending',
      createdAt: nowIso,
      adminNote: '',
    };

    const payment = {
      id: paymentId,
      bookingId,
      userId: session.id,
      amount: pricing.total,
      method,
      status: method === 'Cash' ? 'pending' : 'paid',
      reference: `${method.toUpperCase()}-${Date.now().toString().slice(-6)}`,
      date: nowIso,
    };

    insert('bookings', booking);
    insert('payments', payment);
    logActivity(`New booking ${bookingId} submitted by ${session.name} (${vehicle.name})`, session.name, 'booking');

    document.getElementById('successBookingId').textContent = bookingId;
    document.getElementById('successSummary').innerHTML = `
      <div><strong>Vehicle:</strong> ${escapeHtml(vehicle.name)}</div>
      <div><strong>Pickup Hub:</strong> ${escapeHtml(booking.pickupHub)}</div>
      <div><strong>Schedule:</strong> ${formatDateTime(booking.pickupDateTime)} &rarr; ${formatDateTime(booking.returnDateTime)}</div>
      <div><strong>Total Amount:</strong> ${formatCurrency(booking.total)} (${method} &bull; ${payment.status.toUpperCase()})</div>
      <div><strong>Payment Ref:</strong> <code>${escapeHtml(payment.reference)}</code></div>
    `;

    goToStep(4);
    showToast(`Booking ${bookingId} created!`, 'success');
    refreshIcons();
  }, 850);
});

checkAvailabilityAndSuggest();
refreshIcons();

