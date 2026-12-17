/* =====================================================================
   Returns & Adjustments — Admin screen for customer/supplier returns and
   stock adjustments. (Invoices no longer need approval.)
   ===================================================================== */
App.ready(function () {
  const E = App.esc, $ = App.$, by = () => Svc.currentUser().name;
  /* One permission per kind of record: invoices.approve = returns, inventory.approve = stock adjustments. */
  const canRet = Perm.can('invoices', 'approve'), canAdj = Perm.can('inventory', 'approve');
  if (!canRet && !canAdj) { App.restricted(); return; }
  const detailsLink = id => 'invoice-details.html?id=' + encodeURIComponent(id);
  function refreshAll() { renderOther(); }

  /* ---------- returns & adjustments ---------- */
  function renderOther() {
    const rets = canRet ? Svc.db().returns.filter(r => r.status === 'Pending Approval') : [], adjs = canAdj ? Svc.db().adjustments.filter(a => a.status === 'Pending Approval') : [];
    $('#ap-other').innerHTML = (!canRet ? '' : '<div class="card-box mb-3"><div class="card-head"><h2>Returns waiting for approval (' + rets.length + ')</h2></div><div class="card-body-pad">' + (rets.length ? '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Return</th><th>Invoice</th><th>Products</th><th class="text-end">Credit</th><th>Reason</th><th>By</th><th></th></tr></thead><tbody>' +
      rets.map(r => '<tr><td><strong>' + E(r.id) + '</strong><div class="cell-sub">' + (r.kind === 'sales' ? 'Sales return' : 'Purchase return') + '</div></td><td><a href="' + detailsLink(r.invoiceId) + '">' + E(r.invoiceId) + '</a></td><td>' + r.items.map(x => E(Svc.productName(x.productId)) + ' × ' + App.num(x.qty)).join('<br>') + '</td><td class="text-end">' + App.money(r.amount) + '</td><td>' + E(r.reason) + '</td><td>' + E(r.createdBy) + '</td><td class="text-end text-nowrap"><button class="btn btn-sm btn-success" data-ret-ok="' + r.id + '">Approve</button> <button class="btn btn-sm btn-outline-danger" data-ret-no="' + r.id + '">Reject</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="text-muted mb-0">No returns are waiting.</p>') + '</div></div>') +
      (!canAdj ? '' : '<div class="card-box"><div class="card-head"><h2>Stock adjustments waiting for approval (' + adjs.length + ')</h2></div><div class="card-body-pad">' + (adjs.length ? '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Adjustment</th><th>Product</th><th class="text-end">Change</th><th>Reason</th><th>By</th><th></th></tr></thead><tbody>' +
      adjs.map(a => '<tr><td><strong>' + E(a.id) + '</strong><div class="cell-sub">' + App.date(a.date) + '</div></td><td>' + E(Svc.productName(a.productId)) + '<div class="cell-sub">Now ' + App.num(Svc.stockOf(a.productId)) + '</div></td><td class="text-end fw-semibold ' + (a.dir === 'in' ? 'text-success' : 'text-danger') + '">' + (a.dir === 'in' ? '+' : '−') + App.num(a.qty) + '</td><td>' + E(a.reason) + (a.note ? '<div class="cell-sub">' + E(a.note) + '</div>' : '') + '</td><td>' + E(a.createdBy) + '</td><td class="text-end text-nowrap"><button class="btn btn-sm btn-success" data-adj-ok="' + a.id + '">Approve</button> <button class="btn btn-sm btn-outline-danger" data-adj-no="' + a.id + '">Reject</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="text-muted mb-0">No adjustments are waiting.</p>') + '</div></div>');
    const run = (fn, msg) => { try { fn(); App.toast(msg, 'success'); refreshAll(); } catch (e) { App.toast(e.message, 'error'); refreshAll(); } };
    $('#ap-other').querySelectorAll('[data-ret-ok]').forEach(b => b.onclick = async () => { if (await App.confirm({ title: 'Approve this return?', message: 'Stock will be updated and the amount will be credited to the account.', tone: 'success', confirmText: 'Approve return' })) run(() => Svc.approveReturn(b.dataset.retOk, by()), 'Return approved.'); });
    $('#ap-other').querySelectorAll('[data-ret-no]').forEach(b => b.onclick = async () => { const t = await App.askText({ title: 'Reject return', label: 'Reason', confirmText: 'Reject', tone: 'danger' }); if (t) run(() => Svc.rejectReturn(b.dataset.retNo, by(), t), 'Return rejected.'); });
    $('#ap-other').querySelectorAll('[data-adj-ok]').forEach(b => b.onclick = async () => { if (await App.confirm({ title: 'Approve this stock adjustment?', message: 'Stock quantity will change immediately.', tone: 'success', confirmText: 'Approve' })) run(() => Svc.approveAdjustment(b.dataset.adjOk, by()), 'Adjustment approved.'); });
    $('#ap-other').querySelectorAll('[data-adj-no]').forEach(b => b.onclick = async () => { if (await App.confirm({ title: 'Reject this adjustment?', message: 'Stock will not change.', tone: 'danger', confirmText: 'Reject' })) run(() => Svc.rejectAdjustment(b.dataset.adjNo, by()), 'Adjustment rejected.'); });
  }

  refreshAll();
});
