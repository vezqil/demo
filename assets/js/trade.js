/* =====================================================================
   Purchases & Sales module page (shared). <body data-kind="purchase|sales">
   Tabs: Overview · Orders · Invoices · Returns.
   Orders and returns never touch stock until an invoice / return is approved.
   ===================================================================== */
App.ready(function () {
  'use strict';
  const E = App.esc, $ = App.$;
  const kind = document.body.dataset.kind, sales = kind === 'sales';
  const mod = sales ? 'sales' : 'purchases', ptype = sales ? 'customer' : 'supplier';
  const partyWord = sales ? 'Customer' : 'Supplier', orderWord = sales ? 'Sales Order' : 'Purchase Order';
  const by = () => Svc.currentUser().name;
  const partyList = () => (sales ? Svc.db().customers : Svc.db().suppliers).filter(p => p.status !== 'Inactive');
  const pName = id => Svc.partyName(ptype, id);
  const SALE_TYPES = ['Wholesale', 'Retail', 'Hospital', 'Dealer', 'Individual'];
  const OPEN = ['Draft', 'Sent', 'Confirmed'];
  const canApprove = () => Perm.can('invoices', 'approve');
  const ymd = d => Svc.dstr(d);
  const monthStart = () => { const d = new Date(); return ymd(new Date(d.getFullYear(), d.getMonth(), 1)); };

  App.tabsFromHash();
  $('[data-goto]').addEventListener('click', e => { e.preventDefault(); bootstrap.Tab.getOrCreateInstance($('[data-bs-target="#t-orders"]')).show(); setTimeout(() => openOrder(null), 150); });

  /* ---------------- Overview ---------------- */
  function overview() {
    const t = Svc.todayStr(), inv = Svc.invoices({ type: kind });
    const monthTotal = Svc.sumGrand(Svc.approved(kind, monthStart())), todayTotal = Svc.sumGrand(Svc.approved(kind, t, t));
    const drafts = inv.filter(i => Svc.EDITABLE.includes(i.status)).length;
    const outstanding = sales ? Svc.totalReceivables() : Svc.totalPayables();
    const card = (icon, tone, l, v, n, href) => '<div class="col-6 col-xl"><' + (href ? 'a href="' + href + '"' : 'div') + ' class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + icon + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n + '</div></div></' + (href ? 'a' : 'div') + '></div>';
    let h = '<div class="row g-3 mb-3">' +
      card('bi-calendar-month', '', 'This month', App.money(monthTotal), 'Submitted ' + (sales ? 'sales' : 'purchases')) +
      card('bi-calendar-day', 'green', 'Today', App.money(todayTotal), 'Submitted today') +
      (Perm.can('accounts', 'view') ? card('bi-cash-stack', 'amber', sales ? 'Customers owe you' : 'You owe suppliers', App.money(outstanding), sales ? 'Total receivable' : 'Total payable') : '') +
      card('bi-pencil-square', 'grey', 'Drafts & to fix', drafts, 'Not submitted yet') + '</div>';
    h += '<div class="card-box mb-3"><div class="card-head"><h2>How to create a ' + (sales ? 'sales' : 'purchase') + ' invoice — 4 easy steps</h2><a class="btn btn-primary btn-sm" href="invoice-create.html?type=' + kind + '" data-perm="' + mod + ':create"><i class="bi bi-plus-circle me-1"></i>Start now</a></div><div class="card-body-pad"><div class="steps">' +
      [['Press “New ' + (sales ? 'Sales' : 'Purchase') + ' Invoice”', ''], ['Choose the ' + partyWord.toLowerCase(), ''], ['Add products — type a name or code', ''], ['Check totals, then “Submit Invoice”', '']].map((s, i) => '<div class="step"><span class="n">' + (i + 1) + '</span><span>' + s[0] + '</span></div>').join('') +
      '</div><div class="small text-muted mt-2"><i class="bi bi-shield-check me-1"></i>Stock and accounts update as soon as you submit the invoice.</div></div></div>';
    // recent invoices
    const recent = InvoiceList.rows(kind).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number)).slice(0, 7);
    const from90 = Svc.addDays(t, -90), a90 = Svc.approved(kind, from90);
    let side = '';
    if (sales) {
      const m = {}; SALE_TYPES.forEach(s => { m[s] = 0; }); a90.forEach(i => { const k = SALE_TYPES.includes(i.saleType) ? i.saleType : 'Retail'; m[k] += Svc.calcInvoice(i).grand; });
      const tot = Svc.sum(Object.values(m), x => x) || 1;
      side += '<div class="card-box mb-3"><div class="card-head"><h2>Sales by type</h2><span class="small text-muted">Last 90 days</span></div><div class="card-body-pad">' + SALE_TYPES.map(s => '<div class="mb-2"><div class="d-flex justify-content-between small"><span>' + s + '</span><strong class="text-money">' + App.money(m[s]) + '</strong></div><div class="progress progress-thin" role="progressbar" aria-label="' + s + ' share" aria-valuenow="' + Math.round(m[s] / tot * 100) + '" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="width:' + (m[s] / tot * 100) + '%"></div></div><div class="small text-muted">' + Math.round(m[s] / tot * 100) + '% of sales</div></div>').join('') + '</div></div>';
    }
    const top = {}; a90.forEach(i => { top[i.partyId] = (top[i.partyId] || 0) + Svc.calcInvoice(i).grand; });
    const tl = Object.keys(top).map(id => ({ id, v: top[id] })).sort((a, b) => b.v - a.v).slice(0, 5);
    side += '<div class="card-box"><div class="card-head"><h2>Top ' + (sales ? 'customers' : 'suppliers') + '</h2><span class="small text-muted">Last 90 days</span></div><div class="card-body-pad">' +
      (tl.length ? '<ol class="list-clean mb-0">' + tl.map((x, i) => '<li class="d-flex justify-content-between gap-2 py-1"><span>' + (i + 1) + '. <a class="link-strong" href="' + (sales ? 'customer-details' : 'supplier-details') + '.html?id=' + x.id + '">' + E(pName(x.id)) + '</a></span><strong class="text-money">' + App.money(x.v) + '</strong></li>').join('') + '</ol>' : '<div class="text-muted">No submitted invoices yet.</div>') + '</div></div>';
    h += '<div class="row g-3"><div class="col-xl-8"><div class="card-box"><div class="card-head"><h2>Recent invoices</h2><a href="#t-invoices" class="small fw-semibold" data-tab="t-invoices">See all invoices →</a></div><div class="table-responsive"><table class="table erp-table align-middle mb-0"><thead><tr><th>Invoice No.</th><th>Date</th><th>' + partyWord + '</th><th class="text-end">Total</th><th>Status</th></tr></thead><tbody>' +
      (recent.length ? recent.map(r => '<tr class="clickable" tabindex="0" onclick="location.href=\'' + InvoiceList.link(r.id) + '\'"><td><a class="link-strong" href="' + InvoiceList.link(r.id) + '">' + E(r.number) + '</a></td><td class="text-nowrap">' + App.date(r.date) + '</td><td>' + E(r.party) + '</td><td class="text-end text-money">' + App.money(r.total) + '</td><td>' + App.badge(r.status) + '</td></tr>').join('') : '<tr><td colspan="5"><div class="empty-state"><i class="bi bi-receipt"></i><strong>No invoices yet</strong>Press “New ' + (sales ? 'Sales' : 'Purchase') + ' Invoice” to start.</div></td></tr>') +
      '</tbody></table></div></div></div><div class="col-xl-4">' + side + '</div></div>';
    $('#ovBox').innerHTML = h; App.applyPerms($('#ovBox'));
    const lnk = $('#ovBox [data-tab]'); if (lnk) lnk.onclick = e => { e.preventDefault(); bootstrap.Tab.getOrCreateInstance($('[data-bs-target="#t-invoices"]')).show(); };
  }

  /* ---------------- Invoices tab ---------------- */
  InvoiceList.mount($('#invHost'), { type: kind });

  /* ---------------- Orders ---------------- */
  const orderRows = () => Svc.db().orders.filter(o => o.kind === kind).map(o => ({ id: o.id, date: o.date, party: pName(o.partyId), expected: o.expectedDate || '', count: o.items.length, total: Svc.orderTotal(o), status: o.status, o }));
  const statuses = sales ? ['Draft', 'Confirmed', 'Invoiced', 'Cancelled'] : ['Draft', 'Sent', 'Received', 'Invoiced', 'Cancelled'];
  $('#oStatus').innerHTML += statuses.map(s => '<option>' + s + '</option>').join('');
  const OT = new App.DataTable({
    el: '#oTable', data: orderRows, idKey: 'id', search: '#oSearch', filters: [{ el: '#oStatus', test: (r, v) => r.status === v }], defaultSort: { key: 'date', dir: 'desc' },
    searchText: r => r.id + ' ' + r.party + ' ' + r.status, emptyIcon: 'bi-clipboard-check', emptyTitle: 'No orders yet', emptyText: 'Press “New ' + orderWord + '” to plan one.',
    onRowClick: r => viewOrder(r.o),
    columns: [
      { key: 'id', label: 'Order No.', nowrap: true, render: r => '<a href="#" class="link-strong" data-act="view" data-id="' + E(r.id) + '">' + E(r.id) + '</a>' },
      { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true },
      { key: 'party', label: partyWord, render: r => '<div class="cell-main">' + E(r.party) + '</div>' },
      { key: 'expected', label: sales ? 'Delivery date' : 'Expected on', render: r => r.expected ? App.date(r.expected) : '<span class="text-muted">—</span>', nowrap: true },
      { key: 'count', label: 'Products', align: 'end' },
      { key: 'total', label: 'Order total', align: 'end', render: r => '<span class="text-money">' + App.money(r.total) + '</span>' },
      { key: 'status', label: 'Status', render: r => App.badge(r.status) },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => orderButtons(r.o) }
    ],
    onAction: (a, r) => orderAction(a, r.o)
  });
  function orderButtons(o) {
    const open = OPEN.includes(o.status), canE = Perm.can(mod, 'edit'), canC = Perm.can(mod, 'create');
    let b = App.iconBtn('view', o.id, 'bi-eye', 'View order');
    if (open && canE) b += ' ' + App.iconBtn('edit', o.id, 'bi-pencil', 'Edit order', 'btn-soft');
    if (open && canE && o.status === 'Draft') b += ' ' + App.iconBtn('advance', o.id, sales ? 'bi-check2-circle' : 'bi-send', sales ? 'Mark as confirmed' : 'Mark as sent to supplier', 'btn-soft');
    if (!sales && o.status === 'Sent' && canE) b += ' ' + App.iconBtn('received', o.id, 'bi-box-arrow-in-down', 'Mark as received', 'btn-soft');
    if (o.status !== 'Invoiced' && o.status !== 'Cancelled' && canC) b += ' ' + App.iconBtn('invoice', o.id, 'bi-receipt', 'Create invoice from this order', 'btn-outline-primary');
    if (open && canE) b += ' ' + App.iconBtn('cancel', o.id, 'bi-x-circle', 'Cancel order', 'btn-outline-danger');
    return b;
  }
  function setStatus(o, st, msg) {
    const prev = o.status; o.status = st; Svc.log(orderWord + ' ' + st, sales ? 'Sales' : 'Purchases', o.id, prev, st); Svc.save(); OT.refresh(); App.toast(msg, 'success');
  }
  async function orderAction(a, o) {
    if (a === 'view') return viewOrder(o);
    if (a === 'edit') return openOrder(o);
    if (a === 'advance') return setStatus(o, sales ? 'Confirmed' : 'Sent', o.id + (sales ? ' is confirmed.' : ' is marked as sent to the supplier.'));
    if (a === 'received') { if (await App.confirm({ title: 'Mark ' + o.id + ' as received?', message: 'This only marks the order. To add the goods to your stock, also create the Purchase Invoice.', confirmText: 'Yes, mark received' })) setStatus(o, 'Received', o.id + ' is marked as received. Now create the invoice to add stock.'); return; }
    if (a === 'cancel') { if (await App.confirm({ title: 'Cancel ' + o.id + '?', message: 'The order will be marked Cancelled. Stock and accounts are not affected.', tone: 'danger', confirmText: 'Yes, cancel order', cancelText: 'No, keep it' })) setStatus(o, 'Cancelled', o.id + ' was cancelled.'); return; }
    if (a === 'invoice') location.href = 'invoice-create.html?type=' + kind + '&order=' + encodeURIComponent(o.id);
  }
  function viewOrder(o) {
    const c = Svc.calcInvoice(o);
    $('#viewTitle').textContent = o.id + ' — ' + orderWord;
    $('#viewBody').innerHTML = '<div class="row g-3 mb-3"><div class="col-sm-6"><div class="small text-muted">' + partyWord + '</div><div class="fw-semibold">' + E(pName(o.partyId)) + '</div></div><div class="col-sm-3 col-6"><div class="small text-muted">Order date</div><div>' + App.date(o.date) + '</div></div><div class="col-sm-3 col-6"><div class="small text-muted">Status</div>' + App.badge(o.status) + '</div>' +
      (o.expectedDate ? '<div class="col-sm-6"><div class="small text-muted">Expected date</div><div>' + App.date(o.expectedDate) + '</div></div>' : '') + (o.saleType ? '<div class="col-sm-6"><div class="small text-muted">Type of sale</div><div>' + E(o.saleType) + '</div></div>' : '') +
      (o.invoiceId ? '<div class="col-12"><div class="small text-muted">Invoice</div><a class="link-strong" href="' + InvoiceList.link(o.invoiceId) + '">' + E(o.invoiceId) + '</a></div>' : '') + (o.notes ? '<div class="col-12"><div class="small text-muted">Notes</div><div>' + E(o.notes) + '</div></div>' : '') + '</div>' +
      '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>#</th><th>Product</th><th class="text-end">Qty</th><th class="text-end">Price</th><th class="text-end">Disc. %</th><th class="text-end">Tax %</th><th class="text-end">Total</th></tr></thead><tbody>' +
      o.items.map((x, i) => { const p = Svc.getProduct(x.productId) || {}; return '<tr><td>' + (i + 1) + '</td><td><div class="cell-main">' + E(p.name) + '</div><div class="cell-sub">' + E(p.sku) + '</div></td><td class="text-end">' + App.num(x.qty) + ' ' + E(p.unit) + '</td><td class="text-end">' + App.money(x.price) + '</td><td class="text-end">' + App.num(x.disc) + '</td><td class="text-end">' + App.num(x.tax) + '</td><td class="text-end text-money">' + App.money(c.lines[i].total) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="row justify-content-end"><div class="col-sm-7 col-md-5"><div class="totals-box"><div class="row-t"><span>Subtotal</span><strong>' + App.money(c.subtotal) + '</strong></div><div class="row-t"><span>Discount</span><strong>- ' + App.money(c.discount) + '</strong></div><div class="row-t"><span>Tax</span><strong>' + App.money(c.tax) + '</strong></div><div class="row-t balance"><span>Order total</span><strong>' + App.money(c.grand) + '</strong></div></div></div></div>';
    const canInv = o.status !== 'Invoiced' && o.status !== 'Cancelled' && Perm.can(mod, 'create');
    $('#viewFoot').innerHTML = (canInv ? '<a class="btn btn-primary" href="invoice-create.html?type=' + kind + '&order=' + encodeURIComponent(o.id) + '"><i class="bi bi-receipt me-1"></i>Create Invoice</a>' : '') + '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>';
    App.openModal('viewModal');
  }

  /* order form */
  const of = $('#orderForm'); let editing = null, orderEditor, partyCombo;
  function totalsBox(c) { $('#oSub').textContent = App.money(c.subtotal); $('#oDisc').textContent = '- ' + App.money(c.discount); $('#oTax').textContent = App.money(c.tax); $('#oGrand').textContent = App.money(c.grand); }
  partyCombo = App.combo($('#oParty'), { items: () => partyList().map(p => ({ id: p.id, label: p.name + (p.business ? ' — ' + p.business : ''), sub: [p.type, p.city].filter(Boolean).join(' · '), keywords: p.phone })), emptyText: 'No match. Try another name, or use “Add new ' + partyWord.toLowerCase() + '”.',
    addNew: { label: 'Add new ' + partyWord.toLowerCase(), onClick: addParty } });
  /* The order form is itself a dialog, so step out of it, add the party, then come back with everything still filled in. */
  function addParty() {
    const orderEl = $('#orderModal');
    orderEl.addEventListener('hidden.bs.modal', () => {
      PartyModal.open(ptype, null, rec => { partyCombo.set(rec.id); App.clearInvalid($('#oParty')); });
      document.getElementById('partyModal-' + ptype).addEventListener('hidden.bs.modal', () => { App.openModal(orderEl); setTimeout(() => $('#oDate').focus(), 350); }, { once: true });
    }, { once: true });
    App.closeModal(orderEl);
  }
  orderEditor = ItemsEditor.create($('#oItems'), { kind, onChange: totalsBox, supplierId: () => partyCombo.get() });
  if (sales) { $('#oTypeWrap').hidden = false; $('#oSaleType').innerHTML = '<option value="">Choose…</option>' + SALE_TYPES.map(s => '<option>' + s + '</option>').join(''); }
  function openOrder(o) {
    editing = o; of.reset(); $$('.is-invalid', of).forEach(App.clearInvalid);
    $('#orderTitle').textContent = o ? 'Edit ' + o.id : 'New ' + orderWord;
    $('#oDate').value = o ? o.date : Svc.todayStr(); $('#oExpected').value = o ? o.expectedDate : ''; $('#oNotes').value = o ? o.notes : '';
    if (sales) $('#oSaleType').value = o ? o.saleType : '';
    o ? partyCombo.set(o.partyId) : partyCombo.clear();
    orderEditor.setItems(o ? o.items : []);
    App.openModal('orderModal'); $('#orderModal').addEventListener('shown.bs.modal', () => $('#oParty').focus(), { once: true });
  }
  const $$ = App.$$;
  of.addEventListener('submit', e => {
    e.preventDefault();
    if (!partyCombo.get()) App.setInvalid($('#oParty'), 'Please choose a ' + partyWord.toLowerCase() + ' from the list.');
    if (!App.validate(of) || !orderEditor.validate()) return;
    const btn = $('#oSave'); App.busy(btn, true);
    try {
      const rec = Svc.saveOrder({ id: editing && editing.id, kind, partyId: partyCombo.get(), date: $('#oDate').value, expectedDate: $('#oExpected').value, saleType: sales ? $('#oSaleType').value : '', notes: $('#oNotes').value.trim(), items: orderEditor.getItems() }, by());
      App.closeModal('orderModal'); OT.refresh(); App.toast(rec.id + ' saved. It does not change stock until you create the invoice.', 'success', 'Order saved'); overview();
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  });
  $('#oNew').onclick = () => openOrder(null);
  $('#oExport').onclick = () => OT.exportCSV(kind + '-orders');

  /* ---------------- Returns ---------------- */
  const retRows = () => Svc.db().returns.filter(r => r.kind === kind).map(r => ({ id: r.id, date: r.date, invoiceId: r.invoiceId, party: pName(r.partyId), count: r.items.length, amount: r.amount, reason: r.reason, status: r.status, r }));
  const RT = new App.DataTable({
    el: '#rTable', data: retRows, idKey: 'id', search: '#rSearch', filters: [{ el: '#rStatus', test: (r, v) => r.status === v }], defaultSort: { key: 'date', dir: 'desc' },
    searchText: r => r.id + ' ' + r.invoiceId + ' ' + r.party + ' ' + r.reason, emptyIcon: 'bi-arrow-return-left', emptyTitle: 'No returns yet', emptyText: 'Goods coming back? Press “New ' + partyWord + ' Return”.',
    onRowClick: r => viewReturn(r.r),
    columns: [
      { key: 'id', label: 'Return No.', nowrap: true, render: r => '<a href="#" class="link-strong" data-act="view" data-id="' + E(r.id) + '">' + E(r.id) + '</a>' },
      { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true },
      { key: 'invoiceId', label: 'Invoice', render: r => '<a class="link-strong" href="' + InvoiceList.link(r.invoiceId) + '">' + E(r.invoiceId) + '</a>' },
      { key: 'party', label: partyWord }, { key: 'count', label: 'Products', align: 'end' },
      { key: 'amount', label: 'Return value', align: 'end', render: r => '<span class="text-money">' + App.money(r.amount) + '</span>' },
      { key: 'reason', label: 'Reason', render: r => '<span class="text-truncate d-inline-block" style="max-width:220px" title="' + E(r.reason) + '">' + E(r.reason) + '</span>' },
      { key: 'status', label: 'Status', render: r => App.badge(r.status) },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'View return') + (r.status === 'Pending Approval' && canApprove() ? ' ' + App.iconBtn('approve', r.id, 'bi-check-circle', 'Approve return', 'btn-outline-success') + ' ' + App.iconBtn('reject', r.id, 'bi-x-circle', 'Reject return', 'btn-outline-danger') : '') }
    ],
    onAction: (a, r) => returnAction(a, r.r)
  });
  function refreshReturnCount() { const n = Svc.db().returns.filter(r => r.kind === kind && r.status === 'Pending Approval').length; const b = $('#retCount'); b.hidden = !n; b.textContent = n; }
  async function returnAction(a, r) {
    if (a === 'view') return viewReturn(r);
    if (a === 'approve') {
      if (!(await App.confirm({ title: 'Approve return ' + r.id + '?', tone: 'success', confirmText: 'Yes, approve', html: 'Stock will <strong>' + (sales ? 'increase' : 'decrease') + '</strong> because the goods are ' + (sales ? 'coming back to you' : 'going back to the supplier') + ', and the balance is reduced by ' + App.money(r.amount) + '.' }))) return;
      try { Svc.approveReturn(r.id, by()); App.toast(r.id + ' approved. Stock and balance updated.', 'success', 'Return approved'); } catch (e) { App.toast(e.message, 'error'); }
    } else if (a === 'reject') {
      const t = await App.askText({ title: 'Reject return ' + r.id, intro: 'Stock and accounts will not change. Please tell the operator why.', label: 'Reason for rejecting', confirmText: 'Reject return', tone: 'danger' }); if (!t) return;
      try { Svc.rejectReturn(r.id, by(), t); App.toast(r.id + ' was rejected.', 'info', 'Return rejected'); } catch (e) { App.toast(e.message, 'error'); }
    }
    RT.refresh(); refreshReturnCount(); overview();
  }
  function viewReturn(r) {
    $('#viewTitle').textContent = r.id + ' — ' + (sales ? 'Sales' : 'Purchase') + ' Return';
    $('#viewBody').innerHTML = '<div class="row g-3 mb-3"><div class="col-sm-6"><div class="small text-muted">' + partyWord + '</div><div class="fw-semibold">' + E(pName(r.partyId)) + '</div></div><div class="col-sm-3 col-6"><div class="small text-muted">Invoice</div><a class="link-strong" href="' + InvoiceList.link(r.invoiceId) + '">' + E(r.invoiceId) + '</a></div><div class="col-sm-3 col-6"><div class="small text-muted">Status</div>' + App.badge(r.status) + '</div>' +
      '<div class="col-12"><div class="small text-muted">Reason</div><div>' + E(r.reason) + '</div></div></div>' +
      '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Product</th><th class="text-end">Qty returned</th><th class="text-end">Value</th></tr></thead><tbody>' + r.items.map(x => '<tr><td>' + E(Svc.productName(x.productId)) + '</td><td class="text-end">' + App.num(x.qty) + ' ' + E((Svc.getProduct(x.productId) || {}).unit) + '</td><td class="text-end text-money">' + App.money(x.qty * x.price) + '</td></tr>').join('') + '</tbody><tfoot><tr><th colspan="2" class="text-end">Return value</th><th class="text-end">' + App.money(r.amount) + '</th></tr></tfoot></table></div>' +
      '<h3 class="h6 mt-3">History</h3>' + r.history.map(h => '<div class="small mb-1"><strong>' + E(h.action) + '</strong> — ' + E(h.by) + ', ' + App.dateTime(h.at) + (h.comment ? ' · “' + E(h.comment) + '”' : '') + '</div>').join('') +
      (r.status === 'Pending Approval' ? '<div class="help-strip warn mt-3"><i class="bi bi-hourglass-split"></i><div>Waiting for Admin approval. Stock has not changed yet.</div></div>' : '');
    $('#viewFoot').innerHTML = (r.status === 'Pending Approval' && canApprove() ? '<button class="btn btn-outline-danger" data-r="reject"><i class="bi bi-x-circle me-1"></i>Reject</button><button class="btn btn-success" data-r="approve"><i class="bi bi-check-circle me-1"></i>Approve</button>' : '') + '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>';
    $$('[data-r]', $('#viewFoot')).forEach(b => b.onclick = () => { App.closeModal('viewModal'); setTimeout(() => returnAction(b.dataset.r, r), 300); });
    App.openModal('viewModal');
  }
  /* new return */
  const rf = $('#retForm');
  const returnable = () => Svc.invoices({ type: kind, status: 'Submitted' }).filter(i => i.items.some(x => Svc.sum(i.items.filter(l => l.productId === x.productId), l => l.qty) - Svc.returnedQty(i.id, x.productId) > 0)).sort((a, b) => b.date.localeCompare(a.date));
  function drawLines() {
    const inv = Svc.getInvoice($('#rInv').value), box = $('#rLines');
    if (!inv) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="table-responsive"><table class="table erp-table align-middle"><thead><tr><th>Product</th><th class="text-end">On invoice</th><th class="text-end">Already returned</th><th style="width:170px">Return quantity</th></tr></thead><tbody>' +
      Object.values(inv.items.reduce((m, l) => { (m[l.productId] = m[l.productId] || { productId: l.productId, qty: 0 }).qty += Svc.num(l.qty); return m; }, {})).map(x => { const done = Svc.returnedQty(inv.id, x.productId), left = x.qty - done, p = Svc.getProduct(x.productId) || {};
        return '<tr><td><div class="cell-main">' + E(p.name) + '</div><div class="cell-sub">' + E(p.sku) + '</div></td><td class="text-end">' + App.num(x.qty) + ' ' + E(p.unit) + '</td><td class="text-end">' + App.num(done) + '</td><td>' + (left > 0 ? '<div class="input-group"><input type="number" min="0" max="' + left + '" step="any" class="form-control r-qty" data-pid="' + x.productId + '" data-max="' + left + '" aria-label="Return quantity for ' + E(p.name) + '" placeholder="0"><span class="input-group-text">max ' + App.num(left) + '</span></div>' : '<span class="text-muted">All returned</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  $('#rInv').addEventListener('change', drawLines);
  $('#rNew').onclick = () => {
    rf.reset(); $$('.is-invalid', rf).forEach(App.clearInvalid);
    const list = returnable();
    $('#rInv').innerHTML = '<option value="">Choose a submitted invoice…</option>' + list.map(i => '<option value="' + E(i.id) + '">' + E(i.number) + ' — ' + E(pName(i.partyId)) + ' — ' + App.date(i.date) + ' — ' + App.money(Svc.calcInvoice(i).grand) + '</option>').join('');
    $('#rDate').value = Svc.todayStr(); $('#rLines').innerHTML = ''; App.openModal('retModal');
  };
  rf.addEventListener('submit', e => {
    e.preventDefault(); if (!App.validate(rf)) return;
    const items = $$('.r-qty', rf).filter(i => Svc.num(i.value) > 0).map(i => ({ productId: i.dataset.pid, qty: Svc.num(i.value), el: i }));
    const over = items.find(x => x.qty > Svc.num(x.el.dataset.max) + 1e-9);
    if (over) { App.setInvalid(over.el, 'You can return at most ' + over.el.dataset.max + '.'); over.el.focus(); return; }
    if (!items.length) { App.toast('Type a return quantity for at least one product.', 'warning'); const f = $('.r-qty', rf); if (f) f.focus(); return; }
    const btn = $('#rSave'); App.busy(btn, true, 'Sending…');
    try {
      const r = Svc.createReturn({ invoiceId: $('#rInv').value, items: items.map(x => ({ productId: x.productId, qty: x.qty })), reason: $('#rReason').value.trim(), date: $('#rDate').value }, by());
      App.closeModal('retModal'); RT.refresh(); refreshReturnCount(); App.toast(r.id + ' sent to the Admin for approval. Stock has not changed yet.', 'success', 'Return submitted');
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  });
  $('#rExport').onclick = () => RT.exportCSV(kind + '-returns');

  overview(); refreshReturnCount();
  /* opened from the Pending Orders page: ?order=SO-0001 shows that order */
  const wanted = new URLSearchParams(location.search).get('order');
  if (wanted) { const o = Svc.db().orders.find(x => x.id === wanted && x.kind === kind); if (o) setTimeout(() => viewOrder(o), 250); }
});
