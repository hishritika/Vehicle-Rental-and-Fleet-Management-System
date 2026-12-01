/**
 * FleetDrive — Admin Rentals (Dispatch & Return) (js/admin/rentals.js)
 */

import { getAll, getById, insert, update, nextId, logActivity } from '../db.js';
import { formatCurrency, formatDateTime, statusBadge, showToast, escapeHtml } from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'rentals', title: 'Rentals (Dispatch & Return)' });
if (!session) throw new Error('Redirecting');

let activeBookingIdForCheckout = null;
let activeRentalIdForCheckin = null;

function render() {
  const bookings = getAll('bookings');
  const rentals = getAll('rentals');

  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const onTrip = bookings.filter((b) => b.status === 'on-trip');
  const overdue = onTrip.filter((b) => new Date(b.returnDateTime).getTime() < Date.now());
  const depositsHeld = onTrip.reduce((s, b) => s + (Number(b.securityDeposit) || 0), 0);

  document.getElementById('rnReadyCount').textContent = confirmed.length;
  document.getElementById('rnActiveCount').textContent = onTrip.length;
  document.getElementById('rnOverdueCount').textContent = overdue.length;
  document.getElementById('rnDepositsHeld').textContent = formatCurrency(depositsHeld);

  // 1. Ready for dispatch
  const readyBody = document.getElementById('readyDispatchBody');
  readyBody.innerHTML = confirmed.length
    ? confirmed
        .map((b) => {
          const cust = getById('users', b.userId);
          const veh = getById('vehicles', b.vehicleId);
          return `
            <tr>
              <td><strong>${escapeHtml(b.id)}</strong></td>
              <td>${escapeHtml(cust?.name || b.userId)}</td>
              <td>${escapeHtml(veh?.name || b.vehicleId)}<br><span class="text-xs text-muted">${escapeHtml(veh?.registrationNo || '')}</span></td>
              <td class="text-xs">${escapeHtml(b.pickupHub)}<br>${formatDateTime(b.pickupDateTime)}</td>
              <td>${formatCurrency(b.securityDeposit)}</td>
              <td><button type="button" class="btn btn-primary btn-sm" data-checkout="${escapeHtml(b.id)}">Check-Out</button></td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="6" class="text-muted" style="text-align:center;padding:20px;">No confirmed bookings waiting for dispatch.</td></tr>`;

  // 2. Active On-Trip
  const activeBody = document.getElementById('activeRentalsBody');
  activeBody.innerHTML = onTrip.length
    ? onTrip
        .map((b) => {
          const r = rentals.find((x) => x.bookingId === b.id);
          const cust = getById('users', b.userId);
          const veh = getById('vehicles', b.vehicleId);
          const isOverdue = new Date(b.returnDateTime).getTime() < Date.now();
          return `
            <tr>
              <td><strong>${escapeHtml(r?.id || '—')}</strong></td>
              <td><code>${escapeHtml(b.id)}</code></td>
              <td>${escapeHtml(cust?.name || b.userId)}<br><span class="text-xs text-muted">${escapeHtml(veh?.name || '')}</span></td>
              <td class="text-xs">${(r?.checkoutOdometer || veh?.odometerKm || 0).toLocaleString('en-IN')} km &bull; ${escapeHtml(r?.checkoutFuel || '100%')}</td>
              <td class="text-xs">${formatDateTime(b.returnDateTime)}</td>
              <td>${statusBadge(isOverdue ? 'overdue' : 'on-trip')}</td>
              <td><button type="button" class="btn btn-secondary btn-sm" data-checkin="${escapeHtml(r?.id || '')}" data-bk="${escapeHtml(b.id)}">Check-In</button></td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="7" class="text-muted" style="text-align:center;padding:20px;">No active trips on road.</td></tr>`;

  // 3. Completed Return Logs
  const completedRentals = rentals.filter((r) => r.returnTime).slice(0, 12);
  const compBody = document.getElementById('completedRentalsBody');
  compBody.innerHTML = completedRentals
    .map((r) => {
      const bk = getById('bookings', r.bookingId);
      const veh = bk ? getById('vehicles', bk.vehicleId) : null;
      return `
        <tr>
          <td><strong>${escapeHtml(r.id)}</strong></td>
          <td><code>${escapeHtml(r.bookingId)}</code></td>
          <td>${escapeHtml(veh?.name || '—')}</td>
          <td class="text-xs">${(r.checkoutOdometer || 0).toLocaleString('en-IN')} &rarr; ${(r.returnOdometer || 0).toLocaleString('en-IN')} km</td>
          <td>${formatCurrency(r.lateFee || 0)}</td>
          <td>${formatCurrency(r.depositRefund || 0)}</td>
          <td class="text-xs">${escapeHtml(r.handledBy || '—')}</td>
        </tr>
      `;
    })
    .join('');

  readyBody.querySelectorAll('[data-checkout]').forEach((btn) =>
    btn.addEventListener('click', () => openCheckout(btn.getAttribute('data-checkout')))
  );
  activeBody.querySelectorAll('[data-checkin]').forEach((btn) =>
    btn.addEventListener('click', () => openCheckin(btn.getAttribute('data-checkin'), btn.getAttribute('data-bk')))
  );
}

function openCheckout(bookingId) {
  const bk = getById('bookings', bookingId);
  if (!bk) return;
  const veh = getById('vehicles', bk.vehicleId);
  const cust = getById('users', bk.userId);
  activeBookingIdForCheckout = bookingId;

  document.getElementById('coSummary').textContent = `${bk.id} — ${cust?.name || ''} • ${veh?.name || ''} (${veh?.registrationNo || ''})`;
  document.getElementById('coOdo').value = veh?.odometerKm || 0;
  document.getElementById('coNotes').value = '';
  document.getElementById('checkoutModal').hidden = false;
}

function openCheckin(rentalId, bookingId) {
  const bk = getById('bookings', bookingId);
  if (!bk) return;
  const rental = rentalId ? getById('rentals', rentalId) : null;
  const veh = getById('vehicles', bk.vehicleId);
  activeRentalIdForCheckin = rental?.id || null;
  document.getElementById('checkinForm').dataset.bookingId = bookingId;

  const overdueMs = Math.max(0, Date.now() - new Date(bk.returnDateTime).getTime());
  const overdueHours = Math.ceil(overdueMs / (1000 * 60 * 60));
  const lateFee = overdueHours > 0 ? overdueHours * 150 : 0;
  const depositRefund = Math.max(0, (Number(bk.securityDeposit) || 0) - lateFee);

  document.getElementById('ciSummary').textContent = `${bk.id} — ${veh?.name || ''} • Due ${formatDateTime(bk.returnDateTime)} (${overdueHours > 0 ? `${overdueHours}h overdue` : 'On time'})`;
  document.getElementById('ciOdo').value = (rental?.checkoutOdometer || veh?.odometerKm || 0) + 120;
  document.getElementById('ciLateFee').value = lateFee;
  document.getElementById('ciRefund').value = depositRefund;
  document.getElementById('ciDamage').value = 'None';
  document.getElementById('checkinModal').hidden = false;
}

document.getElementById('checkoutForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const bk = getById('bookings', activeBookingIdForCheckout);
  if (!bk) return;
  const odo = Number(document.getElementById('coOdo').value);
  const fuel = document.getElementById('coFuel').value;
  const officer = document.getElementById('coOfficer').value.trim();
  const notes = document.getElementById('coNotes').value.trim();

  const rnId = nextId('rentals', 'RN-', 3);
  insert('rentals', {
    id: rnId,
    bookingId: bk.id,
    checkoutOdometer: odo,
    checkoutFuel: fuel,
    checkoutTime: new Date().toISOString(),
    returnOdometer: null,
    returnFuel: null,
    returnTime: null,
    damageNotes: notes,
    lateFee: 0,
    depositRefund: 0,
    handledBy: officer,
  });

  update('bookings', bk.id, { status: 'on-trip', adminNote: `Dispatched (${rnId}) by ${officer}.` });
  update('vehicles', bk.vehicleId, { status: 'on-trip', odometerKm: odo });
  logActivity(`Dispatched ${bk.id} (${rnId})`, session.name, 'rental');
  showToast(`Vehicle dispatched! Rental ${rnId} active.`, 'success');
  document.getElementById('checkoutModal').hidden = true;
  render();
});

document.getElementById('checkinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const bookingId = e.target.dataset.bookingId;
  const bk = getById('bookings', bookingId);
  if (!bk) return;

  const returnOdo = Number(document.getElementById('ciOdo').value);
  const returnFuel = document.getElementById('ciFuel').value;
  const lateFee = Number(document.getElementById('ciLateFee').value) || 0;
  const depositRefund = Number(document.getElementById('ciRefund').value) || 0;
  const damageNotes = document.getElementById('ciDamage').value.trim() || 'None';
  const nowIso = new Date().toISOString();

  if (activeRentalIdForCheckin) {
    update('rentals', activeRentalIdForCheckin, {
      returnOdometer: returnOdo,
      returnFuel,
      returnTime: nowIso,
      damageNotes,
      lateFee,
      depositRefund,
    });
  } else {
    insert('rentals', {
      id: nextId('rentals', 'RN-', 3),
      bookingId: bk.id,
      checkoutOdometer: returnOdo,
      checkoutFuel: '100%',
      checkoutTime: bk.pickupDateTime,
      returnOdometer: returnOdo,
      returnFuel,
      returnTime: nowIso,
      damageNotes,
      lateFee,
      depositRefund,
      handledBy: session.name,
    });
  }

  if (lateFee > 0) {
    insert('payments', {
      id: nextId('payments', 'PAY-', 3),
      bookingId: bk.id,
      userId: bk.userId,
      amount: lateFee,
      method: 'Cash',
      status: 'paid',
      reference: `LATE-${bk.id}`,
      date: nowIso,
    });
  }

  update('bookings', bk.id, {
    status: 'completed',
    adminNote: `Returned. Late fee: ${formatCurrency(lateFee)}, Deposit refunded: ${formatCurrency(depositRefund)}.`,
  });
  update('vehicles', bk.vehicleId, { status: 'available', odometerKm: returnOdo });
  logActivity(`Returned ${bk.id} — vehicle back to Available`, session.name, 'rental');
  showToast(`Return completed for ${bk.id}!`, 'success');
  document.getElementById('checkinModal').hidden = true;
  render();
});

document.getElementById('closeCoBtn').addEventListener('click', () => (document.getElementById('checkoutModal').hidden = true));
document.getElementById('cancelCoBtn').addEventListener('click', () => (document.getElementById('checkoutModal').hidden = true));
document.getElementById('closeCiBtn').addEventListener('click', () => (document.getElementById('checkinModal').hidden = true));
document.getElementById('cancelCiBtn').addEventListener('click', () => (document.getElementById('checkinModal').hidden = true));

// Support deep links from Bookings page
const p = new URLSearchParams(window.location.search);
render();
if (p.get('dispatch')) openCheckout(p.get('dispatch'));
if (p.get('return')) {
  const bkId = p.get('return');
  const r = getAll('rentals').find((x) => x.bookingId === bkId);
  openCheckin(r?.id || '', bkId);
}
window.addEventListener('storage', render);

