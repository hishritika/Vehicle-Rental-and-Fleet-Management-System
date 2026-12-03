// Common UI formatting and notification helpers

var toastContainerEl = null;

// Escape HTML special characters before inserting into innerHTML
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Show a temporary toast notification
function showToast(message, type, duration) {
  if (!type) type = 'info';
  if (duration === undefined) duration = 3500;
  if (!toastContainerEl) {
    toastContainerEl = document.createElement('div');
    toastContainerEl.className = 'toast-container';
    document.body.appendChild(toastContainerEl);
  }
  var toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.innerHTML = '<span>' + escapeHtml(message) + '</span>' +
    '<button type="button" class="toast-close" aria-label="Close">&times;</button>';
  toast.querySelector('.toast-close').addEventListener('click', function () {
    toast.remove();
  });
  toastContainerEl.appendChild(toast);
  if (duration > 0) {
    setTimeout(function () {
      if (toast.parentNode) toast.remove();
    }, duration);
  }
}

// Format a number in Indian Rupees
function formatCurrency(amount) {
  var num = Number(amount) || 0;
  return '₹' + Math.round(num).toLocaleString('en-IN');
}

// Format YYYY-MM-DD as DD/MM/YYYY
function formatDate(dateStr) {
  if (!dateStr) return '—';
  var clean = String(dateStr).slice(0, 10);
  var parts = clean.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }
  return clean;
}

var STATUS_LABELS = {
  available: 'Available',
  booked: 'Booked',
  'on-trip': 'On Trip',
  maintenance: 'Maintenance',
  inactive: 'Inactive',
  pending: 'Pending',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
  verified: 'Verified',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Failed',
  scheduled: 'Scheduled',
  'in-progress': 'In Progress',
  done: 'Done',
  overdue: 'Overdue'
};

// Render a status badge pill
function statusBadge(status) {
  var key = (status || 'pending').toLowerCase();
  var label = STATUS_LABELS[key] || status;
  return '<span class="badge badge-' + escapeHtml(key) + '">' + escapeHtml(label) + '</span>';
}

// Convert category key to display label
function categoryLabel(cat) {
  var map = { suv: 'SUV', sedan: 'Sedan', hatchback: 'Hatchback', 'two-wheeler': 'Two-Wheeler' };
  return map[cat] || cat;
}

// Fallback SVG if a vehicle photo fails to load
function getVehiclePlaceholderSvg(category) {
  var isBike = category === 'two-wheeler';
  var svg = isBike
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" fill="none"><rect width="400" height="300" fill="#EEF2F6"/><circle cx="135" cy="185" r="32" stroke="#94A3B8" stroke-width="6"/><circle cx="265" cy="185" r="32" stroke="#94A3B8" stroke-width="6"/><path d="M135 185L178 130H230L265 185" stroke="#64748B" stroke-width="6" stroke-linecap="round"/></svg>'
    : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" fill="none"><rect width="400" height="300" fill="#EEF2F6"/><path d="M90 178L116 132C120 124 128 120 137 120H252C262 120 271 125 276 134L296 162H312C320 162 326 168 326 176V190H78V186C78 181 83 178 90 178Z" stroke="#64748B" stroke-width="6"/><circle cx="132" cy="192" r="20" fill="#EEF2F6" stroke="#64748B" stroke-width="6"/><circle cx="268" cy="192" r="20" fill="#EEF2F6" stroke="#64748B" stroke-width="6"/></svg>';
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

var FleetUI = {
  escapeHtml: escapeHtml,
  showToast: showToast,
  formatCurrency: formatCurrency,
  formatDate: formatDate,
  statusBadge: statusBadge,
  categoryLabel: categoryLabel,
  getVehiclePlaceholderSvg: getVehiclePlaceholderSvg
};
