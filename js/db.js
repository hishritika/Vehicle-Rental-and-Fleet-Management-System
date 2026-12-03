// Simple localStorage database helpers for FleetDrive

var DB_PREFIX = 'fd_';
var DB_COLLECTIONS = ['vehicles', 'users', 'bookings', 'rentals', 'maintenance', 'payments', 'activity'];

// Read a JSON array or object from localStorage
function getData(key) {
  try {
    var raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

// Save a value to localStorage as JSON
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  return true;
}

// Seed localStorage only when vehicles collection is empty
function ensureSeeded() {
  if (!localStorage.getItem(DB_PREFIX + 'vehicles')) {
    seedDatabase();
  }
}

// Populate all collections from seed.js
function seedDatabase() {
  var data = buildSeedData();
  for (var i = 0; i < DB_COLLECTIONS.length; i++) {
    var col = DB_COLLECTIONS[i];
    saveData(DB_PREFIX + col, data[col] || []);
  }
}

// Clear all collections and re-seed fresh demo data
function resetAllData() {
  for (var i = 0; i < DB_COLLECTIONS.length; i++) {
    localStorage.removeItem(DB_PREFIX + DB_COLLECTIONS[i]);
  }
  seedDatabase();
}

// Get all records in a collection
function getAll(collection) {
  ensureSeeded();
  var list = getData(DB_PREFIX + collection);
  return Array.isArray(list) ? list : [];
}

// Save all records in a collection
function saveAll(collection, items) {
  return saveData(DB_PREFIX + collection, items);
}

// Find one record by ID
function getById(collection, id) {
  var items = getAll(collection);
  for (var i = 0; i < items.length; i++) {
    if (items[i].id === id) return items[i];
  }
  return null;
}

// Add a new record to a collection
function insert(collection, item) {
  var items = getAll(collection);
  items.push(item);
  saveAll(collection, items);
  return item;
}

// Update fields on an existing record by ID
function update(collection, id, patch) {
  var items = getAll(collection);
  for (var i = 0; i < items.length; i++) {
    if (items[i].id === id) {
      for (var key in patch) {
        items[i][key] = patch[key];
      }
      saveAll(collection, items);
      return items[i];
    }
  }
  return null;
}

// Remove a record by ID
function remove(collection, id) {
  var items = getAll(collection);
  var filtered = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].id !== id) filtered.push(items[i]);
  }
  if (filtered.length === items.length) return false;
  saveAll(collection, filtered);
  return true;
}

