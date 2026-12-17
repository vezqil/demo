/* Manufacturing: production orders, bill of materials (BOM), consumption, finished goods, history.
   Flexible on purpose: any product can be made from any list of materials/parts. Nothing here assumes
   a particular factory process. All stock/cost rules live in Svc (services.js). */
App.ready(function () {
  const E = App.esc, $ = App.$, by = () => Svc.currentUser().name;
  const db = () => Svc.db();
  const canEdit = () => Perm.can('manufacturing', 'edit');
  const prod = id => Svc.getProduct(id) || { name: id, sku: '', unit: '', purchasePrice: 0 };
  const cost = id => Svc.num(prod(id).purchasePrice);
  const productItems = () => db().products.filter(p => p.status === 'Active').map(p => ({ id: p.id, label: p.name, sub: p.sku + ' · ' + p.type, right: App.num(Svc.stockOf(p.id)) + ' ' + p.unit }));
  const makeItems = () => db().products.filter(p => p.status === 'Active' && p.type !== 'Raw Material').map(p => ({ id: p.id, label: p.name, sub: p.sku + ' · ' + p.type, right: App.num(Svc.stockOf(p.id)) + ' ' + p.unit }));
  const orders = () => db().production.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const activeOrders = () => orders().filter(o => o.status === 'Planned' || o.status === 'In Progress');
  const ready = () => { App.applyPerms(); };

  /* ================= summary cards ================= */
  function cards() {
    const all = orders(), mon = Svc.todayStr().slice(0, 8) + '01';
    const planned = all.filter(o => o.status === 'Planned').length, prog = all.filter(o => o.status === 'In Progress').length;
    const done = all.filter(o => o.status === 'Completed' && (o.completedAt || '').slice(0, 10) >= mon);
    const made = Svc.sum(done, o => o.actualOutput || 0), short = shortages().length;
    const c = (i, tone, l, v, n) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n + '</div></div></div></div>';
    $('#mCards').innerHTML = c('bi-calendar-event', '', 'Planned orders', planned, 'Waiting to start') + c('bi-gear-fill', 'amber', 'In progress', prog, 'Being made now') +
      c('bi-check2-circle', 'green', 'Completed this month', done.length, App.num(made) + ' units made') + c('bi-exclamation-triangle', short ? 'red' : 'grey', 'Material shortages', short, short ? 'Buy before production' : 'All materials available');
  }

  /* materials needed by open orders vs stock */
  function shortages() {
    const need = {};
    activeOrders().forEach(o => o.materials.forEach(m => { need[m.productId] = (need[m.productId] || 0) + Svc.num(m.estQty); }));
    return Object.keys(need).map(id => ({ id, need: need[id], have: Svc.stockOf(id), missing: Svc.round2(need[id] - Svc.stockOf(id)) })).filter(x => x.missing > 0);
  }

  /* ================= overview ================= */
  function overview() {
    const q = activeOrders();
    $('#mQueue').innerHTML = q.length ? '<ul class="list-clean">' + q.map(o => '<li class="d-flex justify-content-between align-items-center gap-2 py-2 border-bottom"><div><a href="#" class="link-strong" data-view="' + E(o.id) + '">' + E(o.id) + '</a> — ' + E(prod(o.productId).name) +
      '<div class="cell-sub">' + App.num(o.qty) + ' ' + E(prod(o.productId).unit) + (o.dueDate ? ' · due ' + App.date(o.dueDate) : '') + '</div></div><div>' + App.badge(o.status) + '</div></li>').join('') + '</ul>'
      : '<div class="empty-state"><i class="bi bi-gear"></i><strong>Nothing is being made right now</strong>Click "New Production Order" to plan production.</div>';
    const s = shortages();
    $('#mShort').innerHTML = s.length ? '<ul class="list-clean">' + s.map(x => '<li class="py-2 border-bottom"><div class="fw-semibold">' + E(prod(x.id).name) + '</div><div class="cell-sub">Need ' + App.num(x.need) + ' · in stock ' + App.num(x.have) + ' · <span class="text-danger fw-semibold">short by ' + App.num(x.missing) + ' ' + E(prod(x.id).unit) + '</span></div></li>').join('') + '</ul><a class="btn btn-sm btn-outline-secondary mt-3" href="purchases.html"><i class="bi bi-bag-plus me-1"></i>Buy materials</a>'
      : '<div class="help-strip success"><i class="bi bi-check-circle"></i><div>All materials needed for open orders are in stock.</div></div>';
    $('#mQueue').querySelectorAll('[data-view]').forEach(a => a.onclick = e => { e.preventDefault(); view(a.dataset.view); });
  }
  $('#goOrders').onclick = e => { e.preventDefault(); bootstrap.Tab.getOrCreateInstance($('[data-bs-target="#m-orders"]')).show(); };

  /* ================= production orders table ================= */
  const oRows = () => orders().map(o => Object.assign({}, o, { pname: prod(o.productId).name, pcode: prod(o.productId).sku }));
  const oTable = new App.DataTable({
    el: '#oTable', data: oRows, search: '#oSearch', filters: [{ el: '#oStatus', test: (r, v) => r.status === v }], defaultSort: { key: 'createdAt', dir: 'desc' }, pageSize: 8,
    searchText: r => r.id + ' ' + r.pname + ' ' + r.pcode, onRowClick: r => view(r.id), emptyIcon: 'bi-clipboard-check', emptyTitle: 'No production orders yet', emptyText: 'Click "New Production Order" to start.',
    columns: [
      { key: 'id', label: 'Order', render: r => '<span class="fw-semibold">' + E(r.id) + '</span><div class="cell-sub">' + App.date(r.startDate) + '</div>', nowrap: true },
      { key: 'pname', label: 'Product', render: r => '<div class="cell-main">' + E(r.pname) + '</div><div class="cell-sub">' + E(r.pcode) + '</div>' },
      { key: 'qty', label: 'Quantity', align: 'end', render: r => App.num(r.status === 'Completed' ? r.actualOutput : r.qty) + ' <span class="text-muted">' + E(prod(r.productId).unit) + '</span>' },
      { key: 'dueDate', label: 'Due', render: r => App.date(r.dueDate) },
      { key: 'status', label: 'Status', render: r => App.badge(r.status) },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'View details') +
        (['Planned', 'In Progress'].includes(r.status) && canEdit() ? ' ' + (r.status === 'Planned' ? App.iconBtn('start', r.id, 'bi-play-fill', 'Start production', 'btn-outline-primary') + ' ' : '') + App.iconBtn('complete', r.id, 'bi-check2-circle', 'Complete order', 'btn-outline-success') + ' ' + App.iconBtn('edit', r.id, 'bi-pencil', 'Edit order') + ' ' + App.iconBtn('cancel', r.id, 'bi-x-circle', 'Cancel order', 'btn-outline-danger') : '') }
    ],
    onAction: (a, r) => act(a, r.id)
  });

  async function act(a, id) {
    const po = db().production.find(x => x.id === id); if (!po) return;
    try {
      if (a === 'view') return view(id);
      if (a === 'edit') return openOrder(po);
      if (a === 'complete') return openComplete(po);
      if (a === 'start') {
        if (!await App.confirm({ title: 'Start production?', message: 'Order ' + po.id + ' will be marked as In Progress. Stock does not change until you complete it.', confirmText: 'Start production' })) return;
        Svc.startProduction(id, by()); App.toast(po.id + ' is now in progress.'); refresh();
      }
      if (a === 'cancel') {
        if (!await App.confirm({ title: 'Cancel this order?', message: 'Order ' + po.id + ' will be cancelled. No stock is changed.', confirmText: 'Yes, cancel order', cancelText: 'Keep order', tone: 'danger' })) return;
        Svc.cancelProduction(id, by()); App.toast(po.id + ' was cancelled.', 'info'); refresh();
      }
    } catch (err) { App.toast(err.message, 'error'); }
  }

  /* ================= BOM table ================= */
  const bRows = () => db().boms.map(b => Object.assign({}, b, { pname: prod(b.productId).name, count: b.components.length, cost: Svc.round2(Svc.sum(b.components, c => c.qty * cost(c.productId))) }));
  const bTable = new App.DataTable({
    el: '#bTable', data: bRows, search: '#bSearch', pageSize: 8, searchText: r => r.id + ' ' + r.name + ' ' + r.pname, emptyIcon: 'bi-diagram-3', emptyTitle: 'No material lists yet', emptyText: 'A material list saves you from re-typing materials for products you make often.',
    columns: [
      { key: 'name', label: 'Material list', render: r => '<div class="cell-main">' + E(r.name) + '</div><div class="cell-sub">' + E(r.id) + '</div>' },
      { key: 'pname', label: 'Makes', render: r => E(r.pname) },
      { key: 'count', label: 'Materials', align: 'end', render: r => r.count + ' item' + (r.count === 1 ? '' : 's') },
      { key: 'cost', label: 'Material cost per unit', align: 'end', render: r => '<span class="text-money">' + App.money(r.cost) + '</span>' },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('bview', r.id, 'bi-eye', 'View materials') + (Perm.can('manufacturing', 'create') ? ' ' + App.iconBtn('bedit', r.id, 'bi-pencil', 'Edit list') + ' ' + App.iconBtn('buse', r.id, 'bi-clipboard-plus', 'Make a production order from this list', 'btn-outline-primary') : '') }
    ],
    onAction: (a, r) => { const b = db().boms.find(x => x.id === r.id); if (a === 'bview') viewBom(b); else if (a === 'bedit') openBom(b); else openOrder(null, b); }
  });
  function viewBom(b) {
    $('#vTitle').textContent = b.name;
    $('#vBody').innerHTML = '<p class="text-muted">Makes: <strong>' + E(prod(b.productId).name) + '</strong> — quantities below are for <strong>1 unit</strong>.</p><div class="table-responsive"><table class="table erp-table"><thead><tr><th>Material or part</th><th class="text-end">Qty per unit</th><th class="text-end">Cost per unit</th></tr></thead><tbody>' +
      b.components.map(c => '<tr><td>' + E(prod(c.productId).name) + '<div class="cell-sub">' + E(prod(c.productId).sku) + '</div></td><td class="text-end">' + App.num(c.qty) + ' ' + E(prod(c.productId).unit) + '</td><td class="text-end">' + App.money(c.qty * cost(c.productId)) + '</td></tr>').join('') + '</tbody></table></div>' + (b.notes ? '<p class="small text-muted">' + E(b.notes) + '</p>' : '');
    $('#vFoot').innerHTML = '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>'; App.openModal('vModal');
  }

  /* ================= consumption + finished goods + history ================= */
  const cRows = () => db().movements.filter(m => m.type === 'Raw Material Consumption').map(m => Object.assign({}, m, { pname: prod(m.productId).name, unit: prod(m.productId).unit }));
  const cTable = new App.DataTable({
    el: '#cTable', data: cRows, search: '#cSearch', defaultSort: { key: 'at', dir: 'desc' }, pageSize: 10, searchText: r => r.pname + ' ' + r.ref, emptyIcon: 'bi-box-arrow-up', emptyTitle: 'No materials used yet', emptyText: 'Materials used by completed production orders will appear here.',
    columns: [
      { key: 'at', label: 'Date', render: r => App.date(r.date), nowrap: true },
      { key: 'pname', label: 'Material', render: r => '<div class="cell-main">' + E(r.pname) + '</div><div class="cell-sub">' + E(prod(r.productId).sku) + '</div>' },
      { key: 'qty', label: 'Quantity used', align: 'end', render: r => '<span class="text-danger">−' + App.num(r.qty) + '</span> ' + E(r.unit) },
      { key: 'ref', label: 'Production order', render: r => '<a href="#" class="link-strong" data-view="' + E(r.ref) + '">' + E(r.ref) + '</a>' },
      { key: 'note', label: 'Note', render: r => r.note ? '<span class="chip chip-s">' + E(r.note) + '</span>' : '<span class="text-muted">—</span>' },
      { key: 'by', label: 'Entered by', cls: 'text-muted' }
    ]
  });
  const gRows = () => db().products.filter(p => p.type === 'Finished Product' || db().movements.some(m => m.productId === p.id && m.type === 'Manufacturing Completed')).map(p => {
    const done = db().production.filter(o => o.productId === p.id && o.status === 'Completed').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    const last = done[0]; return { id: p.id, p, name: p.name, stock: Svc.stockOf(p.id), made: Svc.sum(done, o => o.actualOutput), last: last ? last.completedAt : '', unitCost: last ? last.unitCost : 0, state: Svc.stockStatus(p) };
  });
  const gTable = new App.DataTable({
    el: '#gTable', data: gRows, search: '#gSearch', defaultSort: { key: 'name', dir: 'asc' }, pageSize: 10, searchText: r => r.name + ' ' + r.p.sku, emptyIcon: 'bi-boxes', emptyTitle: 'No finished goods yet',
    columns: [
      { key: 'name', label: 'Finished product', render: r => '<div class="cell-main">' + E(r.name) + '</div><div class="cell-sub">' + E(r.p.sku) + ' · ' + E(r.p.category) + '</div>' },
      { key: 'stock', label: 'In stock', align: 'end', render: r => '<strong>' + App.num(r.stock) + '</strong> ' + E(r.p.unit) },
      { key: 'state', label: 'Stock level', render: r => App.badge(r.state) },
      { key: 'made', label: 'Total made', align: 'end', render: r => App.num(r.made) },
      { key: 'last', label: 'Last made', render: r => r.last ? App.date(r.last) : '<span class="text-muted">Never</span>' },
      { key: 'unitCost', label: 'Last cost per unit', align: 'end', render: r => r.unitCost ? App.money(r.unitCost) : '—' },
      { key: 'sell', label: 'Selling price', align: 'end', value: r => r.p.sellingPrice, render: r => App.money(r.p.sellingPrice) }
    ]
  });
  const hRows = () => orders().filter(o => o.status === 'Completed').map(o => Object.assign({}, o, { pname: prod(o.productId).name, waste: Svc.sum(o.materials, m => Svc.num(m.wasteQty)) }));
  const hTable = new App.DataTable({
    el: '#hTable', data: hRows, search: '#hSearch', defaultSort: { key: 'completedAt', dir: 'desc' }, pageSize: 10, searchText: r => r.id + ' ' + r.pname, onRowClick: r => view(r.id), emptyIcon: 'bi-clock-history', emptyTitle: 'No completed production yet',
    columns: [
      { key: 'completedAt', label: 'Completed', render: r => App.date(r.completedAt), nowrap: true },
      { key: 'id', label: 'Order', render: r => '<span class="fw-semibold">' + E(r.id) + '</span>' },
      { key: 'pname', label: 'Product', render: r => E(r.pname) },
      { key: 'actualOutput', label: 'Made', align: 'end', render: r => App.num(r.actualOutput) },
      { key: 'materialCost', label: 'Material cost', align: 'end', render: r => App.money(r.materialCost) },
      { key: 'labour', label: 'Labour + other', align: 'end', value: r => r.labour + r.overhead, render: r => App.money(Svc.num(r.labour) + Svc.num(r.overhead)) },
      { key: 'totalCost', label: 'Total cost', align: 'end', render: r => '<span class="text-money">' + App.money(r.totalCost) + '</span>' },
      { key: 'unitCost', label: 'Cost per unit', align: 'end', render: r => App.money(r.unitCost) },
      { key: 'completedBy', label: 'By', cls: 'text-muted' }
    ]
  });
  $('#hExport').onclick = () => hTable.exportCSV('production-history');
  document.addEventListener('click', e => { const a = e.target.closest('#cTable [data-view]'); if (a) { e.preventDefault(); view(a.dataset.view); } });

  /* ================= material rows (shared by order + BOM + complete) ================= */
  function matTable(table, o) {
    const tbody = $('tbody', table), rows = [];
    function addRow(m) {
      const tr = App.html('<tr class="item-row"><td data-label="Material or part"><input class="form-control p-name" placeholder="Type a material name or code…" aria-label="Material or part"><div class="stock-hint"></div></td>' +
        '<td data-label="Per unit"><input type="number" min="0" step="any" class="form-control text-end m-per" placeholder="0" aria-label="Quantity per unit"></td>' +
        (o.full ? '<td class="text-end" data-label="Total needed"><span class="m-tot">—</span></td><td class="text-end" data-label="Estimated cost"><span class="m-cost">—</span></td>' : '') +
        '<td class="text-end"><button type="button" class="btn btn-sm btn-icon btn-outline-secondary" data-rm title="Remove" aria-label="Remove this material"><i class="bi bi-x-lg"></i></button></td></tr>');
      tbody.appendChild(tr);
      const r = { tr, productId: '', name: tr.querySelector('.p-name'), per: tr.querySelector('.m-per'), hint: tr.querySelector('.stock-hint') };
      r.combo = App.combo(r.name, { items: productItems, onSelect: it => { r.productId = it.id; (rows.indexOf(r) === rows.length - 1) && false; update(); }, onClear: () => { r.productId = ''; update(); } });
      if (m) { r.productId = m.productId; r.combo.set(m.productId); r.per.value = m.perUnit != null ? m.perUnit : m.qty; }
      rows.push(r); return r;
    }
    function update() {
      const qty = o.qty ? Svc.num(o.qty()) : 0, use = {};
      rows.forEach(r => { if (r.productId) use[r.productId] = (use[r.productId] || 0) + Svc.num(r.per.value) * qty; });
      rows.forEach(r => {
        const per = Svc.num(r.per.value), total = per * qty, p = r.productId ? prod(r.productId) : null;
        if (o.full) { r.tr.querySelector('.m-tot').textContent = p ? App.num(total) + ' ' + p.unit : '—'; r.tr.querySelector('.m-cost').textContent = p ? App.money(total * cost(r.productId)) : '—'; }
        if (!p) { r.hint.className = 'stock-hint'; r.hint.textContent = ''; return; }
        if (o.full && qty > 0) { const have = Svc.stockOf(r.productId), short = use[r.productId] > have + 1e-9; r.hint.className = 'stock-hint ' + (short ? 'bad' : 'ok'); r.hint.innerHTML = short ? '<i class="bi bi-exclamation-triangle-fill"></i>Short: only ' + App.num(have) + ' ' + E(p.unit) + ' in stock' : '<i class="bi bi-check-circle"></i>' + App.num(have) + ' ' + E(p.unit) + ' in stock'; }
        else { r.hint.className = 'stock-hint ok'; r.hint.innerHTML = 'Unit: ' + E(p.unit) + ' · in stock ' + App.num(Svc.stockOf(r.productId)); }
      });
      if (o.onChange) o.onChange(get());
    }
    tbody.addEventListener('input', e => { if (e.target.classList.contains('m-per')) update(); });
    tbody.addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]'); if (!rm) return; const r = rows.find(x => x.tr === rm.closest('tr'));
      document.querySelectorAll('.tooltip').forEach(t => t.remove());
      if (rows.length === 1) { r.combo.clear(); r.productId = ''; r.per.value = ''; } else { r.combo.destroy(); rows.splice(rows.indexOf(r), 1); r.tr.remove(); }
      update();
    });
    function get() { return rows.filter(r => r.productId).map(r => ({ productId: r.productId, perUnit: Svc.num(r.per.value), qty: Svc.num(r.per.value) })); }
    function set(list) { rows.forEach(r => r.combo.destroy()); rows.length = 0; tbody.innerHTML = ''; (list && list.length ? list : [null]).forEach(addRow); update(); }
    /* highlight rows that have a quantity but no chosen material, and rows missing a quantity */
    function check() {
      let bad = null;
      rows.forEach(r => {
        if (!r.productId && (r.name.value.trim() || Svc.num(r.per.value) > 0)) { App.setInvalid(r.name, 'Please pick a material from the list.'); bad = bad || r.name; }
        else if (r.productId && !(Svc.num(r.per.value) > 0)) { App.setInvalid(r.per, 'Enter a quantity.'); bad = bad || r.per; }
      });
      if (!rows.some(r => r.productId) && !bad) { bad = rows[0].name; App.setInvalid(bad, 'Add at least one material.'); }
      if (bad) { bad.focus(); App.toast('Please complete the highlighted materials.', 'warning'); }
      return !bad;
    }
    return { add: () => { const r = addRow(); r.name.focus(); }, get, set, update, check, rows };
  }

  /* ================= production order modal ================= */
  const poForm = $('#poForm'); let poProduct, poDirty = false;
  const poMats = matTable($('#poMats'), { full: true, qty: () => poForm.qty.value, onChange: totals });
  poProduct = App.combo($('#poProduct'), { items: makeItems, onSelect: it => { fillBomSelect(it.id); poDirty = true; }, onClear: () => fillBomSelect('') });
  $('#poAddMat').onclick = () => poMats.add();
  poForm.addEventListener('input', () => { poDirty = true; poMats.update(); });
  function fillBomSelect(pid) {
    const list = db().boms.filter(b => !pid || b.productId === pid);
    $('#poBom').innerHTML = (pid ? '<option value="">— None (enter materials myself) —</option>' : '<option value="">— Choose a product first —</option>') + (pid ? list.map(b => '<option value="' + E(b.id) + '">' + E(b.name) + '</option>').join('') : '');
    $('#poLoadBom').disabled = !pid || !list.length;
    if (pid && list.length === 1 && !poMats.get().length) { $('#poBom').value = list[0].id; }
  }
  $('#poLoadBom').onclick = () => {
    const b = db().boms.find(x => x.id === $('#poBom').value); if (!b) { App.toast('Choose a saved material list first.', 'warning'); return; }
    poMats.set(b.components.map(c => ({ productId: c.productId, perUnit: c.qty }))); poDirty = true; App.toast('Materials loaded from "' + b.name + '". You can still change them.', 'info');
  };
  function totals() {
    const qty = Svc.num(poForm.qty.value), items = poMats.get(), mat = Svc.sum(items, m => m.perUnit * qty * cost(m.productId)), lab = Svc.num(poForm.labour.value), oh = Svc.num(poForm.overhead.value), tot = mat + lab + oh;
    $('#poTotals').innerHTML = '<div class="row-t"><span>Materials (estimated)</span><span>' + App.money(mat) + '</span></div><div class="row-t"><span>Labour</span><span>' + App.money(lab) + '</span></div><div class="row-t"><span>Other costs</span><span>' + App.money(oh) + '</span></div><div class="row-t grand"><span>Estimated total cost</span><span>' + App.money(tot) + '</span></div><div class="row-t"><span>Cost per unit</span><span>' + (qty > 0 ? App.money(tot / qty) : '—') + '</span></div>';
  }
  function openOrder(po, bom) {
    const pid = po ? po.productId : (bom ? bom.productId : '');
    App.fillForm(poForm, po ? po : { startDate: Svc.todayStr() }); if (!po) poForm.startDate.value = Svc.todayStr();
    $('#poTitle').textContent = po ? 'Edit Production Order ' + po.id : 'New Production Order';
    poProduct.set(pid); fillBomSelect(pid);
    poMats.set(po ? po.materials.map(m => ({ productId: m.productId, perUnit: m.perUnit })) : (bom ? bom.components.map(c => ({ productId: c.productId, perUnit: c.qty })) : []));
    if (bom) $('#poBom').value = bom.id; poForm.bomId = bom ? bom.id : (po ? po.bomId : ''); poDirty = false; totals(); App.openModal('poModal');
    $('#poModal').addEventListener('shown.bs.modal', () => (pid ? poForm.qty : $('#poProduct')).focus(), { once: true });
  }
  $('#poNew').onclick = () => openOrder(null);
  poForm.onsubmit = e => {
    e.preventDefault(); if (!App.validate(poForm)) return; if (!poProduct.get()) { App.setInvalid($('#poProduct'), 'Please pick a product from the list.'); $('#poProduct').focus(); return; }
    if (!poMats.check()) return;
    const btn = poForm.querySelector('[type=submit]'); App.busy(btn, true);
    try {
      const d = App.formData(poForm), po = Svc.saveProduction({ id: d.id, productId: poProduct.get(), qty: d.qty, startDate: d.startDate, dueDate: d.dueDate, bomId: $('#poBom').value, materials: poMats.get(), labour: d.labour, overhead: d.overhead, notes: d.notes }, by());
      poDirty = false; App.closeModal('poModal'); App.toast('Production order ' + po.id + ' saved.', 'success', 'Order saved'); refresh();
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  };
  $('#poModal').addEventListener('hide.bs.modal', e => { if (poDirty && !$('#poModal').dataset.force) { e.preventDefault(); App.confirm({ title: 'Close without saving?', message: 'You have typed information that has not been saved. It will be lost if you close now.', confirmText: 'Close and discard', cancelText: 'Keep editing', tone: 'warning' }).then(ok => { if (ok) { poDirty = false; App.closeModal('poModal'); } }); } });

  /* ================= BOM modal ================= */
  const bomForm = $('#bomForm'); let bomProduct;
  const bomMats = matTable($('#bomMats'), {});
  bomProduct = App.combo($('#bomProduct'), { items: makeItems });
  $('#bomAddMat').onclick = () => bomMats.add();
  function openBom(b) {
    App.fillForm(bomForm, b || {}); $('#bomTitle').textContent = b ? 'Edit Material List' : 'New Material List (BOM)';
    bomProduct.set(b ? b.productId : ''); bomMats.set(b ? b.components.map(c => ({ productId: c.productId, perUnit: c.qty })) : []); App.openModal('bomModal');
  }
  $('#bomNew').onclick = () => openBom(null);
  bomForm.onsubmit = e => {
    e.preventDefault(); if (!bomProduct.get()) { App.setInvalid($('#bomProduct'), 'Please pick a finished product from the list.'); $('#bomProduct').focus(); return; }
    if (!bomMats.check()) return;
    try { const d = App.formData(bomForm), b = Svc.saveBom({ id: d.id, productId: bomProduct.get(), name: d.name, components: bomMats.get().map(m => ({ productId: m.productId, qty: m.perUnit })), notes: d.notes }); App.closeModal('bomModal'); App.toast('Material list "' + b.name + '" saved.'); refresh(); }
    catch (err) { App.toast(err.message, 'error'); }
  };

  /* ================= complete modal ================= */
  const cpForm = $('#cpForm'); let cpPo = null;
  function openComplete(po) {
    cpPo = po; $('#cpTitle').textContent = 'Complete ' + po.id; $('#cpProduct').textContent = prod(po.productId).name; $('#cpSub').textContent = 'Planned: ' + App.num(po.qty) + ' ' + prod(po.productId).unit;
    $('#cpOut').value = po.qty; $('#cpLabour').value = po.labour || ''; $('#cpOver').value = po.overhead || '';
    $('#cpRows').innerHTML = po.materials.map((m, i) => '<tr class="item-row" data-i="' + i + '"><td data-label="Material">' + E(prod(m.productId).name) + '<div class="cell-sub">' + E(prod(m.productId).sku) + '</div></td><td class="text-end" data-label="Planned">' + App.num(m.estQty) + ' ' + E(prod(m.productId).unit) + '</td>' +
      '<td data-label="Actually used"><input type="number" min="0" step="any" class="form-control text-end cp-used" value="' + m.estQty + '" aria-label="Quantity used of ' + E(prod(m.productId).name) + '"></td><td data-label="Wasted"><input type="number" min="0" step="any" class="form-control text-end cp-waste" value="0" aria-label="Quantity wasted of ' + E(prod(m.productId).name) + '"></td>' +
      '<td class="text-end" data-label="In stock">' + App.num(Svc.stockOf(m.productId)) + '</td><td class="text-end cp-cost" data-label="Cost"></td></tr>').join('');
    cpCalc(); App.openModal('cpModal');
  }
  function cpData() { return { actualOutput: Svc.num($('#cpOut').value), labour: Svc.num($('#cpLabour').value), overhead: Svc.num($('#cpOver').value), materials: cpPo.materials.map((m, i) => { const tr = $('#cpRows').children[i]; return { productId: m.productId, usedQty: Svc.num($('.cp-used', tr).value), wasteQty: Svc.num($('.cp-waste', tr).value) }; }) }; }
  function cpCalc() {
    const d = cpData(); let mat = 0; const short = [];
    d.materials.forEach((m, i) => { const tr = $('#cpRows').children[i], c = (m.usedQty + m.wasteQty) * cost(m.productId); mat += c; $('.cp-cost', tr).textContent = App.money(c); const have = Svc.stockOf(m.productId), bad = have < m.usedQty + m.wasteQty - 1e-9; tr.classList.toggle('table-danger', bad); if (bad) short.push(prod(m.productId).name + ' (need ' + App.num(m.usedQty + m.wasteQty) + ', have ' + App.num(have) + ')'); });
    const tot = mat + d.labour + d.overhead, wasteQ = Svc.sum(d.materials, m => m.wasteQty);
    $('#cpTotals').innerHTML = '<div class="row-t"><span>Materials used + wasted</span><span>' + App.money(mat) + '</span></div><div class="row-t"><span>Labour + other costs</span><span>' + App.money(d.labour + d.overhead) + '</span></div><div class="row-t grand"><span>Total production cost</span><span>' + App.money(tot) + '</span></div><div class="row-t"><span>Cost per finished unit</span><span>' + (d.actualOutput > 0 ? App.money(tot / d.actualOutput) : '—') + '</span></div>' + (wasteQ ? '<div class="row-t"><span>Total wastage recorded</span><span>' + App.num(wasteQ) + '</span></div>' : '');
    $('#cpWarn').innerHTML = short.length ? '<div class="help-strip danger"><i class="bi bi-exclamation-octagon"></i><div><strong>Not enough stock:</strong> ' + short.map(E).join('; ') + '. Buy the missing material or reduce the quantity used.</div></div>' : '';
    $('#cpSubmit').disabled = short.length > 0;
  }
  cpForm.addEventListener('input', cpCalc);
  cpForm.onsubmit = async e => {
    e.preventDefault(); if (!App.validate(cpForm)) return; const d = cpData();
    if (!await App.confirm({ title: 'Complete this production order?', html: 'This will add <strong>' + App.num(d.actualOutput) + ' ' + E(prod(cpPo.productId).unit) + '</strong> of <strong>' + E(prod(cpPo.productId).name) + '</strong> to stock and use up the materials listed. It cannot be undone.', confirmText: 'Yes, complete order', tone: 'success' })) return;
    const btn = $('#cpSubmit'); App.busy(btn, true, 'Completing…');
    try { const po = Svc.completeProduction(cpPo.id, d, by()); App.closeModal('cpModal'); App.toast(App.num(po.actualOutput) + ' units added to stock. Cost per unit: ' + App.money(po.unitCost) + '.', 'success', 'Production completed'); refresh(); }
    catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  };

  /* ================= view order ================= */
  function view(id) {
    const po = db().production.find(x => x.id === id); if (!po) return; const p = prod(po.productId), done = po.status === 'Completed';
    $('#vTitle').innerHTML = E(po.id) + ' &nbsp;' + App.badge(po.status);
    $('#vBody').innerHTML = '<div class="row g-3 mb-3"><div class="col-md-7"><div class="h5 mb-1">' + E(p.name) + '</div><div class="text-muted">' + E(p.sku) + '</div></div><div class="col-md-5"><dl class="kv"><dt>Quantity planned</dt><dd>' + App.num(po.qty) + ' ' + E(p.unit) + '</dd>' + (done ? '<dt>Quantity made</dt><dd><strong>' + App.num(po.actualOutput) + ' ' + E(p.unit) + '</strong></dd>' : '') + '<dt>Start date</dt><dd>' + App.date(po.startDate) + '</dd><dt>Due date</dt><dd>' + App.date(po.dueDate) + '</dd><dt>Created by</dt><dd>' + E(po.createdBy) + '</dd>' + (done ? '<dt>Completed</dt><dd>' + App.dateTime(po.completedAt) + ' by ' + E(po.completedBy) + '</dd>' : '') + '</dl></div></div>' +
      '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Material or part</th><th class="text-end">Per unit</th><th class="text-end">Planned</th>' + (done ? '<th class="text-end">Used</th><th class="text-end">Wasted</th>' : '<th class="text-end">In stock</th>') + '</tr></thead><tbody>' +
      po.materials.map(m => '<tr><td>' + E(prod(m.productId).name) + '</td><td class="text-end">' + App.num(m.perUnit) + '</td><td class="text-end">' + App.num(m.estQty) + ' ' + E(prod(m.productId).unit) + '</td>' + (done ? '<td class="text-end">' + App.num(m.usedQty) + '</td><td class="text-end">' + (m.wasteQty ? '<span class="text-danger">' + App.num(m.wasteQty) + '</span>' : '0') + '</td>' : '<td class="text-end">' + App.num(Svc.stockOf(m.productId)) + '</td>') + '</tr>').join('') + '</tbody></table></div>' +
      (done ? '<div class="totals-box ms-auto" style="max-width:360px"><div class="row-t"><span>Material cost</span><span>' + App.money(po.materialCost) + '</span></div><div class="row-t"><span>Labour</span><span>' + App.money(po.labour) + '</span></div><div class="row-t"><span>Other costs</span><span>' + App.money(po.overhead) + '</span></div><div class="row-t grand"><span>Total cost</span><span>' + App.money(po.totalCost) + '</span></div><div class="row-t"><span>Cost per unit</span><span>' + App.money(po.unitCost) + '</span></div></div>' : '') + (po.notes ? '<p class="small text-muted mt-3">Notes: ' + E(po.notes) + '</p>' : '');
    const open = ['Planned', 'In Progress'].includes(po.status) && canEdit();
    $('#vFoot').innerHTML = '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>' + (open ? '<button type="button" class="btn btn-outline-secondary" data-go="edit">Edit</button><button type="button" class="btn btn-success" data-go="complete"><i class="bi bi-check2-circle me-1"></i>Complete order</button>' : '');
    $('#vFoot').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { App.closeModal('vModal'); setTimeout(() => act(b.dataset.go, id), 250); });
    App.openModal('vModal');
  }

  function refresh() { cards(); overview(); [oTable, bTable, cTable, gTable, hTable].forEach(t => t.refresh()); }
  cards(); overview(); ready();
  const q = App.param('new'); if (q && Perm.can('manufacturing', 'create')) openOrder(null);
  App.tabsFromHash();
});
