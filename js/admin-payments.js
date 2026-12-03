/**
 * FleetDrive — Admin Payments & Refunds (js/admin-payments.js)
 */
// Initialize admin payments and refunds page
function initAdminPayments() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'payments' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;
  var searchEl = document.getElementById('paySearch');
  var methodEl = document.getElementById('payMethodFilter');
  var statusEl = document.getElementById('payStatusFilter');

  function getFiltered() {
    var q = searchEl.value.trim().toLowerCase();
    return DB.getAll('payments').sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).filter(function (p) {
      if (methodEl.value && p.method !== methodEl.value) return false;
      if (statusEl.value && p.status !== statusEl.value) return false;
      if (q) {
        var cust = DB.getById('users', p.userId);
        if ((p.id + ' ' + p.bookingId + ' ' + p.reference + ' ' + (cust ? cust.name : '')).toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    var all = DB.getAll('payments');
    var paidSum = 0;
    var pendSum = 0;
    var refSum = 0;
    var digitalCount = 0;
    for (var pIdx = 0; pIdx < all.length; pIdx++) {
      var pItem = all[pIdx];
      var amt = Number(pItem.amount) || 0;
      if (pItem.status === 'paid') paidSum += amt;
      else if (pItem.status === 'pending') pendSum += amt;
      else if (pItem.status === 'refunded') refSum += amt;
      if (pItem.method !== 'Cash') digitalCount += 1;
    }

    document.getElementById('payCollected').textContent = UI.formatCurrency(paidSum);
    document.getElementById('payPending').textContent = UI.formatCurrency(pendSum);
    document.getElementById('payRefunded').textContent = UI.formatCurrency(refSum);
    document.getElementById('payDigitalRatio').textContent = (all.length ? Math.round((digitalCount / all.length) * 100) : 0) + '%';

    var list = getFiltered();
    var tbody = document.getElementById('payTableBody');
    tbody.innerHTML = list.length
      ? list.map(function (p) {
          var cust = DB.getById('users', p.userId);
          return '<tr>' +
            '<td><strong>' + UI.escapeHtml(p.id) + '</strong></td>' +
            '<td><code>' + UI.escapeHtml(p.bookingId) + '</code></td>' +
            '<td>' + UI.escapeHtml(cust ? cust.name : p.userId) + '</td>' +
            '<td>' + UI.escapeHtml(p.method) + '</td>' +
            '<td class="text-xs"><code>' + UI.escapeHtml(p.reference) + '</code></td>' +
            '<td class="text-xs">' + UI.formatDate(p.date) + '</td>' +
            '<td><strong>' + UI.formatCurrency(p.amount) + '</strong></td>' +
            '<td>' + UI.statusBadge(p.status) + '</td>' +
            '<td><div style="display:flex;gap:6px;">' +
              (p.status === 'pending' ? '<button type="button" class="btn btn-primary btn-sm" data-paid="' + UI.escapeHtml(p.id) + '">Mark Paid</button>' : '') +
              (p.status === 'paid' ? '<button type="button" class="btn btn-danger btn-sm" data-refund="' + UI.escapeHtml(p.id) + '">Refund</button>' : '') +
            '</div></td></tr>';
        }).join('')
      : '<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">No payment records match your filters.</td></tr>';

    var total = 0;
    for (var lIdx = 0; lIdx < list.length; lIdx++) {
      total += Number(list[lIdx].amount) || 0;
    }
    document.getElementById('payTableFoot').innerHTML =
      '<tr style="background:#F5F7FA;font-weight:700;"><td colspan="6">Filtered Total (' + list.length + ' transactions)</td><td colspan="3">' + UI.formatCurrency(total) + '</td></tr>';

    var paidBtns = tbody.querySelectorAll('[data-paid]');
    for (var i = 0; i < paidBtns.length; i++) {
      paidBtns[i].addEventListener('click', function () {
        var id = this.getAttribute('data-paid');
        DB.update('payments', id, { status: 'paid' });
        UI.showToast('Payment ' + id + ' marked paid.', 'success');
        render();
      });
    }
    var refBtns = tbody.querySelectorAll('[data-refund]');
    for (var j = 0; j < refBtns.length; j++) {
      refBtns[j].addEventListener('click', function () {
        var id = this.getAttribute('data-refund');
        if (!window.confirm('Mark payment ' + id + ' as Refunded?')) return;
        DB.update('payments', id, { status: 'refunded' });
        UI.showToast('Payment ' + id + ' refunded.', 'info');
        render();
      });
    }
  }

  document.getElementById('recordPayBtn').addEventListener('click', function () {
    document.getElementById('pmBooking').innerHTML = DB.getAll('bookings').map(function (b) {
      return '<option value="' + UI.escapeHtml(b.id) + '">' + UI.escapeHtml(b.id) + ' — ' + UI.formatCurrency(b.total) + '</option>';
    }).join('');
    document.getElementById('payModal').hidden = false;
  });

  document.getElementById('payForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var bkId = document.getElementById('pmBooking').value;
    var bk = DB.getById('bookings', bkId);
    var id = DB.nextId('payments', 'PAY-', 3);
    DB.insert('payments', {
      id: id, bookingId: bkId, userId: bk ? bk.userId : '',
      amount: Number(document.getElementById('pmAmount').value) || 0,
      method: document.getElementById('pmMethod').value, status: 'paid',
      reference: document.getElementById('pmRef').value.trim(), date: new Date().toISOString(),
    });
    UI.showToast('Payment ' + id + ' recorded.', 'success');
    document.getElementById('payModal').hidden = true;
    e.target.reset();
    render();
  });

  document.getElementById('closePayBtn').addEventListener('click', function () { document.getElementById('payModal').hidden = true; });
  document.getElementById('cancelPayBtn').addEventListener('click', function () { document.getElementById('payModal').hidden = true; });
  [searchEl, methodEl, statusEl].forEach(function (el) { el.addEventListener('input', render); });
  window.addEventListener('storage', render);
  render();
}
initAdminPayments();

