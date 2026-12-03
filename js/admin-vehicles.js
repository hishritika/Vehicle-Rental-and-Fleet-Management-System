/**
 * FleetDrive — Admin Vehicles Management (js/admin-vehicles.js)
 */
// Initialize admin vehicles management page
function initAdminVehicles() {
  var session = window.FleetAuth.requireAdminSession();
  if (!session) return;
  window.FleetNav.renderUnifiedNav({ active: 'admin', adminTab: 'vehicles' });

  var DB = window.FleetDB;
  var UI = window.FleetUI;

  var searchEl = document.getElementById('vehSearch');
  var catEl = document.getElementById('vehCatFilter');
  var statusEl = document.getElementById('vehStatusFilter');
  var hubEl = document.getElementById('vehHubFilter');
  var tableWrap = document.getElementById('vehTableWrap');
  var gridWrap = document.getElementById('vehGridWrap');
  var tableBody = document.getElementById('vehTableBody');

  var isGridView = false;
  var editingId = null;

  var imgSelect = document.getElementById('vfImageSelect');
  var allVehs = DB.getAll('vehicles');
  var seenImgs = {};
  var uniqueImages = [];
  for (var i = 0; i < allVehs.length; i++) {
    var img = allVehs[i].image;
    if (img && img.indexOf('data:') !== 0 && !seenImgs[img]) {
      seenImgs[img] = true;
      uniqueImages.push(img);
    }
  }
  uniqueImages.sort();
  for (var j = 0; j < uniqueImages.length; j++) {
    var opt = document.createElement('option');
    opt.value = uniqueImages[j];
    opt.textContent = uniqueImages[j].replace('images/vehicles/', '');
    imgSelect.appendChild(opt);
  }

  var previewImg = document.getElementById('vfPreviewImg');
  imgSelect.addEventListener('change', function () {
    previewImg.src = '../' + imgSelect.value;
  });

  function getFiltered() {
    var q = searchEl.value.trim().toLowerCase();
    return DB.getAll('vehicles').filter(function (v) {
      if (catEl.value && v.category !== catEl.value) return false;
      if (statusEl.value && v.status !== statusEl.value) return false;
      if (hubEl.value && v.hub !== hubEl.value) return false;
      if (q && (v.id + ' ' + v.name + ' ' + v.brand + ' ' + v.registrationNo + ' ' + v.hub).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function render() {
    var list = getFiltered();
    tableWrap.hidden = isGridView;
    gridWrap.hidden = !isGridView;

    if (!isGridView) {
      tableBody.innerHTML = list.length
        ? list.map(function (v) {
            var nextStatus = v.status === 'available' ? 'maintenance' : 'available';
            var toggleLabel = v.status === 'available' ? 'Set Maint' : 'Set Avail';
            return '<tr>' +
              '<td><strong>' + UI.escapeHtml(v.id) + '</strong> &bull; ' + UI.escapeHtml(v.name) + '</td>' +
              '<td>' + UI.escapeHtml(UI.categoryLabel(v.category)) + '</td>' +
              '<td><code>' + UI.escapeHtml(v.registrationNo) + '</code></td>' +
              '<td>' + UI.escapeHtml(v.hub) + '</td>' +
              '<td><strong>' + UI.formatCurrency(v.pricePerDay) + '</strong></td>' +
              '<td>' + (Number(v.odometerKm) || 0).toLocaleString('en-IN') + ' km</td>' +
              '<td>' + UI.statusBadge(v.status) + '</td>' +
              '<td><div style="display:flex;gap:6px;">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-edit="' + UI.escapeHtml(v.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-toggle-status="' + UI.escapeHtml(v.id) + '" data-next="' + nextStatus + '">' + toggleLabel + '</button>' +
                '<button type="button" class="btn btn-danger btn-sm" data-del="' + UI.escapeHtml(v.id) + '">Delete</button>' +
              '</div></td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="8" class="text-muted" style="text-align:center;padding:24px;">No vehicles match your filters.</td></tr>';
    } else {
      gridWrap.innerHTML = list.map(function (v) {
        var src = v.image.indexOf('data:') === 0 ? v.image : '../' + v.image;
        var fb = UI.getVehiclePlaceholderSvg(v.category);
        return '<article class="card" style="overflow:hidden;display:flex;flex-direction:column;">' +
          '<div class="vehicle-media"><img src="' + UI.escapeHtml(src) + '" alt="' + UI.escapeHtml(v.name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'' + fb + '\'"></div>' +
          '<div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;"><span class="badge badge-category">' + UI.escapeHtml(UI.categoryLabel(v.category)) + '</span>' + UI.statusBadge(v.status) + '</div>' +
            '<h4>' + UI.escapeHtml(v.name) + '</h4>' +
            '<div class="text-xs text-muted">' + UI.escapeHtml(v.registrationNo) + ' &bull; ' + UI.escapeHtml(v.hub) + '</div>' +
            '<div style="margin-top:auto;padding-top:10px;border-top:1px solid #E4E8EE;display:flex;justify-content:space-between;align-items:center;">' +
              '<strong>' + UI.formatCurrency(v.pricePerDay) + '/d</strong>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit="' + UI.escapeHtml(v.id) + '">Edit</button>' +
            '</div>' +
          '</div>' +
        '</article>';
      }).join('');
    }

    var editBtns = document.querySelectorAll('[data-edit]');
    for (var e = 0; e < editBtns.length; e++) {
      editBtns[e].addEventListener('click', function () { openVehicleDrawer(this.getAttribute('data-edit')); });
    }
    var togBtns = document.querySelectorAll('[data-toggle-status]');
    for (var t = 0; t < togBtns.length; t++) {
      togBtns[t].addEventListener('click', function () {
        var id = this.getAttribute('data-toggle-status');
        var next = this.getAttribute('data-next');
        DB.update('vehicles', id, { status: next });
        UI.showToast('Vehicle ' + id + ' status set to ' + next + '.', 'info');
        render();
      });
    }
    var delBtns = document.querySelectorAll('[data-del]');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function () {
        var id = this.getAttribute('data-del');
        if (!window.confirm('Delete vehicle ' + id + ' from fleet?')) return;
        DB.remove('vehicles', id);
        DB.logActivity('Deleted vehicle ' + id, 'Admin', 'vehicle');
        UI.showToast('Vehicle ' + id + ' deleted.', 'info');
        render();
      });
    }
  }

  function openVehicleDrawer(id) {
    editingId = id;
    var v = id ? DB.getById('vehicles', id) : null;
    document.getElementById('vehDrawerTitle').textContent = v ? 'Edit ' + v.id : 'Add New Vehicle';
    document.getElementById('vfBrand').value = v ? v.brand : '';
    document.getElementById('vfModel').value = v ? v.model : '';
    document.getElementById('vfCategory').value = v ? v.category : 'suv';
    document.getElementById('vfHub').value = v ? v.hub : 'Mathura Cantt';
    document.getElementById('vfPlate').value = v ? v.registrationNo : '';
    document.getElementById('vfPrice').value = v ? v.pricePerDay : 2500;
    document.getElementById('vfSeats').value = v ? v.seats : 5;
    document.getElementById('vfFuel').value = v ? v.fuel : 'Petrol';
    document.getElementById('vfTrans').value = v ? v.transmission : 'Manual';
    document.getElementById('vfOdo').value = v ? v.odometerKm : 10000;
    document.getElementById('vfStatus').value = v ? v.status : 'available';

    if (v && v.image) {
      imgSelect.value = v.image;
      previewImg.src = '../' + v.image;
    } else {
      previewImg.src = '../' + imgSelect.value;
    }
    document.getElementById('vehDrawer').hidden = false;
  }

  document.getElementById('vehForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var brand = document.getElementById('vfBrand').value.trim();
    var model = document.getElementById('vfModel').value.trim();
    var payload = {
      name: (brand + ' ' + model).trim(),
      brand: brand,
      model: model,
      category: document.getElementById('vfCategory').value,
      hub: document.getElementById('vfHub').value,
      registrationNo: document.getElementById('vfPlate').value.trim().toUpperCase(),
      pricePerDay: Number(document.getElementById('vfPrice').value),
      seats: Number(document.getElementById('vfSeats').value),
      fuel: document.getElementById('vfFuel').value,
      transmission: document.getElementById('vfTrans').value,
      odometerKm: Number(document.getElementById('vfOdo').value),
      status: document.getElementById('vfStatus').value,
      image: imgSelect.value,
    };

    if (editingId) {
      DB.update('vehicles', editingId, payload);
      DB.logActivity('Updated vehicle ' + editingId + ' (' + payload.name + ')', 'Admin', 'vehicle');
      UI.showToast('Vehicle ' + editingId + ' updated.', 'success');
    } else {
      var newId = DB.nextId('vehicles', 'VH-', 3);
      var newVehicle = {
        id: newId,
        name: payload.name,
        brand: payload.brand,
        model: payload.model,
        category: payload.category,
        hub: payload.hub,
        registrationNo: payload.registrationNo,
        pricePerDay: payload.pricePerDay,
        seats: payload.seats,
        fuel: payload.fuel,
        transmission: payload.transmission,
        odometerKm: payload.odometerKm,
        status: payload.status,
        image: payload.image,
        mileage: '18 km/l',
        features: ['FASTag', 'First Aid Kit'],
        insuranceExpiry: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
        pucExpiry: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
        nextServiceDueDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
      };
      DB.insert('vehicles', newVehicle);
      DB.logActivity('Added vehicle ' + newId + ' (' + payload.name + ')', 'Admin', 'vehicle');
      UI.showToast('Vehicle ' + newId + ' added.', 'success');
    }
    document.getElementById('vehDrawer').hidden = true;
    render();
  });

  document.getElementById('addVehicleBtn').addEventListener('click', function () { openVehicleDrawer(null); });
  document.getElementById('closeVehDrawerBtn').addEventListener('click', function () { document.getElementById('vehDrawer').hidden = true; });
  document.getElementById('cancelVehDrawerBtn').addEventListener('click', function () { document.getElementById('vehDrawer').hidden = true; });
  document.getElementById('toggleViewBtn').addEventListener('click', function () {
    isGridView = !isGridView;
    this.textContent = isGridView ? 'Table View' : 'Grid View';
    render();
  });

  [searchEl, catEl, statusEl, hubEl].forEach(function (el) { el.addEventListener('input', render); });
  window.addEventListener('storage', render);
  render();
}
initAdminVehicles();

