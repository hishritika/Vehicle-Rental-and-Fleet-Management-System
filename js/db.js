/**
 * FleetDrive — LocalStorage Database Wrapper (js/db.js)
 *
 * All application data is stored in localStorage under `fd_*` keys.
 * Wrapping persistence in this module allows swapping to a real backend
 * (e.g. REST API or Firebase) later without changing page logic.
 */

import { buildSeedData, SEED_VERSION } from './seed.js';

const PREFIX = 'fd_';
const COLLECTIONS = ['vehicles', 'users', 'bookings', 'rentals', 'maintenance', 'payments', 'activity'];
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

let storageErrorHandler = null;

/**
 * Register a callback (such as showToast) to display friendly storage errors.
 */
export function onStorageError(handler) {
  storageErrorHandler = handler;
}

function notifyStorageError(err) {
  const isQuota =
    err &&
    (err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014);

  const msg = isQuota
    ? 'Browser storage limit reached. Please use smaller images or reset demo data in Admin > Reports.'
    : 'Unable to save data to browser storage.';

  if (typeof storageErrorHandler === 'function') {
    storageErrorHandler(msg, 'error');
  } else if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fd:storage-error', { detail: { message: msg } }));
  }
  console.error('Storage error:', err);
}

/**
 * Ensure initial demo data is seeded once if the database is empty,
 * refreshes only seed-marked records if SEED_VERSION changes or seed is >3 days old,
 * and NEVER deletes user-created records.
 */
export function ensureSeeded() {
  const existing = localStorage.getItem(PREFIX + 'vehicles');
  const storedVersion = localStorage.getItem(PREFIX + 'seed_version');
  if (!existing) {
    seedDatabase();
    return;
  }

  if (storedVersion !== SEED_VERSION) {
    mergeSeedCollections(COLLECTIONS);
    return;
  }

  const seededAt = localStorage.getItem(PREFIX + 'seeded_at');
  if (seededAt) {
    const ageMs = Date.now() - new Date(seededAt).getTime();
    if (!Number.isNaN(ageMs) && ageMs > THREE_DAYS_MS) {
      mergeSeedCollections(['bookings', 'rentals', 'payments', 'activity']);
    }
  }
}

/**
 * Replace only records marked with isSeed: true in the specified collections,
 * preserving all customer/admin records created through the UI.
 */
function mergeSeedCollections(targetCollections) {
  const fresh = buildSeedData();
  for (const col of targetCollections) {
    try {
      const raw = localStorage.getItem(PREFIX + col);
      const current = raw ? JSON.parse(raw) : [];
      const custom = Array.isArray(current) ? current.filter((item) => !item.isSeed) : [];
      saveAll(col, [...(fresh[col] || []), ...custom]);
    } catch {
      saveAll(col, fresh[col] || []);
    }
  }
  localStorage.setItem(PREFIX + 'seed_version', SEED_VERSION);
  localStorage.setItem(PREFIX + 'seeded_at', new Date().toISOString());
}

/**
 * Populate all collections from seed.js.
 */
export function seedDatabase() {
  const data = buildSeedData();
  for (const col of COLLECTIONS) {
    saveAll(col, data[col] || []);
  }
  localStorage.setItem(PREFIX + 'seed_version', SEED_VERSION);
  localStorage.setItem(PREFIX + 'seeded_at', new Date().toISOString());
}

/**
 * Clear all FleetDrive data and re-seed fresh demo records.
 */
export function resetAllData() {
  for (const col of COLLECTIONS) {
    localStorage.removeItem(PREFIX + col);
  }
  localStorage.removeItem(PREFIX + 'seed_version');
  localStorage.removeItem(PREFIX + 'seeded_at');
  seedDatabase();
}

export function getAll(collection) {
  ensureSeeded();
  try {
    const raw = localStorage.getItem(PREFIX + collection);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error(`Failed to parse collection "${collection}":`, err);
    return [];
  }
}

export function saveAll(collection, items) {
  try {
    localStorage.setItem(PREFIX + collection, JSON.stringify(items));
    return true;
  } catch (err) {
    notifyStorageError(err);
    return false;
  }
}

export function getById(collection, id) {
  const items = getAll(collection);
  return items.find((item) => item.id === id) || null;
}

export function insert(collection, item) {
  const items = getAll(collection);
  items.push(item);
  if (!saveAll(collection, items)) return null;
  return item;
}

export function update(collection, id, patch) {
  const items = getAll(collection);
  const idx = items.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  items[idx] = { ...items[idx], ...patch };
  if (!saveAll(collection, items)) return null;
  return items[idx];
}

