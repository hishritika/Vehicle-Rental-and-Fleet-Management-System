/**
 * FleetDrive — Admin Vehicles Management (js/admin/vehicles.js)
 */

import { getAll, getById, insert, update, nextId, logActivity } from '../db.js';
import {
  formatCurrency,
  formatDate,
  statusBadge,
  categoryLabel,
  getVehiclePlaceholderSvg,
  resizeImageToDataUrl,
  showConfirm,
  showToast,
  escapeHtml,
  refreshIcons,
} from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'vehicles', title: 'Fleet Vehicles' });
if (!session) throw new Error('Redirecting');

const searchEl = document.getElementById('vehSearch');
const catEl = document.getElementById('vehCatFilter');
const statusEl = document.getElementById('vehStatusFilter');
const hubEl = document.getElementById('vehHubFilter');
const tableWrap = document.getElementById('vehTableWrap');
const gridWrap = document.getElementById('vehGridWrap');
const tableBody = document.getElementById('vehTableBody');

const urlQ = new URLSearchParams(window.location.search).get('q');
if (urlQ) searchEl.value = urlQ;

let isGridView = false;
let editingId = null;
let uploadedBase64 = '';

// Populate image picker from existing fleet image paths
const imgSelect = document.getElementById('vfImageSelect');
const uniqueImages = [...new Set(getAll('vehicles').map((v) => v.image).filter((p) => !p.startsWith('data:')))].sort();
uniqueImages.forEach((path) => {
  const opt = document.createElement('option');
  opt.value = path;
  opt.textContent = path.replace('images/vehicles/', '');
  imgSelect.appendChild(opt);
});

const previewImg = document.getElementById('vfPreviewImg');
imgSelect.addEventListener('change', () => {
  uploadedBase64 = '';
  previewImg.src = `../${imgSelect.value}`;
});

document.getElementById('vfImageUpload').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    uploadedBase64 = await resizeImageToDataUrl(file, 800, 0.7);
    previewImg.src = uploadedBase64;
    showToast('Photo resized and ready to save.', 'info');
  } catch (err) {
    showToast(err.message || 'Could not process image.', 'error');
  }
});

