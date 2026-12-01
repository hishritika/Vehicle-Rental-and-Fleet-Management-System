/**
 * FleetDrive — Admin Reports & Demo Reset (js/admin/reports.js)
 */

import { getAll, resetAllData } from '../db.js';
import { formatCurrency, categoryLabel, showConfirm, showToast, exportToCsv, escapeHtml } from '../ui.js';
import { initAdminLayout } from './layout.js';

const session = initAdminLayout({ activeNav: 'reports', title: 'Reports & Settings' });
if (!session) throw new Error('Redirecting');

const fromEl = document.getElementById('repFrom');
const toEl = document.getElementById('repTo');

// Default range: last 6 months to today
const now = new Date();
const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1);
fromEl.value = sixMonthsAgo.toISOString().slice(0, 10);
toEl.value = now.toISOString().slice(0, 10);

function getFilteredBookings() {
  const fromMs = fromEl.value ? new Date(fromEl.value).getTime() : 0;
  const toMs = toEl.value ? new Date(toEl.value).getTime() + 86400000 : Infinity;
  return getAll('bookings').filter((b) => {
    if (['cancelled', 'rejected'].includes(b.status)) return false;
    const t = new Date(b.createdAt).getTime();
    return t >= fromMs && t <= toMs;
  });
}

function render() {
  const bookings = getFilteredBookings();
  const vehicles = getAll('vehicles');
  const maintenance = getAll('maintenance');
  const vehMap = Object.fromEntries(vehicles.map((v) => [v.id, v]));

  // 1. Revenue by Category
  const cats = ['suv', 'sedan', 'hatchback', 'two-wheeler'];
  document.getElementById('repCatBody').innerHTML = cats
    .map((c) => {
      const list = bookings.filter((b) => vehMap[b.vehicleId]?.category === c);
      const rev = list.reduce((s, b) => s + (Number(b.total) || 0), 0);
      return `<tr><td><strong>${escapeHtml(categoryLabel(c))}</strong></td><td>${list.length}</td><td>${formatCurrency(rev)}</td></tr>`;
    })
    .join('');

  // 2. Revenue by Hub
  const hubs = ['Mathura Cantt', 'Mathura Junction', 'Highway Hub', 'Vrindavan Hub'];
  document.getElementById('repHubBody').innerHTML = hubs
    .map((h) => {
      const list = bookings.filter((b) => b.pickupHub === h);
      const rev = list.reduce((s, b) => s + (Number(b.total) || 0), 0);
      return `<tr><td><strong>${escapeHtml(h)}</strong></td><td>${list.length}</td><td>${formatCurrency(rev)}</td></tr>`;
    })
    .join('');

  // 3. Top 5 Vehicles
  const byVeh = {};
  bookings.forEach((b) => {
    if (!byVeh[b.vehicleId]) byVeh[b.vehicleId] = { count: 0, rev: 0 };
    byVeh[b.vehicleId].count += 1;
    byVeh[b.vehicleId].rev += Number(b.total) || 0;
  });
  const top5 = Object.entries(byVeh)
    .sort((a, b) => b[1].count - a[1].count || b[1].rev - a[1].rev)
    .slice(0, 5);

  document.getElementById('repTopVehBody').innerHTML = top5.length
    ? top5
        .map(
          ([vid, stat]) =>
            `<tr><td><strong>${escapeHtml(vehMap[vid]?.name || vid)}</strong></td><td>${stat.count}</td><td>${formatCurrency(stat.rev)}</td></tr>`
        )
        .join('')
    : `<tr><td colspan="3" class="text-muted">No bookings in selected range.</td></tr>`;

  // 4. Maintenance Cost Summary
  const maintCost = maintenance.reduce((s, m) => s + (Number(m.cost) || 0), 0);
  const openMaint = maintenance.filter((m) => m.status !== 'done').length;
  const totalRevenue = bookings.reduce((s, b) => s + (Number(b.total) || 0), 0);
  document.getElementById('repMaintSummary').innerHTML = `
    <div class="attention-item"><span>Total Booking Revenue (Range)</span><strong>${formatCurrency(totalRevenue)}</strong></div>
    <div class="attention-item"><span>Total Maintenance Spend</span><strong>${formatCurrency(maintCost)}</strong></div>
    <div class="attention-item"><span>Open Service Logs</span><strong>${openMaint}</strong></div>
    <div class="attention-item"><span>Active Fleet Size</span><strong>${vehicles.filter((v) => v.status !== 'inactive').length} vehicles</strong></div>
  `;
}

document.getElementById('exportRepCsvBtn').addEventListener('click', () => {
  const bookings = getFilteredBookings();
  const vehicles = getAll('vehicles');
  const vehMap = Object.fromEntries(vehicles.map((v) => [v.id, v]));
  const rows = bookings.map((b) => [
    b.id,
    vehMap[b.vehicleId]?.name || b.vehicleId,
    b.pickupHub,
    b.days,
    b.total,
    b.status,
  ]);
  exportToCsv('fleetdrive-report.csv', ['BookingID', 'Vehicle', 'Hub', 'Days', 'Total', 'Status'], rows);
  showToast('Report exported to CSV.', 'success');
});

document.getElementById('printRepBtn').addEventListener('click', () => window.print());

document.getElementById('resetDemoBtn').addEventListener('click', async () => {
  const ok = await showConfirm({
    title: 'Reset All Demo Data?',
    message: 'This will clear all custom bookings, users, and edits in localStorage and restore fresh demo data.',
    confirmText: 'Reset Demo Data',
    danger: true,
  });
  if (!ok) return;
  resetAllData();
  showToast('Demo data reset to initial seed!', 'success');
  render();
});

[fromEl, toEl].forEach((el) => el.addEventListener('change', render));
window.addEventListener('storage', render);
render();