export function remove(collection, id) {
  const items = getAll(collection);
  const filtered = items.filter((item) => item.id !== id);
  if (filtered.length === items.length) return false;
  return saveAll(collection, filtered);
}

/**
 * Generate a sequential ID like BK-111, RN-209, MT-309, PAY-409, VH-046, CUST-111.
 */
export function nextId(collection, prefix, padLength = 3) {
  const items = getAll(collection);
  let maxNum = 0;
  for (const item of items) {
    if (typeof item.id === 'string' && item.id.startsWith(prefix)) {
      const num = parseInt(item.id.slice(prefix.length), 10);
      if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
}

/**
 * Append a human-readable entry to the activity feed (keeps latest 40 entries).
 */
export function logActivity(message, actor = 'System', category = 'info') {
  const list = getAll('activity');
  list.unshift({
    id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    message,
    actor,
    category,
    timestamp: new Date().toISOString(),
  });
  saveAll('activity', list.slice(0, 40));
}

/* ==========================================================================
   Shared Business Rules (Availability & Pricing)
   ========================================================================== */

const ACTIVE_BOOKING_STATUSES = new Set(['pending', 'confirmed', 'on-trip']);

/**
 * Check if a vehicle is available for the given [pickupISO, returnISO] window.
 * Returns { available: boolean, reason?: string }.
 */
export function checkVehicleAvailability(vehicleId, pickupISO, returnISO, excludeBookingId = null) {
  const vehicle = getById('vehicles', vehicleId);
  if (!vehicle) return { available: false, reason: 'Vehicle not found.' };

  if (vehicle.status === 'maintenance') {
    return { available: false, reason: 'Vehicle is currently under maintenance.' };
  }
  if (vehicle.status === 'inactive') {
    return { available: false, reason: 'Vehicle is currently inactive.' };
  }

  const start = new Date(pickupISO).getTime();
  const end = new Date(returnISO).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return { available: false, reason: 'Return date & time must be after pickup.' };
  }

  const bookings = getAll('bookings');
  const conflict = bookings.find((b) => {
    if (b.vehicleId !== vehicleId) return false;
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (!ACTIVE_BOOKING_STATUSES.has(b.status)) return false;
    const bStart = new Date(b.pickupDateTime).getTime();
    const bEnd = new Date(b.returnDateTime).getTime();
    return start < bEnd && end > bStart;
  });

  if (conflict) {
    return {
      available: false,
      reason: 'Not available for these dates (overlaps an existing booking).',
    };
  }

  return { available: true };
}

/**
 * Calculate rental duration in billable days (minimum 1 day).
 */
export function calculateRentalDays(pickupISO, returnISO) {
  const ms = new Date(returnISO).getTime() - new Date(pickupISO).getTime();
  if (Number.isNaN(ms) || ms <= 0) return 1;
  return Math.max(1, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export const EXTRAS_CATALOG = {
  driver: { id: 'driver', label: 'Chauffeur / Driver', ratePerDay: 600 },
  zeroDep: { id: 'zeroDep', label: 'Zero-Depreciation Cover', ratePerDay: 300 },
  childSeat: { id: 'childSeat', label: 'Child Safety Seat', ratePerDay: 150 },
  helmet: { id: 'helmet', label: 'ISI Certified Helmet (Bikes)', ratePerDay: 0 },
};

/**
 * Compute full booking price breakdown.
 */
export function computeBookingPricing(vehicle, days, extraIds = [], couponCode = '') {
  const safeDays = Math.max(1, Number(days) || 1);
  const baseAmount = safeDays * (Number(vehicle.pricePerDay) || 0);

  let extrasAmount = 0;
  for (const id of extraIds) {
    const extra = EXTRAS_CATALOG[id];
    if (extra) extrasAmount += extra.ratePerDay * safeDays;
  }

  const normalizedCoupon = (couponCode || '').trim().toUpperCase();
  const discount = normalizedCoupon === 'WELCOME10' ? Math.round((baseAmount + extrasAmount) * 0.1) : 0;

  const taxable = Math.max(0, baseAmount + extrasAmount - discount);
  const gst = Math.round(taxable * 0.18);
  const securityDeposit = vehicle.category === 'two-wheeler' ? 2000 : 5000;
  const total = taxable + gst;

  return {
    days: safeDays,
    baseAmount,
    extrasAmount,
    discount,
    couponApplied: discount > 0 ? 'WELCOME10' : '',
    gst,
    securityDeposit,
    total,
  };
}