function getFiltered() {
  const q = searchEl.value.trim().toLowerCase();
  return getAll('vehicles').filter((v) => {
    if (catEl.value && v.category !== catEl.value) return false;
    if (statusEl.value && v.status !== statusEl.value) return false;
    if (hubEl.value && v.hub !== hubEl.value) return false;
    if (q && !`${v.id} ${v.name} ${v.brand} ${v.registrationNo} ${v.hub}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function render() {
  const list = getFiltered();
  tableWrap.hidden = isGridView;
  gridWrap.hidden = !isGridView;

  if (!isGridView) {
    tableBody.innerHTML = list.length
      ? list
          .map(
            (v) => `
          <tr>
            <td><strong>${escapeHtml(v.id)}</strong> &bull; ${escapeHtml(v.name)}</td>
            <td>${escapeHtml(categoryLabel(v.category))}</td>
            <td><code>${escapeHtml(v.registrationNo)}</code></td>
            <td>${escapeHtml(v.hub)}</td>
            <td><strong>${formatCurrency(v.pricePerDay)}</strong></td>
            <td>${(Number(v.odometerKm) || 0).toLocaleString('en-IN')} km</td>
            <td>${statusBadge(v.status)}</td>
            <td>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-secondary btn-sm" data-edit="${escapeHtml(v.id)}">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" data-hist="${escapeHtml(v.id)}">History</button>
                ${
                  v.status !== 'inactive'
                    ? `<button type="button" class="btn btn-danger btn-sm" data-deact="${escapeHtml(v.id)}">Deactivate</button>`
                    : `<button type="button" class="btn btn-secondary btn-sm" data-act="${escapeHtml(v.id)}">Activate</button>`
                }
              </div>
            </td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="8" class="text-muted" style="text-align:center;padding:24px;">No vehicles match your filters.</td></tr>`;
  } else {
    gridWrap.innerHTML = list
      .map((v) => {
        const src = v.image.startsWith('data:') ? v.image : `../${v.image}`;
        const fb = getVehiclePlaceholderSvg(v.category);
        return `
          <article class="card" style="overflow:hidden;display:flex;flex-direction:column;">
            <div class="vehicle-media">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(v.name)}" loading="lazy" onerror="this.onerror=null;this.src='${fb}'">
            </div>
            <div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="badge badge-category">${escapeHtml(categoryLabel(v.category))}</span>
                ${statusBadge(v.status)}
              </div>
              <h4>${escapeHtml(v.name)}</h4>
              <div class="text-xs text-muted">${escapeHtml(v.registrationNo)} &bull; ${escapeHtml(v.hub)}</div>
              <div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--color-border);display:flex;justify-content:space-between;align-items:center;">
                <strong>${formatCurrency(v.pricePerDay)}/d</strong>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit="${escapeHtml(v.id)}">Edit</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-hist="${escapeHtml(v.id)}">History</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  document.querySelectorAll('[data-edit]').forEach((b) =>
    b.addEventListener('click', () => openVehicleDrawer(b.getAttribute('data-edit')))
  );
  document.querySelectorAll('[data-hist]').forEach((b) =>
    b.addEventListener('click', () => openHistoryModal(b.getAttribute('data-hist')))
  );
  document.querySelectorAll('[data-deact]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.getAttribute('data-deact');
      const ok = await showConfirm({
        title: `Deactivate ${id}?`,
        message: 'Inactive vehicles are hidden from customer search and cannot be booked.',
        confirmText: 'Deactivate',
        danger: true,
      });
      if (!ok) return;
      update('vehicles', id, { status: 'inactive' });
      logActivity(`Vehicle ${id} marked inactive`, session.name, 'vehicle');
      showToast(`Vehicle ${id} deactivated.`, 'info');
      render();
    })
  );
  document.querySelectorAll('[data-act]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-act');
      update('vehicles', id, { status: 'available' });
      showToast(`Vehicle ${id} activated.`, 'success');
      render();
    })
  );

  refreshIcons();
}

function openVehicleDrawer(id = null) {
  editingId = id;
  uploadedBase64 = '';
  document.getElementById('vfImageUpload').value = '';
  const v = id ? getById('vehicles', id) : null;
  document.getElementById('vehDrawerTitle').textContent = v ? `Edit ${v.id}` : 'Add New Vehicle';

  document.getElementById('vfBrand').value = v?.brand || '';
  document.getElementById('vfModel').value = v?.model || '';
  document.getElementById('vfCategory').value = v?.category || 'suv';
  document.getElementById('vfHub').value = v?.hub || 'Mathura Cantt';
  document.getElementById('vfPlate').value = v?.registrationNo || '';
  document.getElementById('vfPrice').value = v?.pricePerDay || 2500;
  document.getElementById('vfSeats').value = v?.seats || 5;
  document.getElementById('vfFuel').value = v?.fuel || 'Petrol';
  document.getElementById('vfTrans').value = v?.transmission || 'Manual';
  document.getElementById('vfOdo').value = v?.odometerKm || 10000;
  document.getElementById('vfStatus').value = v?.status || 'available';

  if (v?.image && !v.image.startsWith('data:')) {
    imgSelect.value = v.image;
    previewImg.src = `../${v.image}`;
  } else if (v?.image?.startsWith('data:')) {
    uploadedBase64 = v.image;
    previewImg.src = v.image;
  } else {
    previewImg.src = `../${imgSelect.value}`;
  }

  document.getElementById('vehDrawer').hidden = false;
}

