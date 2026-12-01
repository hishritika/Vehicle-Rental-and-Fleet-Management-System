/**
 * FleetDrive — Shared UI Utilities (js/ui.js)
 *
 * Toasts, confirmation modals, drawers, formatters, status badges,
 * image fallback SVGs, canvas image resizer, and CSV export.
 */

import { onStorageError } from './db.js';

let toastContainerEl = null;

function getToastContainer() {
  if (!toastContainerEl) {
    toastContainerEl = document.createElement('div');
    toastContainerEl.className = 'toast-container';
    toastContainerEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastContainerEl);
  }
  return toastContainerEl;
}

export function showToast(message, type = 'info', duration = 3600) {
  const container = getToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="toast-close" aria-label="Close notification">&times;</button>
  `;
  toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
  container.appendChild(toast);

  if (duration > 0) {
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, duration);
  }
}

// Wire storage errors (e.g. QuotaExceededError) directly to toast notifications
onStorageError((msg, type) => showToast(msg, type, 5000));

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Format a number in Indian Rupees (e.g., ₹3,200).
 */
export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return '₹' + Math.round(num).toLocaleString('en-IN');
}

export function formatDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_LABELS = {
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
  overdue: 'Overdue',
};

export function statusBadge(status) {
  const key = (status || 'pending').toLowerCase();
  const label = STATUS_LABELS[key] || status;
  return `<span class="badge badge-${escapeHtml(key)}">${escapeHtml(label)}</span>`;
}

export function categoryLabel(cat) {
  const map = {
    suv: 'SUV',
    sedan: 'Sedan',
    hatchback: 'Hatchback',
    'two-wheeler': 'Two-Wheeler',
  };
  return map[cat] || cat;
}

/**
 * Neutral inline SVG placeholder for broken/missing vehicle photos.
 */
export function getVehiclePlaceholderSvg(category = 'sedan') {
  const isBike = category === 'two-wheeler';
  const svg = isBike
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225" fill="none">
        <rect width="400" height="225" fill="#EEF2F6"/>
        <circle cx="135" cy="148" r="28" stroke="#94A3B8" stroke-width="6"/>
        <circle cx="265" cy="148" r="28" stroke="#94A3B8" stroke-width="6"/>
        <path d="M135 148L178 100H230L265 148M178 100L165 78H146M230 100L245 78H264" stroke="#64748B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225" fill="none">
        <rect width="400" height="225" fill="#EEF2F6"/>
        <path d="M90 138L116 92C120 84 128 80 137 80H252C262 80 271 85 276 94L296 122H312C320 122 326 128 326 136V150H78V146C78 141 83 138 90 138Z" stroke="#64748B" stroke-width="6" stroke-linejoin="round"/>
        <circle cx="132" cy="152" r="20" fill="#EEF2F6" stroke="#64748B" stroke-width="6"/>
        <circle cx="268" cy="152" r="20" fill="#EEF2F6" stroke="#64748B" stroke-width="6"/>
      </svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

/**
 * Resize an uploaded image File on a canvas to max 800px wide JPEG (~0.7 quality)
 * so base64 previews fit comfortably within localStorage limits.
 */
export function resizeImageToDataUrl(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Promise-based confirmation dialog for destructive or important actions.
 */
export function showConfirm({
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="fdConfirmTitle">
        <div class="modal-header">
          <h4 id="fdConfirmTitle">${escapeHtml(title)}</h4>
          <button type="button" class="btn btn-ghost btn-sm" data-action="cancel" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">
          <p class="text-muted">${escapeHtml(message)}</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.querySelectorAll('[data-action="cancel"]').forEach((btn) =>
      btn.addEventListener('click', () => cleanup(false))
    );
    backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => cleanup(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
    });

    document.body.appendChild(backdrop);
    backdrop.querySelector('[data-action="confirm"]').focus();
  });
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = false;
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

export function openDrawer(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = false;
}

export function closeDrawer(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

/**
 * Client-side CSV export helper.
 */
export function exportToCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };
  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Safely initialize Lucide icons if loaded via CDN.
 */
export function refreshIcons() {
  if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

