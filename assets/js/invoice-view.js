/* =====================================================================
   Invoice details — view, print, pay, cancel.
   URL: invoice-details.html?id=INVOICE
   ===================================================================== */
App.ready(function () {
  const E = App.esc, $ = App.$, root = $('#invView');
  const id = App.param('id'); let layout = 'a4';
  const link = (h) => App.url('pages/' + h);

  function notFound() { root.innerHTML = '<div class="restricted"><i class="bi bi-question-circle"></i><h1 class="h4 mt-3">Invoice not found</h1><p class="text-muted">This invoice does not exist. Please go back to the list and choose one.</p><a class="btn btn-primary" href="invoices.html">Go to Invoices</a></div>'; }

  function steps(inv) {
    const st = inv.status, s = (cls, n, t) => '<div class="step ' + cls + '"><span class="n">' + n + '</span>' + t + '</div>';
    const done = st === 'Submitted' || st === 'Cancelled';
    return '<div class="steps flex-column">' + s('done', '✓', 'Created by ' + E(inv.createdBy)) + s(done ? 'done' : 'current', done ? '✓' : '2', done ? 'Submitted' : (st === 'Draft' ? 'Draft: not submitted yet' : E(st))) + (st === 'Cancelled' ? s('bad', '✕', 'Cancelled (reversed)') : '') + '</div>';
  }
  function stockEffect(inv) {
    const sales = inv.type === 'sales';
    const rows = inv.items.map(x => { const p = Svc.getProduct(x.productId) || {}, st = Svc.stockOf(x.productId), after = sales ? st - x.qty : st + x.qty; return '<tr><td>' + E(p.name) + '</td><td class="text-end">' + App.num(st) + '</td><td class="text-end">' + (sales ? '−' : '+') + App.num(x.qty) + '</td><td class="text-end ' + (after < 0 ? 'text-danger fw-bold' : 'fw-semibold') + '">' + App.num(after) + (after < 0 ? ' <i class="bi bi-exclamation-triangle-fill" title="Not enough stock"></i>' : '') + '</td></tr>'; }).join('');
    if (inv.status === 'Submitted') return '<div class="help-strip mb-0"><i class="bi bi-check-circle"></i><div>Stock was ' + (sales ? 'reduced' : 'increased') + ' when this invoice was submitted' + (inv.submittedAt ? ' on ' + App.date(inv.submittedAt) : '') + '.</div></div>';
    if (inv.status === 'Rejected' || inv.status === 'Cancelled') return '<div class="help-strip mb-0"><i class="bi bi-slash-circle"></i><div>This invoice has <strong>no effect</strong> on stock or accounts' + (inv.status === 'Cancelled' ? ' (its earlier effect was reversed)' : '') + '.</div></div>';
    return '<p class="small text-muted mb-2"><i class="bi bi-info-circle"></i> ' + 'Not submitted yet. Stock is unchanged. When you submit:' + '</p><div class="table-responsive"><table class="table table-sm erp-table mb-0"><thead><tr><th>Product</th><th class="text-end">Now</th><th class="text-end">Change</th><th class="text-end">After</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function history(inv) {
    if (!inv.history.length) return '<p class="text-muted mb-0">No history yet.</p>';
    const tone = a => /Submitted/.test(a) && !/Cancel/.test(a) ? 'green' : /Reject|Cancel/.test(a) ? 'red' : /Changes/.test(a) ? 'amber' : '';
    const icon = a => /Submitted/.test(a) && !/Cancel/.test(a) ? 'bi-check-lg' : /Reject|Cancel/.test(a) ? 'bi-x-lg' : /Changes/.test(a) ? 'bi-arrow-counterclockwise' : /Submitted/.test(a) ? 'bi-send' : 'bi-pencil';
    return '<ol class="timeline">' + inv.history.slice().reverse().map(h => '<li><span class="tl-dot ' + tone(h.action) + '"><i class="bi ' + icon(h.action) + '"></i></span><div class="tl-title">' + E(h.action) + '</div><div class="tl-meta">' + E(h.by) + ' · ' + App.dateTime(h.at) + '</div>' + (h.comment ? '<div class="tl-note">' + E(h.comment) + '</div>' : '') + '</li>').join('') + '</ol>';
  }

  function render() {
    const inv = Svc.getInvoice(id); if (!inv) { notFound(); return; }
    const sales = inv.type === 'sales', d = InvoiceRender.data(inv), u = Svc.currentUser(), canCorrect = Perm.can('invoices', 'delete');
    const pay = Svc.invoicePayments(inv.id), party = d.party;
    const canUndoRefund = Perm.can('accounts', 'delete');
    const canRefund = Svc.invoiceRefundDue(inv) > 0 && Perm.can('accounts', 'create');
    const canPay = inv.status === 'Submitted' && d.balance > 0.5 && Perm.can('accounts', 'create');
    const editable = Svc.EDITABLE.includes(inv.status) && Perm.can(sales ? 'sales' : 'purchases', 'edit');
    document.title = inv.number + ' — Green Surgical ERP';
    root.innerHTML =
      '<div class="page-header"><div><h1>' + E(inv.number) + ' <span class="fs-6 align-middle">' + App.badge(inv.status) + '</span></h1><p>' + (sales ? 'Sales invoice to ' : 'Purchase invoice from ') + '<strong>' + E(party.name || '—') + '</strong> · ' + App.date(inv.date) + ' · created by ' + E(inv.createdBy) + '</p></div>' +
      '<div class="page-actions"><a class="btn btn-outline-secondary" href="invoices.html"><i class="bi bi-arrow-left me-1"></i>All invoices</a>' +
      (editable ? '<a class="btn btn-soft" href="' + InvoiceList.editLink(inv) + '"><i class="bi bi-pencil me-1"></i>Edit</a>' : '') +
      '<div class="btn-group"><button class="btn btn-primary" id="bPrint"><i class="bi bi-printer me-1"></i>Print</button><button class="btn btn-primary dropdown-toggle dropdown-toggle-split" data-bs-toggle="dropdown" aria-label="More print options"></button><ul class="dropdown-menu dropdown-menu-end"><li><button class="dropdown-item" data-print="a4"><i class="bi bi-file-earmark-text me-2"></i>Print A4 invoice</button></li><li><button class="dropdown-item" data-print="thermal"><i class="bi bi-receipt me-2"></i>Print thermal receipt (80 mm)</button></li><li><hr class="dropdown-divider"></li><li><button class="dropdown-item" data-pdf="a4"><i class="bi bi-file-earmark-pdf me-2"></i>Download A4 as PDF</button></li><li><button class="dropdown-item" data-pdf="thermal"><i class="bi bi-file-earmark-pdf me-2"></i>Download receipt as PDF</button></li></ul></div></div></div>' +
      (inv.status === 'Changes Requested' ? '<div class="help-strip warn mb-3"><i class="bi bi-arrow-counterclockwise"></i><div><strong>This invoice is still open for changes.</strong> ' + (editable ? 'Please <a class="fw-semibold" href="' + InvoiceList.editLink(inv) + '">edit the invoice</a> and submit it again.' : '') + '</div></div>' : '') +
      (inv.status === 'Rejected' ? '<div class="help-strip danger mb-3"><i class="bi bi-x-octagon"></i><div><strong>This invoice was rejected:</strong> “' + E((inv.history.slice().reverse().find(h => h.action === 'Rejected') || {}).comment || '') + '”. It did not change stock or accounts. Create a new invoice if the sale or purchase is still valid.</div></div>' : '') +
      '<div class="row g-3"><div class="col-xl-8 order-2 order-xl-1"><div class="card-box"><div class="card-head"><h2>Preview</h2><div class="btn-group btn-group-sm" role="group" aria-label="Choose layout"><button type="button" class="btn ' + (layout === 'a4' ? 'btn-primary' : 'btn-outline-secondary') + '" data-layout="a4"><i class="bi bi-file-earmark-text me-1"></i>A4 invoice</button><button type="button" class="btn ' + (layout === 'thermal' ? 'btn-primary' : 'btn-outline-secondary') + '" data-layout="thermal"><i class="bi bi-receipt me-1"></i>Thermal receipt</button></div></div><div class="card-body-pad"><div class="invoice-stage">' + (layout === 'a4' ? InvoiceRender.a4(inv) : InvoiceRender.thermal(inv)) + '</div></div></div></div>' +
      '<div class="col-xl-4 order-1 order-xl-2 d-flex flex-column gap-3">' +
      '<div class="card-box"><div class="card-head"><h2>Progress</h2></div><div class="card-body-pad">' + steps(inv) + '</div></div>' +
      '<div class="card-box"><div class="card-head"><h2>Stock effect</h2></div><div class="card-body-pad">' + stockEffect(inv) + '</div></div>' +
      '<div class="card-box"><div class="card-head"><h2>Payment</h2>' + (canPay ? '<button class="btn btn-sm btn-primary" id="bPay"><i class="bi bi-cash-coin me-1"></i>Record payment</button>' : '') + (canRefund ? '<button class="btn btn-sm btn-primary" id="bRefund"><i class="bi bi-arrow-counterclockwise me-1"></i>Record refund</button>' : '') + '</div><div class="card-body-pad"><div class="totals-box"><div class="row-t"><span>Grand Total</span><strong>' + App.money(d.calc.grand) + '</strong></div><div class="row-t"><span>Paid</span><strong>' + App.money(d.paid) + '</strong></div>' + (d.credited ? '<div class="row-t"><span>Returns credited</span><strong>' + App.money(d.credited) + '</strong></div>' : '') + '<div class="row-t balance ' + (d.balance > 0.5 ? 'due' : 'clear') + '"><span>' + (sales ? 'Remaining Balance' : 'Remaining Payable') + '</span><strong>' + App.money(d.balance) + '</strong></div>' + (Svc.invoiceRefundDue(inv) ? '<div class="row-t balance due"><span>' + (sales ? 'Refund due to customer' : 'Refund due from supplier') + '</span><strong>' + App.money(Svc.invoiceRefundDue(inv)) + '</strong></div>' : '') + '</div>' +
      (inv.status === 'Submitted' ? '<div class="mt-2">' + App.badge(d.pstatus) + '</div>' : '<p class="small text-muted mt-2 mb-0">Payment is recorded in the accounts when the invoice is submitted. Amount entered on the form: ' + App.money(inv.paidInitial) + '.</p>') +
      (pay.length ? '<hr><div class="small fw-semibold mb-1">Payments received/made</div><ul class="list-clean small">' + pay.map(p => '<li><div class="flex-grow-1"><div>' + App.date(p.date) + ' · ' + E(p.method) + (p.accountId ? ' · ' + E(Svc.accountName(p.accountId)) : '') + '</div><div class="text-muted">' + E(p.id) + (p.note ? ' · ' + E(p.note) : '') + (Svc.payDetails(p) ? '</div><div class="text-muted">' + E(Svc.payDetails(p)) : '') + '</div>' + (p.refund && canUndoRefund ? '<div><button type="button" class="btn btn-link btn-sm text-danger p-0" data-undo-refund="' + E(p.id) + '">Undo this refund</button></div>' : '') + '</div><strong>' + App.money(Svc.signed(p)) + '</strong></li>').join('') + '</ul>' : '') + '</div></div>' +
      '<div class="card-box"><div class="card-head"><h2>Invoice history</h2></div><div class="card-body-pad">' + history(inv) + '</div></div>' +
      (inv.status === 'Submitted' && canCorrect ? '<div class="card-box"><div class="card-head"><h2>Corrections</h2></div><div class="card-body-pad"><p class="small text-muted">A submitted invoice cannot be edited. To correct a mistake, cancel it (this reverses its stock and payments) or make a revised copy to edit and submit again.</p><div class="d-grid gap-2"><button class="btn btn-outline-secondary" id="bRevise"><i class="bi bi-files me-1"></i>Create revised copy</button><button class="btn btn-outline-danger" id="bCancel"><i class="bi bi-slash-circle me-1"></i>Cancel &amp; reverse invoice</button></div></div></div>' : '') +
      '</div></div>';
    wire(inv);
  }

  function wire(inv) {
    const sales = inv.type === 'sales', by = Svc.currentUser().name;
    root.querySelectorAll('[data-layout]').forEach(b => b.onclick = () => { layout = b.dataset.layout; render(); });
    $('#bPrint', root).onclick = () => InvoiceRender.print(inv, layout);
    root.querySelectorAll('[data-print]').forEach(b => b.onclick = () => InvoiceRender.print(inv, b.dataset.print));
    root.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => InvoiceRender.pdf(inv, b.dataset.pdf));
    const on = (sel, fn) => { const b = $(sel, root); if (b) b.onclick = fn; };
    const attempt = (btn, fn, okMsg) => { App.busy(btn, true, 'Please wait…'); try { fn(); App.toast(okMsg.msg, okMsg.type || 'success', okMsg.title); render(); } catch (e) { App.busy(btn, false); App.toast(e.message, 'error'); } };
    on('#bCancel', async function () { const btn = this, t = await App.askText({ title: 'Cancel ' + inv.number + '?', intro: 'Stock and payments for this invoice will be <strong>reversed</strong>. This cannot be undone.', label: 'Reason for cancelling', confirmText: 'Cancel & reverse', tone: 'danger' }); if (t) attempt(btn, () => Svc.cancelInvoice(inv.id, by, t), { msg: inv.number + ' was cancelled and its stock and payments were reversed.', type: 'warning', title: 'Invoice cancelled' }); });
    on('#bRevise', async function () { const ok = await App.confirm({ title: 'Create a revised copy?', message: 'A new draft with the same products will be created for you to correct and submit. The original stays submitted until you cancel it.', confirmText: 'Create copy' }); if (!ok) return; try { const n = Svc.createRevision(inv.id, by); location.href = InvoiceList.editLink(n); } catch (e) { App.toast(e.message, 'error'); } });
    document.querySelectorAll('[data-undo-refund]').forEach(b => b.addEventListener('click', async () => { const id = b.dataset.undoRefund, t = await App.askText({ title: 'Undo refund ' + id + '?', intro: 'The refund is cancelled: the money goes back into the account it was taken from, and the invoice shows the <strong>refund due</strong> again.', label: 'Reason', confirmText: 'Undo refund', tone: 'danger' }); if (t) attempt(b, () => Svc.reverseRefund(id, t, by), { msg: 'Refund ' + id + ' was reversed.', type: 'warning', title: 'Refund reversed' }); }));
    on('#bRefund', () => PaymentModal.open({ partyType: sales ? 'customer' : 'supplier', partyId: inv.partyId, invoiceId: inv.id, refund: true }, render));
    on('#bPay', () => PaymentModal.open({ partyType: sales ? 'customer' : 'supplier', partyId: inv.partyId, invoiceId: inv.id }, render));
  }

  if (!id) { notFound(); return; }
  render();
});
