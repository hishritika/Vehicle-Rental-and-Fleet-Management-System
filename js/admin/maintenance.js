/**
 * FleetDrive — Admin Maintenance & Service Logs (js/admin/maintenance.js)
 */

import { getAll, getById, insert, update, nextId, logActivity } from '../db.js';
import { formatCurrency, formatDate, statusBadge, showToast, escapeHtml } from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'maintenance', title: 'Maintenance & Service' });
if (!session) throw new Error('Redirecting');

const searchEl = document.getElementById('mtSearch');
const statusEl = document.getElementById('mtStatusFilter');
const typeEl = document.getElementById('mtTypeFilter');

function render() {
  const logs = getAll('maintenance');
  const vehicles = getAll('vehicles');

  const openLogs = logs.filter((m) => m.status !== 'done');
  const doneLogs = logs.filter((m) => m.status === 'done');
  const now = new Date();
  const monthCost = logs
    .filter((m) => {
      const d = new Date(m.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, m) => s + (Number(m.cost) || 0), 0);
  const totalCost = logs.reduce((s, m) => s + (Number(m.cost) || 0), 0);

  document.getElementById('mtOpenCount').textContent = openLogs.length;
  document.getElementById('mtDoneCount').textContent = doneLogs.length;
  document.getElementById('mtMonthCost').textContent = formatCurrency(monthCost);
  document.getElementById('mtTotalCost').textContent = formatCurrency(totalCost);

  const q = searchEl.value.trim().toLowerCase();
  const filtered = logs.filter((m) => {
    if (statusEl.value && m.status !== statusEl.value) return false;
    if (typeEl.value && m.type !== typeEl.value) return false;
    if (q) {
      const veh = getById('vehicles', m.vehicleId);
      const hay = `${m.id} ${veh?.name || ''} ${veh?.registrationNo || ''} ${m.serviceCenter} ${m.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('mtTableBody');
  tbody.innerHTML = filtered.length
    ? filtered
        .map((m) => {
          const veh = getById('vehicles', m.vehicleId);
          return `
            <tr>
              <td><strong>${escapeHtml(m.id)}</strong></td>
              <td>${escapeHtml(veh?.name || m.vehicleId)}<br><span class="text-xs text-muted">${escapeHtml(veh?.registrationNo || '')}</span></td>
              <td>${escapeHtml(m.type)}</td>
              <td class="text-xs">${escapeHtml(m.serviceCenter)}</td>
              <td class="text-xs">${formatDate(m.date)}</td>
              <td><strong>${formatCurrency(m.cost)}</strong></td>
              <td class="text-xs">${escapeHtml(m.description)}</td>
              <td>${statusBadge(m.status)}</td>
              <td>
                <div style="display:flex;gap:6px;">
                  ${
                    m.status === 'scheduled'
                      ? `<button type="button" class="btn btn-secondary btn-sm" data-progress="${escapeHtml(m.id)}">Start</button>`
                      : ''
                  }
                  ${
                    m.status !== 'done'
                      ? `<button type="button" class="btn btn-primary btn-sm" data-done="${escapeHtml(m.id)}">Mark Done</button>`
                      : '<span class="text-xs text-muted">Closed</span>'
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No maintenance records found.</td></tr>`;

  tbody.querySelectorAll('[data-progress]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-progress');
      const m = getById('maintenance', id);
      update('maintenance', id, { status: 'in-progress' });
      if (m) update('vehicles', m.vehicleId, { status: 'maintenance' });
      showToast(`Maintenance ${id} marked in-progress.`, 'info');
      render();
    })
  );

  tbody.querySelectorAll('[data-done]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-done');
      const m = getById('maintenance', id);
      update('maintenance', id, { status: 'done' });
      if (m) update('vehicles', m.vehicleId, { status: 'available' });
      logActivity(`Maintenance ${id} completed; vehicle back to Available`, session.name, 'maintenance');
      showToast(`Maintenance ${id} done! Vehicle is now Available.`, 'success');
      render();
    })
  );

  // Upcoming due list
  const cutoff = Date.now() + 15 * 86400000;
  const dueItems = [];
  vehicles.forEach((v) => {
    if (v.insuranceExpiry && new Date(v.insuranceExpiry).getTime() <= cutoff) {
      dueItems.push({ v, kind: 'Insurance', date: v.insuranceExpiry });
    }
    if (v.pucExpiry && new Date(v.pucExpiry).getTime() <= cutoff) {
      dueItems.push({ v, kind: 'PUC', date: v.pucExpiry });
    }
    if (v.nextServiceDueDate && new Date(v.nextServiceDueDate).getTime() <= cutoff) {
      dueItems.push({ v, kind: 'Service', date: v.nextServiceDueDate });
    }
  });
  document.getElementById('mtUpcomingDue').innerHTML = dueItems.length
    ? dueItems
        .map(
          (item) => `
          <div class="attention-item">
            <div><strong>${escapeHtml(item.v.name)}</strong> (${escapeHtml(item.v.registrationNo)}) &bull; ${escapeHtml(item.kind)} due ${formatDate(item.date)}</div>
            <span class="badge badge-pending">${escapeHtml(item.kind)}</span>
          </div>
        `
        )
        .join('')
    : '<div class="text-sm text-muted">No upcoming compliance or service dues in the next 15 days.</div>';
}

document.getElementById('scheduleMaintBtn').addEventListener('click', () => {
  const vehs = getAll('vehicles').filter((v) => v.status !== 'inactive' && v.status !== 'on-trip');
  document.getElementById('mtVehicle').innerHTML = vehs
    .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)} (${escapeHtml(v.registrationNo)})</option>`)
    .join('');
  document.getElementById('mtDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('mtModal').hidden = false;
});

document.getElementById('mtForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const vehicleId = document.getElementById('mtVehicle').value;
  const veh = getById('vehicles', vehicleId);
  const id = nextId('maintenance', 'MT-', 3);

  insert('maintenance', {
    id,
    vehicleId,
    type: document.getElementById('mtType').value,
    serviceCenter: document.getElementById('mtCenter').value.trim(),
    date: document.getElementById('mtDate').value,
    cost: Number(document.getElementById('mtCost').value) || 0,
    description: document.getElementById('mtDesc').value.trim(),
    status: 'in-progress',
  });

  update('vehicles', vehicleId, { status: 'maintenance' });
  logActivity(`${veh?.name || vehicleId} sent to maintenance (${id})`, session.name, 'maintenance');
  showToast(`Vehicle sent to maintenance (${id}).`, 'warning');
  document.getElementById('mtModal').hidden = true;
  e.target.reset();
  render();
});

document.getElementById('closeMtBtn').addEventListener('click', () => (document.getElementById('mtModal').hidden = true));
document.getElementById('cancelMtBtn').addEventListener('click', () => (document.getElementById('mtModal').hidden = true));
[searchEl, statusEl, typeEl].forEach((el) => el.addEventListener('input', render));
window.addEventListener('storage', render);
render();

