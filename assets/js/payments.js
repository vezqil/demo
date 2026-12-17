/* Shared "Record Payment" dialog — used by invoice details, customer/supplier pages and Accounts.
   PaymentModal.open({ partyType:'customer'|'supplier', partyId, invoiceId? }, onDone)
   Partial payments are allowed: the invoice shows Paid / Partial / Unpaid automatically. */
window.PaymentModal = (function () {
  let modal, form, ctx = {}, done = null;
  function build() {
    if (modal) return;
    const el = App.html('<div class="modal fade" id="paymentModal" tabindex="-1" aria-labelledby="paymentModalTitle"><div class="modal-dialog modal-dialog-centered"><form class="modal-content" novalidate>' +
      '<div class="modal-header"><h2 class="modal-title" id="paymentModalTitle">Record Payment</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body"><div class="help-strip mb-3"><i class="bi bi-info-circle"></i><div id="payHelp"></div></div><div class="row g-3">' +
      '<div class="col-12"><label class="form-label">Party</label><input class="form-control" id="payParty" readonly></div>' +
      '<div class="col-12"><label class="form-label" for="payInvoice">Which invoice is this payment for?</label><select class="form-select" id="payInvoice" name="invoiceId"></select><div class="form-text">Choose "Payment on account" if it is not for one particular invoice.</div></div>' +
      '<div class="col-sm-6"><label class="form-label req" for="payAmount">Amount received / paid</label><div class="input-group"><span class="input-group-text">PKR</span><input type="number" min="0.01" step="0.01" class="form-control" id="payAmount" name="amount" required data-msg="Please enter the amount."></div></div>' +
      '<div class="col-sm-6"><label class="form-label req" for="payDate">Payment date</label><input type="date" class="form-control" id="payDate" name="date" required></div>' +
      '<div class="col-sm-6"><label class="form-label req" for="payMethod">Payment method</label><select class="form-select" id="payMethod" name="method" required></select></div>' +
      '<div class="col-sm-6"><label class="form-label" for="payAccount">Money goes to / comes from</label><select class="form-select" id="payAccount" name="accountId"></select></div>' +
      '<div class=\"col-12\" id=\"payDetailsWrap\" hidden><div class=\"row g-3\"><div class=\"col-sm-4\"><label class=\"form-label req\" for=\"payRef\" id=\"payRefLbl\">Reference</label><input class=\"form-control\" id=\"payRef\" name=\"ref\" maxlength=\"60\"></div><div class=\"col-sm-4\" id=\"payBankWrap\"><label class=\"form-label req\" for=\"payBank\">Bank name</label><input class=\"form-control\" id=\"payBank\" name=\"bank\" maxlength=\"60\" placeholder=\"e.g. HBL, Meezan\"></div><div class=\"col-sm-4\" id=\"payDateWrap\"><label class=\"form-label req\" for=\"payChqDate\">Cheque date</label><input type=\"date\" class=\"form-control\" id=\"payChqDate\" name=\"chequeDate\"></div></div></div>' +
      '<div class="col-12"><div class="totals-box"><div class="row-t"><span>Balance before this payment</span><strong id="payBefore">—</strong></div><div class="row-t balance" id="payAfterRow"><span>Balance after this payment</span><strong id="payAfter">—</strong></div></div></div>' +
      '</div></div><div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" id="paySave"><i class="bi bi-check2-circle me-1"></i>Save Payment</button></div></form></div></div>');
    document.body.appendChild(el); modal = el; form = el.querySelector('form');
    const s = Svc.db().settings;
    App.fillSelect(form.elements.method, s.paymentMethods);
    App.fillSelect(form.accountId, Svc.db().accounts.filter(a => a.status !== 'Inactive').map(a => ({ value: a.id, label: a.name })), { placeholder: 'Automatic (by payment method)' });
    form.invoiceId.addEventListener('change', () => { const inv = Svc.getInvoice(form.invoiceId.value); if (inv) form.amount.value = Svc.invoiceBalance(inv); refresh(); });
    form.amount.addEventListener('input', refresh);
    form.elements.method.addEventListener('change', () => { syncDetails(); syncAccounts(); });
    form.onsubmit = save;
  }
  function syncAccounts() { App.fillSelect(form.accountId, Svc.accountsForMethod(form.elements.method.value).map(a => ({ value: a.id, label: a.name })), { placeholder: 'Automatic (by payment method)' }); }
  function balanceNow() {
    const inv = Svc.getInvoice(form.invoiceId.value);
    if (ctx.refund) return Svc.invoiceRefundDue(inv);
    return inv ? Svc.invoiceBalance(inv) : Math.max(0, Svc.partyOutstanding(ctx.partyType, ctx.partyId));
  }
  /* Cheque / bank transfer / mobile wallet need a reference so the payment can be traced later. */
  function syncDetails() {
    const n = Svc.payNeeds(form.elements.method.value), wrap = modal.querySelector('#payDetailsWrap');
    wrap.hidden = !n;
    [['ref', true], ['bank', n && n.bank], ['chequeDate', n && n.date]].forEach(([k, on]) => { const el = form.elements[k]; el.closest('.col-sm-4').hidden = !on; el.required = !!(n && on); el.dataset.msg = 'Please fill in this detail.'; if (!on) el.value = ''; });
    if (n) modal.querySelector('#payRefLbl').textContent = n.ref;
  }
  function refresh() {
    syncDetails();
    const before = balanceNow(), amt = Svc.num(form.amount.value), after = Svc.round2(before - amt);
    modal.querySelector('#payBefore').textContent = App.money(before); modal.querySelector('#payAfter').textContent = App.money(Math.max(0, after));
    modal.querySelector('#payAfterRow').className = 'row-t balance ' + (after > 0.5 ? 'due' : 'clear');
    modal.querySelector('#payAfter').textContent = after > 0.005 ? App.money(after) : (after < -0.5 ? (ctx.refund ? 'Too much by ' : 'Overpaid by ') + App.money(-after) : (ctx.refund ? 'Fully refunded' : 'Fully paid'));
  }
  function save(e) {
    e.preventDefault();
    if (!App.validate(form)) return;
    const btn = modal.querySelector('#paySave'); App.busy(btn, true);
    try {
      const d = App.formData(form);
      const rec = (ctx.refund ? Svc.recordRefund : Svc.recordPayment)({ partyType: ctx.partyType, partyId: ctx.partyId, invoiceId: ctx.refund ? ctx.invoiceId : d.invoiceId, amount: d.amount, method: d.method, accountId: d.accountId, date: d.date, ref: d.ref, bank: d.bank, chequeDate: d.chequeDate });
      App.closeModal(modal); App.toast((ctx.refund ? 'Refund' : 'Payment') + ' of ' + App.money(rec.amount) + ' saved. Transaction ' + rec.id + '.', 'success', ctx.refund ? 'Refund recorded' : 'Payment recorded');
      if (done) done(rec);
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  }
  function open(c, cb) {
    build(); ctx = c; done = cb; form.reset();
    const isCust = c.partyType === 'customer';
    modal.querySelector('#paymentModalTitle').textContent = isCust ? 'Record Payment Received' : 'Record Payment Made';
    modal.querySelector('#payHelp').textContent = isCust ? 'Use this when a customer pays you — fully or in part. The invoice balance updates automatically.' : 'Use this when you pay a supplier — fully or in part. The invoice balance updates automatically.';
    modal.querySelector('#payParty').value = Svc.partyName(c.partyType, c.partyId);
    const open = Svc.invoices({ type: isCust ? 'sales' : 'purchase', status: 'Submitted', partyId: c.partyId }).filter(i => Svc.invoiceBalance(i) > 0.5);
    form.invoiceId.innerHTML = '<option value="">Payment on account (no specific invoice)</option>' + open.map(i => '<option value="' + App.esc(i.id) + '">' + App.esc(i.number) + ' — balance ' + App.money(Svc.invoiceBalance(i)) + '</option>').join('');
    form.date.value = Svc.todayStr();
    if (c.invoiceId && open.find(i => i.id === c.invoiceId)) { form.invoiceId.value = c.invoiceId; form.amount.value = Svc.invoiceBalance(Svc.getInvoice(c.invoiceId)); }
    form.invoiceId.disabled = false;
    if (c.refund) {
      const inv = Svc.getInvoice(c.invoiceId);
      modal.querySelector('#paymentModalTitle').textContent = isCust ? 'Record Refund to Customer' : 'Record Refund from Supplier';
      modal.querySelector('#payHelp').textContent = isCust ? 'Use this when you give money back to the customer. It is taken out of the chosen account.' : 'Use this when the supplier gives money back to you. It is added to the chosen account.';
      form.invoiceId.innerHTML = '<option value="' + App.esc(inv.id) + '">' + App.esc(inv.number) + ' — refund due ' + App.money(Svc.invoiceRefundDue(inv)) + '</option>';
      form.invoiceId.value = inv.id; form.invoiceId.disabled = true; form.amount.value = Svc.invoiceRefundDue(inv);
    }
    modal.querySelector('#payBefore').previousElementSibling.textContent = c.refund ? 'Refund due before' : 'Balance before this payment';
    modal.querySelector('#payAfter').previousElementSibling.textContent = c.refund ? 'Refund due after' : 'Balance after this payment';
    refresh(); syncAccounts(); App.openModal(modal);
    modal.addEventListener('shown.bs.modal', () => form.amount.focus(), { once: true });
  }
  return { open };
})();
