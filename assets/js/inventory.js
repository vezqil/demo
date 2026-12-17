/* Inventory: stock overview, stock in / out lists, adjustments and movement history. */
App.ready(function () {
  const E = App.esc, $ = App.$, S = Svc.db().settings, by = () => Svc.currentUser().name;
  const canAdjApprove = Perm.can('inventory', 'approve');

  /* ---------- summary cards ---------- */
  function cards() {
    const P = Svc.db().products.filter(p => p.status === 'Active'), low = P.filter(p => Svc.stockStatus(p) === 'Low Stock').length, out = P.filter(p => Svc.stockStatus(p) === 'Out of Stock').length;
    const dam = Svc.sum(P, p => Svc.damagedOf(p.id)), res = Svc.sum(P, p => Svc.reservedOf(p.id));
    const c = (i, tone, l, v, n, href) => '<div class="col-6 col-md-4 col-xl-2"><' + (href ? 'a href="' + href + '"' : 'div') + ' class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div>' + (n ? '<div class="stat-note">' + n + '</div>' : '') + '</div></' + (href ? 'a' : 'div') + '></div>';
    $('#invCards').innerHTML = c('bi-box-seam', '', 'Products tracked', P.length, '') + c('bi-check-circle', 'green', 'Healthy stock', P.length - low - out, 'In stock') + c('bi-exclamation-triangle', 'amber', 'Low stock', low, 'Needs re-ordering', '#t-overview') + c('bi-x-octagon', 'red', 'Out of stock', out, 'Nothing left') + c('bi-hourglass-split', 'grey', 'Reserved', App.num(res), 'In pending sales') + c('bi-heartbreak', 'red', 'Damaged', App.num(dam), 'Written off');
    const pend = Svc.db().adjustments.filter(a => a.status === 'Pending Approval').length, b = $('#adjCount'); b.hidden = !pend; b.textContent = pend;
  }

  /* ---------- overview ---------- */
  App.fillSelect($('#oCat'), S.categories.map(c => c.name), { placeholder: 'All categories' });
  const overview = () => Svc.db().products.filter(p => p.status === 'Active').map(p => ({ id: p.id, p, opening: p.openingStock, inn: Svc.stockInOf(p.id), out: Svc.stockOutOf(p.id), cur: Svc.stockOf(p.id), res: Svc.reservedOf(p.id), avail: Svc.availableOf(p.id), dam: Svc.damagedOf(p.id), state: Svc.stockStatus(p) }));
  const oTable = new App.DataTable({
    el: '#oTable', data: overview, search: '#oSearch', defaultSort: { key: 'state', dir: 'desc' }, searchText: r => r.p.name + ' ' + r.p.sku + ' ' + r.p.category,
    filters: [{ el: '#oCat', test: (r, v) => r.p.category === v }, { el: '#oState', test: (r, v) => v === 'attention' ? r.state !== 'In Stock' : r.state === v }],
    onRowClick: r => stockCard(r.id), rowClass: r => r.state === 'Out of Stock' ? 'table-danger' : r.state === 'Low Stock' ? 'table-warning' : '', emptyIcon: 'bi-boxes', emptyTitle: 'No products',
    columns: [
      { key: 'name', label: 'Product', value: r => r.p.name, render: r => '<div class="cell-main">' + E(r.p.name) + '</div><div class="cell-sub">' + E(r.p.sku) + ' · ' + E(r.p.category) + '</div>' },
      { key: 'opening', label: 'Opening', align: 'end', render: r => App.num(r.opening) }, { key: 'inn', label: 'Stock In', align: 'end', render: r => '<span class="text-success">+' + App.num(r.inn) + '</span>' }, { key: 'out', label: 'Stock Out', align: 'end', render: r => '<span class="text-danger">−' + App.num(r.out) + '</span>' },
      { key: 'cur', label: 'Current Stock', align: 'end', render: r => '<strong>' + App.num(r.cur) + '</strong> <span class="text-muted">' + E(r.p.unit) + '</span>' },
      { key: 'res', label: 'Reserved', align: 'end', render: r => r.res ? App.num(r.res) : '—' }, { key: 'avail', label: 'Available', align: 'end', render: r => '<strong>' + App.num(r.avail) + '</strong>' },
      { key: 'dam', label: 'Damaged', align: 'end', render: r => r.dam ? App.num(r.dam) : '—' }, { key: 'min', label: 'Min.', value: r => r.p.minStock, align: 'end', render: r => App.num(r.p.minStock) },
      { key: 'state', label: 'Status', render: r => App.badge(r.state) }
    ]
  });
  $('#oExport').onclick = () => oTable.exportCSV('stock-overview');
  if (App.param('filter') === 'low') $('#oState').value = 'attention', oTable.refresh();

  /* ---------- movement lists ---------- */
  const allMv = () => Svc.db().movements.map(m => ({ id: m.id, m, product: Svc.productName(m.productId), type: m.type, dir: m.dir, qty: m.qty, date: m.date, at: m.at || m.date, ref: m.ref || '', by: m.by || '', status: m.status || 'Posted' }));
  const refLink = r => { if (!r) return '<span class="text-muted">—</span>'; if (Svc.getInvoice(r)) return '<a href="invoice-details.html?id=' + encodeURIComponent(r) + '">' + E(r) + '</a>'; if (/^PRD/.test(r)) return '<a href="manufacturing.html">' + E(r) + '</a>'; return E(r); };
  function movementTable(host, dir) {
    const types = Array.from(new Set(allMv().filter(r => !dir || r.dir === dir).map(r => r.type))).sort();
    host.innerHTML = '<div class="table-toolbar"><div class="search-box"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Search product, ID or invoice…" aria-label="Search"></div><select class="form-select" aria-label="Type"><option value="">All types</option>' + types.map(t => '<option>' + E(t) + '</option>').join('') + '</select><label class="small text-muted mb-0">From</label><input type="date" class="form-control" aria-label="From date" style="min-width:140px"><label class="small text-muted mb-0">To</label><input type="date" class="form-control" aria-label="To date" style="min-width:140px"><button class="btn btn-outline-secondary ms-auto" data-x><i class="bi bi-file-earmark-spreadsheet me-1"></i>Export to Excel</button></div><div></div>';
    const inputs = host.querySelectorAll('.table-toolbar input[type=date]'), sel = host.querySelector('select');
    const cols = [{ key: 'id', label: 'Transaction ID', render: r => '<a href="#" data-act="open" data-id="' + E(r.id) + '" class="link-strong">' + E(r.id) + '</a>' }, { key: 'product', label: 'Product', render: r => '<span class="cell-main">' + E(r.product) + '</span>' }, { key: 'type', label: 'Transaction Type', render: r => E(r.type) }];
    if (!dir) cols.push({ key: 'dir', label: 'Direction', render: r => r.dir === 'in' ? '<span class="text-success"><i class="bi bi-arrow-down-left"></i> In</span>' : '<span class="text-danger"><i class="bi bi-arrow-up-right"></i> Out</span>' });
    cols.push({ key: 'qty', label: 'Quantity', align: 'end', render: r => '<strong class="' + (r.dir === 'in' ? 'text-success' : 'text-danger') + '">' + (r.dir === 'in' ? '+' : '−') + App.num(r.qty) + '</strong> ' + E((Svc.getProduct(r.m.productId) || {}).unit || '') }, { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true }, { key: 'ref', label: 'Reference Invoice', render: r => refLink(r.ref) }, { key: 'by', label: 'Created By' }, { key: 'status', label: 'Status', render: r => App.badge(r.status) });
    const T = new App.DataTable({ el: host.lastElementChild, data: () => allMv().filter(r => !dir || r.dir === dir), search: host.querySelector('input[type=search]'), defaultSort: { key: 'at', dir: 'desc' }, searchText: r => r.id + ' ' + r.product + ' ' + r.type + ' ' + r.ref + ' ' + r.by, emptyIcon: 'bi-arrow-left-right', emptyTitle: 'No stock movements', onRowClick: r => movementDetail(r.id),
      filters: [{ el: sel, test: (r, v) => r.type === v }, { el: inputs[0], test: (r, v) => r.date >= v }, { el: inputs[1], test: (r, v) => r.date <= v }], columns: cols, onAction: (a, r) => movementDetail(r.id) });
    host.querySelector('[data-x]').onclick = () => T.exportCSV(dir ? 'stock-' + dir : 'stock-movements'); return T;
  }
  const tIn = movementTable($('#inBox'), 'in'), tOut = movementTable($('#outBox'), 'out'), tHis = movementTable($('#hisBox'), null);

  function movementDetail(id) {
    const m = Svc.db().movements.find(x => x.id === id); if (!m) return; const p = Svc.getProduct(m.productId) || {};
    const inv = Svc.getInvoice(m.ref);
    $('#mvTitle').textContent = 'Stock movement ' + m.id;
    $('#mvBody').innerHTML = '<div class="d-flex align-items-center gap-3 mb-3"><div style="font-size:2rem" class="' + (m.dir === 'in' ? 'text-success' : 'text-danger') + '"><i class="bi ' + (m.dir === 'in' ? 'bi-box-arrow-in-down' : 'bi-box-arrow-up') + '"></i></div><div><div class="h5 mb-0">' + (m.dir === 'in' ? '+' : '−') + App.num(m.qty) + ' ' + E(p.unit || '') + ' — ' + E(p.name || m.productId) + '</div><div class="text-muted">' + (m.dir === 'in' ? 'Stock In' : 'Stock Out') + ' · ' + E(m.type) + '</div></div></div>' +
      '<dl class="kv"><dt>Transaction ID</dt><dd>' + E(m.id) + '</dd><dt>Date &amp; time</dt><dd>' + App.dateTime(m.at || m.date) + '</dd><dt>Product code</dt><dd>' + E(p.sku || '') + '</dd><dt>Reference</dt><dd>' + (m.ref ? (inv ? '<a href="invoice-details.html?id=' + encodeURIComponent(m.ref) + '">' + E(m.ref) + '</a> (' + E(inv.status) + ')' : E(m.ref)) : '—') + '</dd><dt>Created by</dt><dd>' + E(m.by || '—') + '</dd><dt>Status</dt><dd>' + App.badge(m.status || 'Posted') + '</dd><dt>Note</dt><dd>' + E(m.note || '—') + '</dd><dt>Stock now</dt><dd>' + App.num(Svc.stockOf(m.productId)) + ' ' + E(p.unit || '') + '</dd></dl>';
    App.openModal('mvModal');
  }
  function stockCard(pid) {
    const p = Svc.getProduct(pid), mv = Svc.db().movements.filter(m => m.productId === pid).sort((a, b) => (a.at || '').localeCompare(b.at || '')); let bal = Svc.num(p.openingStock);
    const rows = mv.map(m => { bal = Svc.round2(bal + (m.dir === 'in' ? m.qty : -m.qty)); return { m, bal }; }).reverse();
    $('#cardTitle').textContent = 'Stock card — ' + p.name;
    $('#cardBody').innerHTML = '<div class="row g-2 mb-3">' + [['Opening', p.openingStock], ['Stock in', Svc.stockInOf(pid)], ['Stock out', Svc.stockOutOf(pid)], ['Current', Svc.stockOf(pid)], ['Reserved', Svc.reservedOf(pid)], ['Available', Svc.availableOf(pid)]].map(x => '<div class="col-4 col-md-2"><div class="mini-stat"><div class="l">' + x[0] + '</div><div class="v">' + App.num(x[1]) + '</div></div></div>').join('') + '</div>' +
      '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Date</th><th>ID</th><th>Type</th><th class="text-end">Qty</th><th class="text-end">Balance</th><th>Reference</th></tr></thead><tbody>' + (rows.length ? rows.slice(0, 60).map(r => '<tr><td>' + App.date(r.m.date) + '</td><td>' + E(r.m.id) + '</td><td>' + E(r.m.type) + '</td><td class="text-end fw-semibold ' + (r.m.dir === 'in' ? 'text-success' : 'text-danger') + '">' + (r.m.dir === 'in' ? '+' : '−') + App.num(r.m.qty) + '</td><td class="text-end">' + App.num(r.bal) + '</td><td>' + refLink(r.m.ref) + '</td></tr>').join('') : '<tr><td colspan="6" class="text-center text-muted">No movements yet.</td></tr>') + '</tbody></table></div>';
    App.openModal('cardModal');
  }

  /* ---------- adjustments ---------- */
  const adjRows = () => Svc.db().adjustments.map(a => ({ id: a.id, a, product: Svc.productName(a.productId) }));
  let adjT;
  function adjustments() {
    const host = $('#adjBox'); host.innerHTML = '<div class="table-toolbar"><div class="search-box"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Search…" aria-label="Search adjustments"></div><select class="form-select" aria-label="Status"><option value="">All statuses</option><option>Pending Approval</option><option>Approved</option><option>Rejected</option></select></div><div></div>';
    adjT = new App.DataTable({ el: host.lastElementChild, data: adjRows, search: host.querySelector('input'), filters: [{ el: host.querySelector('select'), test: (r, v) => r.a.status === v }], defaultSort: { key: 'date', dir: 'desc' }, emptyIcon: 'bi-sliders', emptyTitle: 'No adjustments yet', emptyText: 'Use “Add / Remove Stock” to correct stock.',
      columns: [{ key: 'id', label: 'Adjustment ID' }, { key: 'product', label: 'Product', render: r => '<span class="cell-main">' + E(r.product) + '</span>' }, { key: 'dir', label: 'Change', value: r => r.a.dir, align: 'end', render: r => '<strong class="' + (r.a.dir === 'in' ? 'text-success' : 'text-danger') + '">' + (r.a.dir === 'in' ? '+' : '−') + App.num(r.a.qty) + '</strong>' }, { key: 'reason', label: 'Reason', value: r => r.a.reason, render: r => E(r.a.reason) + (r.a.note ? '<div class="cell-sub">' + E(r.a.note) + '</div>' : '') }, { key: 'date', label: 'Date', value: r => r.a.date, render: r => App.date(r.a.date) }, { key: 'by', label: 'Created By', value: r => r.a.createdBy, render: r => E(r.a.createdBy) }, { key: 'status', label: 'Status', value: r => r.a.status, render: r => App.badge(r.a.status) },
        { label: 'Actions', noSort: true, align: 'end', nowrap: true, render: r => r.a.status === 'Pending Approval' && canAdjApprove ? '<button class="btn btn-sm btn-success" data-act="ok" data-id="' + E(r.id) + '">Approve</button> <button class="btn btn-sm btn-outline-danger" data-act="no" data-id="' + E(r.id) + '">Reject</button>' : '' }],
      onAction: (act, r) => { try { if (act === 'ok') Svc.approveAdjustment(r.id, by()); else Svc.rejectAdjustment(r.id, by()); App.toast('Adjustment ' + (act === 'ok' ? 'approved. Stock was updated.' : 'rejected. Stock was not changed.'), act === 'ok' ? 'success' : 'info'); refresh(); } catch (e) { App.toast(e.message, 'error'); refresh(); } } });
  }
  function refresh() { cards(); oTable.refresh(); tIn.refresh(); tOut.refresh(); tHis.refresh(); adjT.refresh(); }

  const form = $('#adjForm'), pInput = $('#adjProduct');
  const pc = App.combo(pInput, { items: () => Svc.db().products.filter(p => p.status === 'Active').map(p => ({ id: p.id, label: p.name, sub: p.sku + ' · ' + p.category, right: App.num(Svc.stockOf(p.id)) + ' ' + E(p.unit) })), onSelect: () => preview(), onClear: () => preview() });
  function preview() {
    const id = pc.get(), p = id ? Svc.getProduct(id) : null, q = Svc.num(form.elements.qty.value), dir = form.elements.dir.value;
    $('#adjNow').innerHTML = p ? 'In stock now: <strong>' + App.num(Svc.stockOf(id)) + ' ' + E(p.unit) + '</strong>' : '&nbsp;';
    $('#adjAfter').innerHTML = p && q > 0 ? 'Stock after: <strong class="' + (dir === 'out' && Svc.stockOf(id) - q < 0 ? 'text-danger' : '') + '">' + App.num(Svc.stockOf(id) + (dir === 'in' ? q : -q)) + '</strong>' : '&nbsp;';
  }
  form.addEventListener('input', preview); form.addEventListener('change', preview);
  function openAdj() {
    form.reset(); pc.clear(); preview(); App.$$('.is-invalid', form).forEach(App.clearInvalid);
    $('#adjApprovalNote').innerHTML = canAdjApprove ? '' : '<div class="help-strip warn mb-0"><i class="bi bi-hourglass-split"></i><div>Your change will be sent to the Admin for approval. Stock changes only after approval.</div></div>';
    App.openModal('adjModal');
  }
  $('#adjNew').onclick = openAdj;
  form.addEventListener('submit', async e => {
    e.preventDefault(); let ok = App.validate(form); if (!pc.get()) { App.setInvalid(pInput, 'Please choose a product from the list.'); ok = false; } if (!ok) return;
    const d = App.formData(form), p = Svc.getProduct(pc.get());
    if (d.dir === 'out' && !(await App.confirm({ title: 'Remove ' + App.num(d.qty) + ' ' + p.unit + ' of ' + p.name + '?', message: 'This lowers your stock. Please make sure the quantity is correct.', confirmText: 'Yes, remove', tone: 'danger' }))) return;
    const btn = form.querySelector('[type=submit]'); App.busy(btn, true);
    try { Svc.createAdjustment({ productId: pc.get(), dir: d.dir, qty: d.qty, reason: d.reason, note: d.note }, by(), canAdjApprove); App.closeModal('adjModal'); App.toast(canAdjApprove ? 'Stock updated.' : 'Sent to the Admin for approval.', 'success', 'Adjustment saved'); refresh(); }
    catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  });

  adjustments(); cards(); App.tabsFromHash();
  if (App.param('action') === 'adjust' && Perm.can('inventory', 'create')) openAdj();
});