function openHistoryModal(vehicleId) {
  const v = getById('vehicles', vehicleId);
  const bookings = getAll('bookings').filter((b) => b.vehicleId === vehicleId);
  const maint = getAll('maintenance').filter((m) => m.vehicleId === vehicleId);
  document.getElementById('vehHistTitle').textContent = `History — ${v?.name || vehicleId}`;
  document.getElementById('vehHistBody').innerHTML = `
    <h5 style="margin-bottom:8px;">Bookings (${bookings.length})</h5>
    ${
      bookings.length
        ? `<div class="table-wrap" style="margin-bottom:18px;"><table class="data-table"><thead><tr><th>ID</th><th>Dates</th><th>Amount</th><th>Status</th></tr></thead><tbody>
            ${bookings
              .map(
                (b) =>
                  `<tr><td><strong>${escapeHtml(b.id)}</strong></td><td>${formatDate(b.pickupDateTime)} &rarr; ${formatDate(b.returnDateTime)}</td><td>${formatCurrency(b.total)}</td><td>${statusBadge(b.status)}</td></tr>`
              )
              .join('')}
          </tbody></table></div>`
        : '<p class="text-sm text-muted" style="margin-bottom:16px;">No bookings yet.</p>'
    }
    <h5 style="margin-bottom:8px;">Maintenance Logs (${maint.length})</h5>
    ${
      maint.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Type</th><th>Date</th><th>Cost</th><th>Status</th></tr></thead><tbody>
            ${maint
              .map(
                (m) =>
                  `<tr><td><strong>${escapeHtml(m.id)}</strong></td><td>${escapeHtml(m.type)}</td><td>${formatDate(m.date)}</td><td>${formatCurrency(m.cost)}</td><td>${statusBadge(m.status)}</td></tr>`
              )
              .join('')}
          </tbody></table></div>`
        : '<p class="text-sm text-muted">No maintenance logs yet.</p>'
    }
  `;
  document.getElementById('vehHistoryModal').hidden = false;
}

document.getElementById('vehForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const brand = document.getElementById('vfBrand').value.trim();
  const model = document.getElementById('vfModel').value.trim();
  const payload = {
    name: `${brand} ${model}`.trim(),
    brand,
    model,
    category: document.getElementById('vfCategory').value,
    hub: document.getElementById('vfHub').value,
    registrationNo: document.getElementById('vfPlate').value.trim().toUpperCase(),
    pricePerDay: Number(document.getElementById('vfPrice').value),
    seats: Number(document.getElementById('vfSeats').value),
    fuel: document.getElementById('vfFuel').value,
    transmission: document.getElementById('vfTrans').value,
    odometerKm: Number(document.getElementById('vfOdo').value),
    status: document.getElementById('vfStatus').value,
    image: uploadedBase64 || imgSelect.value,
  };

  if (editingId) {
    update('vehicles', editingId, payload);
    logActivity(`Updated vehicle ${editingId} (${payload.name})`, session.name, 'vehicle');
    showToast(`Vehicle ${editingId} updated.`, 'success');
  } else {
    const newId = nextId('vehicles', 'VH-', 3);
    insert('vehicles', {
      id: newId,
      mileage: '18 km/l',
      features: ['FASTag', 'First Aid Kit'],
      insuranceExpiry: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
      pucExpiry: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
      nextServiceDueKm: payload.odometerKm + 5000,
      nextServiceDueDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
      ...payload,
    });
    logActivity(`Added vehicle ${newId} (${payload.name})`, session.name, 'vehicle');
    showToast(`Vehicle ${newId} added.`, 'success');
  }

  document.getElementById('vehDrawer').hidden = true;
  render();
});

document.getElementById('addVehicleBtn').addEventListener('click', () => openVehicleDrawer(null));
document.getElementById('closeVehDrawerBtn').addEventListener('click', () => (document.getElementById('vehDrawer').hidden = true));
document.getElementById('cancelVehDrawerBtn').addEventListener('click', () => (document.getElementById('vehDrawer').hidden = true));
document.getElementById('closeVehHistBtn').addEventListener('click', () => (document.getElementById('vehHistoryModal').hidden = true));
document.getElementById('toggleViewBtn').addEventListener('click', (e) => {
  isGridView = !isGridView;
  e.target.textContent = isGridView ? 'Table View' : 'Grid View';
  render();
});

[searchEl, catEl, statusEl, hubEl].forEach((el) => el.addEventListener('input', render));
window.addEventListener('storage', render);
render();