// Generate next sequential ID like BK-117
function nextId(collection, prefix, padLength) {
  if (padLength === undefined) padLength = 3;
  var items = getAll(collection);
  var maxNum = 0;
  for (var i = 0; i < items.length; i++) {
    var id = items[i].id;
    if (typeof id === 'string' && id.indexOf(prefix) === 0) {
      var num = parseInt(id.slice(prefix.length), 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  }
  var nextStr = String(maxNum + 1);
  while (nextStr.length < padLength) nextStr = '0' + nextStr;
  return prefix + nextStr;
}

// Add an entry to the activity feed
function logActivity(message, actor, category) {
  var list = getAll('activity');
  list.unshift({
    id: 'ACT-' + Date.now(),
    message: message,
    actor: actor || 'System',
    category: category || 'info',
    timestamp: todayDateStr()
  });
  saveAll('activity', list.slice(0, 40));
}

// Return today's date as YYYY-MM-DD
function todayDateStr() {
  var d = new Date();
  var y = d.getFullYear();
  var m = (d.getMonth() + 1 < 10 ? '0' : '') + (d.getMonth() + 1);
  var day = (d.getDate() < 10 ? '0' : '') + d.getDate();
  return y + '-' + m + '-' + day;
}

// Calculate full days between two YYYY-MM-DD dates (minimum 1 day)
function daysBetween(date1, date2) {
  var d1 = new Date(String(date1).slice(0, 10) + 'T00:00:00');
  var d2 = new Date(String(date2).slice(0, 10) + 'T00:00:00');
  var diff = Math.round((d2.getTime() - d1.getTime()) / 86400000);
  if (isNaN(diff) || diff < 1) return 1;
  return diff;
}

// Check if a vehicle is available for the given date range
function checkVehicleAvailability(vehicleId, pickupDate, returnDate, excludeBookingId) {
  var vehicle = getById('vehicles', vehicleId);
  if (!vehicle) return { available: false, reason: 'Vehicle not found.' };
  if (vehicle.status === 'maintenance') return { available: false, reason: 'Vehicle is currently under maintenance.' };
  if (vehicle.status === 'inactive') return { available: false, reason: 'Vehicle is currently inactive.' };

  var pStr = String(pickupDate || '').slice(0, 10);
  var rStr = String(returnDate || '').slice(0, 10);
  var todayStr = todayDateStr();

  if (!pStr || !rStr) return { available: false, reason: 'Please select pickup and return dates.' };
  if (pStr < todayStr) return { available: false, reason: 'Pickup date cannot be in the past.' };
  if (rStr <= pStr) return { available: false, reason: 'Return date must be after pickup date.' };

  var bookings = getAll('bookings');
  for (var i = 0; i < bookings.length; i++) {
    var b = bookings[i];
    if (b.vehicleId !== vehicleId) continue;
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (b.status !== 'pending' && b.status !== 'confirmed' && b.status !== 'on-trip') continue;
    var bStart = String(b.pickupDateTime || '').slice(0, 10);
    var bEnd = String(b.returnDateTime || '').slice(0, 10);
    if (pStr < bEnd && rStr > bStart) {
      return { available: false, reason: 'Not available for these dates (overlaps an existing booking).' };
    }
  }
  return { available: true };
}

// Wrapper for daysBetween
function calculateRentalDays(pickupDate, returnDate) {
  return daysBetween(pickupDate, returnDate);
}

var EXTRAS_CATALOG = {
  driver: { id: 'driver', label: 'Chauffeur / Driver', ratePerDay: 600 },
  zeroDep: { id: 'zeroDep', label: 'Zero-Depreciation Cover', ratePerDay: 300 },
  childSeat: { id: 'childSeat', label: 'Child Safety Seat', ratePerDay: 150 },
  helmet: { id: 'helmet', label: 'ISI Certified Helmet (Bikes)', ratePerDay: 0 }
};

// Compute rental price, extras, promo discount, 18% GST and deposit
function computeBookingPricing(vehicle, days, extraIds, couponCode) {
  var safeDays = Math.max(1, Number(days) || 1);
  var baseAmount = safeDays * (Number(vehicle.pricePerDay) || 0);
  var extrasAmount = 0;
  var list = extraIds || [];
  for (var i = 0; i < list.length; i++) {
    var extra = EXTRAS_CATALOG[list[i]];
    if (extra) extrasAmount += extra.ratePerDay * safeDays;
  }

  var normalizedCoupon = (couponCode || '').trim().toUpperCase();
  var discount = normalizedCoupon === 'WELCOME10' ? Math.round((baseAmount + extrasAmount) * 0.1) : 0;
  var taxable = Math.max(0, baseAmount + extrasAmount - discount);
  var gst = Math.round(taxable * 0.18);
  var securityDeposit = vehicle.category === 'two-wheeler' ? 2000 : 5000;
  var total = taxable + gst;

  return {
    days: safeDays,
    baseAmount: baseAmount,
    extrasAmount: extrasAmount,
    discount: discount,
    couponApplied: discount > 0 ? 'WELCOME10' : '',
    gst: gst,
    securityDeposit: securityDeposit,
    total: total
  };
}

var FleetDB = {
  getData: getData,
  saveData: saveData,
  ensureSeeded: ensureSeeded,
  seedDatabase: seedDatabase,
  resetAllData: resetAllData,
  getAll: getAll,
  saveAll: saveAll,
  getById: getById,
  insert: insert,
  update: update,
  remove: remove,
  nextId: nextId,
  logActivity: logActivity,
  todayDateStr: todayDateStr,
  daysBetween: daysBetween,
  checkVehicleAvailability: checkVehicleAvailability,
  calculateRentalDays: calculateRentalDays,
  EXTRAS_CATALOG: EXTRAS_CATALOG,
  computeBookingPricing: computeBookingPricing
};
