/* =====================================================================
   Invoice form — create / edit a Sales or Purchase invoice.
   URL: invoice-create.html?type=sales|purchase [&id=INVOICE] [&order=ORDER] [&party=ID]
   Flow: fill in -> Save as Draft  or  Submit Invoice (final at once).
   Submitting finalizes the invoice and updates stock and accounts at once.
   ===================================================================== */
App.ready(function () {
  const E = App.esc, $ = App.$;
  const root = $('#invoiceForm');
  let existing = App.param('id') ? Svc.getInvoice(App.param('id')) : null;
  const order = App.param('order') ? Svc.db().orders.find(o => o.id === App.param('order')) : null;
  const type = existing ? existing.type : (App.param('type') === 'purchase' ? 'purchase' : 'sales');
  const sales = type === 'sales', mod = sales ? 'sales' : 'purchases';
  const SALE_TYPES = ['Wholesale', 'Retail', 'Hospital', 'Dealer', 'Individual'];
  const typeMap = { 'Hospital': 'Hospital', 'Medical Dealer': 'Dealer', 'Retail Customer': 'Retail', 'Individual Customer': 'Individual', 'Other': 'Retail' };
  document.body.dataset.title = sales ? 'New Sales Invoice' : 'New Purchase Invoice';

  if (!Perm.can(mod, existing ? 'edit' : 'create')) { root.innerHTML = '<div class="restricted"><i class="bi bi-shield-lock"></i><h1 class="h4 mt-3">You do not have permission to ' + (existing ? 'edit' : 'create') + ' ' + (sales ? 'sales' : 'purchase') + ' invoices</h1><p class="text-muted">Please ask the Admin to give you this permission.</p><a class="btn btn-primary" href="invoices.html">Back to Invoices</a></div>'; return; }
  if (existing && !Svc.EDITABLE.includes(existing.status)) {
    root.innerHTML = '<div class="restricted"><i class="bi bi-lock"></i><h1 class="h4 mt-3">' + E(existing.number) + ' is ' + E(existing.status) + '</h1><p class="text-muted">An invoice that was submitted cannot be changed directly. Open it to see the details. If it needs a correction, the Admin can cancel it or create a revised copy.</p><a class="btn btn-primary" href="invoice-details.html?id=' + encodeURIComponent(existing.id) + '">Open invoice</a></div>'; return;
  }
  const partyType = sales ? 'customer' : 'supplier', partyWord = sales ? 'Customer' : 'Supplier';
  const number = existing ? existing.number : Svc.peekNumber(type);
  const lastChange = existing && existing.status === 'Changes Requested' ? existing.history.slice().reverse().find(h => h.action === 'Changes requested') : null;

  root.innerHTML =
    '<div class="page-header"><div><h1>' + (existing ? 'Edit ' : 'New ') + (sales ? 'Sales Invoice' : 'Purchase Invoice') + '</h1><p>' + (sales ? 'Sell products to a customer. Stock goes down as soon as you submit.' : 'Record products bought from a supplier. Stock goes up as soon as you submit.') + '</p></div>' +
    '<div class="page-actions"><span class="status s-blue" style="font-size:.9rem"><i class="bi bi-hash"></i>' + E(number) + '</span></div></div>' +
    (lastChange ? '<div class="help-strip warn mb-3" role="alert"><i class="bi bi-arrow-counterclockwise"></i><div><strong>The Admin asked for changes:</strong> “' + E(lastChange.comment) + '”<br><small>' + E(lastChange.by) + ' · ' + App.dateTime(lastChange.at) + '</small></div></div>' : '') +
    '<div class="help-strip mb-3"><i class="bi bi-info-circle"></i><div><strong>3 easy steps:</strong> ① Choose the ' + partyWord.toLowerCase() + ' ② Add the products ③ Press <strong>Submit Invoice</strong>. You can also <strong>Save as Draft</strong> and finish later. Fields marked <span class="text-danger fw-bold">*</span> are required.</div></div>' +
    '<form id="invForm" novalidate autocomplete="off">' +
    '<div class="form-section"><h3><i class="bi bi-person-vcard"></i>1. ' + (sales ? 'Who is buying?' : 'Which supplier?') + '</h3><div class="row g-3">' +
    '<div class="col-lg-5"><label class="form-label req" for="partyInput">' + partyWord + ' name</label><input id="partyInput" class="form-control" placeholder="Type a name or phone number…" required data-msg="Please choose a ' + partyWord.toLowerCase() + ' from the list. Use “Add new” if they are not listed."><div class="form-text" id="partyInfo">Start typing to search.</div></div>' +
    '<div class="col-sm-6 col-lg-3"><label class="form-label" for="partyPhone">' + partyWord + ' contact</label><input id="partyPhone" class="form-control" readonly tabindex="-1" placeholder="Filled in automatically"></div>' +
    '<div class="col-sm-6 col-lg-2"><label class="form-label req" for="invDate">Invoice date</label><input type="date" id="invDate" class="form-control" required data-msg="Please choose the invoice date."></div>' +
    '<div class="col-sm-6 col-lg-2"><label class="form-label" for="invNo">Invoice number</label><input id="invNo" class="form-control" readonly tabindex="-1" value="' + E(number) + '" aria-describedby="invNoHelp"><div class="form-text" id="invNoHelp">Automatic</div></div>' +
    (sales ? '<div class="col-sm-6 col-lg-3"><label class="form-label" for="saleType">Type of sale</label><select id="saleType" class="form-select">' + SALE_TYPES.map(s => '<option>' + s + '</option>').join('') + '</select></div>'
      : '<div class="col-sm-6 col-lg-3"><label class="form-label" for="supRef">Supplier’s bill number</label><input id="supRef" class="form-control" placeholder="e.g. BILL-4471 (optional)"></div>') +
    '<div class="col-12" id="creditWarn" hidden></div></div></div>' +
    '<div class="form-section"><h3><i class="bi bi-box-seam"></i>2. Products</h3><div id="itemsHost"></div><div class="invalid-feedback d-block" id="itemsError" hidden></div></div>' +
    '<div class="form-section"><h3><i class="bi bi-cash-coin"></i>3. Payment and notes</h3><div class="row g-4"><div class="col-lg-7"><div class="row g-3">' +
    '<div class="col-sm-6"><label class="form-label" for="payMethod">Payment method</label><select id="payMethod" class="form-select"></select></div>' +
    '<div class="col-sm-6"><label class="form-label" for="paidAmt">' + (sales ? 'Amount received now' : 'Amount paid now') + '</label><div class="input-group"><span class="input-group-text">PKR</span><input type="number" min="0" step="any" id="paidAmt" class="form-control" placeholder="0"></div>' +
    '<div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline-secondary" id="payFull">Paid in full</button><button type="button" class="btn btn-sm btn-outline-secondary" id="payNone">Nothing paid yet</button></div></div>' +
    '<div class="col-12" id="payAccWrap"><label class="form-label" for="payAccount">' + (sales ? 'Money goes into (cash / bank account)' : 'Money paid from (cash / bank account)') + '</label><select id="payAccount" class="form-select"></select><div class="form-text" id="payAccHelp"></div></div>' +
    '<div class="col-12" id="payDetailsWrap" hidden><div class="row g-3 pay-details"><div class="col-sm-4"><label class="form-label req" for="payRefNo" id="payRefLbl">Reference</label><input class="form-control" id="payRefNo" maxlength="60"></div><div class="col-sm-4" id="payBankWrap"><label class="form-label req" for="payBank">Bank name</label><input class="form-control" id="payBank" maxlength="60" placeholder="e.g. HBL, Meezan"></div><div class="col-sm-4" id="payDateWrap"><label class="form-label req" for="payChqDate">Cheque date</label><input type="date" class="form-control" id="payChqDate"></div></div></div>' +
    '<div class="col-12"><label class="form-label" for="invNotes">Notes <span class="text-muted fw-normal">(optional)</span></label><textarea id="invNotes" class="form-control" rows="3" placeholder="' + (sales ? 'e.g. Deliver to hospital store, Gate 2.' : 'e.g. Goods checked and received by store keeper.') + '"></textarea></div></div></div>' +
    '<div class="col-lg-5"><div class="totals-box" aria-live="polite"><div class="row-t"><span>Subtotal</span><strong id="tSub">PKR 0</strong></div><div class="row-t"><span>Discount</span><strong id="tDisc">PKR 0</strong></div><div class="row-t"><span>Tax</span><strong id="tTax">PKR 0</strong></div><div class="row-t grand"><span>Grand Total</span><strong id="tGrand">PKR 0</strong></div><div class="row-t"><span>' + (sales ? 'Paid Amount' : 'Paid Amount') + '</span><strong id="tPaid">PKR 0</strong></div><div class="row-t balance clear" id="tBalRow"><span>' + (sales ? 'Remaining Balance' : 'Remaining Payable') + '</span><strong id="tBal">PKR 0</strong></div><div class="text-end mt-1" id="tStatus"></div></div></div></div></div>' +
    '<div class="sticky-actions"><span class="me-auto text-muted small d-none d-md-inline"><i class="bi bi-shield-check"></i> Submitting updates stock and accounts at once.</span>' +
    '<a class="btn btn-outline-secondary" href="invoices.html" id="cancelBtn">Cancel</a><button type="button" class="btn btn-outline-secondary" id="draftBtn"><i class="bi bi-save me-1"></i>Save as Draft</button><button type="submit" class="btn btn-primary btn-lg" id="submitBtn"><i class="bi bi-send-check me-1"></i>Submit Invoice</button></div></form>';

  const $f = s => $(s, root);
  App.fillSelect($f('#payMethod'), Svc.db().settings.paymentMethods);
  $f('#invDate').value = existing ? existing.date : (order ? Svc.todayStr() : Svc.todayStr());
  let formDirty = false, paidFull = false, party = null, grand = 0, saving = false, confirming = false;  /* confirming: a submit confirmation is already open (BUG-001) */

  /* party combo */
  const pc = App.combo($f('#partyInput'), {
    items: () => (sales ? Svc.db().customers : Svc.db().suppliers).filter(p => p.status !== 'Inactive').map(p => { const out = Svc.partyOutstanding(partyType, p.id); return { id: p.id, label: p.name + (p.business ? ' — ' + p.business : ''), sub: (p.type ? p.type + ' · ' : '') + p.city + ' · ' + p.phone, keywords: p.phone + ' ' + p.name, right: out > 0.5 ? (sales ? 'Owes ' : 'We owe ') + '<strong>' + App.money(out) + '</strong>' : '' }; }),
    onSelect: it => { setParty(it.id); if (!sales) editor.applySupplierPrices(); }, onClear: () => setParty(''), emptyText: 'No match. Check the spelling or use “Add new”.',
    addNew: { label: 'Add new ' + partyWord.toLowerCase(), onClick: () => PartyModal.open(partyType, null, rec => { pc.set(rec.id); setParty(rec.id); if (!sales) editor.applySupplierPrices(); }) }
  });
  function setParty(id) {
    party = id ? Svc.getParty(partyType, id) : null; formDirty = true;
    $f('#partyPhone').value = party ? party.phone : ''; const info = $f('#partyInfo');
    if (party) {
      const out = Svc.partyOutstanding(partyType, party.id);
      info.innerHTML = E([party.type, party.city].filter(Boolean).join(' · ')) + ' · ' + (sales ? 'Owes you ' : 'You owe ') + '<strong>' + App.money(Math.max(0, out)) + '</strong>' + (sales && party.creditLimit ? ' of ' + App.money(party.creditLimit) + ' limit' : '');
      if (sales && !existing && typeMap[party.type]) $f('#saleType').value = typeMap[party.type];
    } else info.textContent = 'Start typing to search.';
    refreshCredit();
  }
  function refreshCredit() {
    const w = $f('#creditWarn');
    if (sales && party && party.creditLimit) {
      const after = Svc.partyOutstanding('customer', party.id) + Math.max(0, grand - Svc.num($f('#paidAmt').value));
      if (after > party.creditLimit) { w.hidden = false; w.innerHTML = '<div class="help-strip warn mb-0"><i class="bi bi-exclamation-triangle-fill"></i><div><strong>Credit limit warning:</strong> after this invoice, ' + E(party.name) + ' will owe ' + App.money(after) + ', which is above the credit limit of ' + App.money(party.creditLimit) + '. You can still submit; the Admin will decide.</div></div>'; return; }
    }
    w.hidden = true;
  }

  /* items + totals */
  const editor = ItemsEditor.create($f('#itemsHost'), { kind: type, showStock: sales, supplierId: () => pc.get(), onChange: c => totals(c) });
  function totals(c) {
    grand = c.grand;
    if (paidFull) $f('#paidAmt').value = grand || '';
    const paid = Svc.num($f('#paidAmt').value), bal = Svc.round2(grand - paid);
    $f('#tSub').textContent = App.money(c.subtotal); $f('#tDisc').textContent = '- ' + App.money(c.discount); $f('#tTax').textContent = App.money(c.tax); $f('#tGrand').textContent = App.money(grand);
    $f('#tPaid').textContent = App.money(paid);
    $f('#tBalRow').className = 'row-t balance ' + (bal > 0.5 ? 'due' : 'clear'); $f('#tBal').textContent = App.money(Math.max(0, bal));
    $f('#tStatus').innerHTML = grand <= 0 ? '' : paid > grand + 0.5 ? '<span class="status s-red"><i class="bi bi-x-circle-fill"></i>Paid amount is more than the total</span>' : App.badge(bal <= 0.5 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid', bal <= 0.5 ? 'Fully paid' : paid > 0 ? 'Partly paid' : 'Not paid yet');
    refreshCredit();
  }
  $f('#paidAmt').addEventListener('input', () => { paidFull = false; formDirty = true; totals(Svc.calcInvoice({ items: editor.getItems() })); });
  $f('#payFull').onclick = () => { paidFull = true; totals(Svc.calcInvoice({ items: editor.getItems() })); };
  $f('#payNone').onclick = () => { paidFull = false; $f('#paidAmt').value = 0; totals(Svc.calcInvoice({ items: editor.getItems() })); };
  root.addEventListener('input', e => { if (e.target.id !== 'itemsHost') formDirty = true; });

  /* Account picker: Cash -> cash accounts, other methods -> bank accounts. Keeps the choice if still valid. */
  const syncAccount = (keep) => {
    const sel = $f('#payAccount'), prev = keep || sel.value, list = Svc.accountsForMethod($f('#payMethod').value, prev), has = Svc.num($f('#paidAmt').value) > 0;
    sel.innerHTML = list.map(a => '<option value="' + E(a.id) + '">' + E(a.name) + ' — balance ' + E(App.money(Svc.accountBalance(a.id))) + (a.status === 'Inactive' ? ' (inactive)' : '') + '</option>').join('');
    sel.value = list.some(a => a.id === prev) ? prev : (list[0] ? list[0].id : '');
    $f('#payAccHelp').innerHTML = (has ? (sales ? 'The amount received will be added to this account.' : 'The amount paid will be deducted from this account.') : 'Used when an amount is paid now.') + ' <a href="settings.html#bank">Manage bank accounts</a>';
  };
  const syncPay = () => { syncAccount(); const n = Svc.payNeeds($f('#payMethod').value); $f('#payDetailsWrap').hidden = !(n && Svc.num($f('#paidAmt').value) > 0); if (n) { $f('#payRefLbl').textContent = n.ref; $f('#payBankWrap').hidden = !n.bank; $f('#payDateWrap').hidden = !n.date; } };
  ['#payMethod', '#paidAmt'].forEach(s => { $f(s).addEventListener('input', syncPay); $f(s).addEventListener('change', syncPay); }); ['#payFull', '#payNone'].forEach(s => $f(s).addEventListener('click', () => setTimeout(syncPay, 0)));

  syncAccount();
  /* load existing / order / party */
  const src = existing || order;
  if (src) {
    if (src.partyId) { pc.set(src.partyId); setParty(src.partyId); }
    editor.setItems(src.items);
    if (existing) { $f('#paidAmt').value = existing.paidInitial || 0; $f('#payMethod').value = existing.method; syncAccount(existing.accountId); $f('#payRefNo').value = existing.payRef || ''; $f('#payBank').value = existing.payBank || ''; $f('#payChqDate').value = existing.payChequeDate || ''; $f('#invNotes').value = existing.notes || ''; if (sales && existing.saleType) $f('#saleType').value = existing.saleType; if (!sales) $f('#supRef').value = existing.supplierRef || ''; }
    else { $f('#invNotes').value = order.notes || ''; if (sales && order.saleType) $f('#saleType').value = order.saleType; $f('#paidAmt').value = 0; }
    syncPay();
    totals(Svc.calcInvoice({ items: editor.getItems() }));
  } else if (App.param('party') && Svc.getParty(partyType, App.param('party'))) { pc.set(App.param('party')); setParty(App.param('party')); $f('#paidAmt').value = 0; }
  else $f('#paidAmt').value = 0;
  totals(Svc.calcInvoice({ items: editor.getItems() })); formDirty = false; editor.markClean();
  App.guardUnsaved(() => !saving && (formDirty || editor.isDirty()));

  /* collect + validate */
  function collect() {
    return { id: existing ? existing.id : undefined, type, partyId: pc.get(), date: $f('#invDate').value, saleType: sales ? $f('#saleType').value : '', supplierRef: sales ? '' : $f('#supRef').value.trim(), items: editor.getItems(), paidInitial: Svc.num($f('#paidAmt').value), method: $f('#payMethod').value, accountId: $f('#payAccount').value, payRef: $f('#payRefNo').value.trim(), payBank: $f('#payBank').value.trim(), payChequeDate: $f('#payChqDate').value, notes: $f('#invNotes').value.trim(), orderId: order ? order.id : (existing ? existing.orderId : '') };
  }
  function check(forSubmit) {
    const eb = $f('#itemsError'); eb.hidden = true; let ok = true;
    if (!pc.get()) { App.setInvalid($f('#partyInput'), 'Please choose a ' + partyWord.toLowerCase() + ' from the list. Use “Add new” if they are not listed.'); ok = false; }
    if (!$f('#invDate').value) { App.setInvalid($f('#invDate'), 'Please choose the invoice date.'); ok = false; }
    if (!editor.validate()) ok = false;
    const d = collect();
    if (ok && !d.items.length) { eb.textContent = 'Please add at least one product.'; eb.hidden = false; ok = false; }
    if (d.paidInitial < 0) { App.setInvalid($f('#paidAmt'), 'Paid amount cannot be negative.'); ok = false; }
    if (d.paidInitial > grand + 0.5) { App.setInvalid($f('#paidAmt'), 'Paid amount cannot be more than the Grand Total (' + App.money(grand) + ').'); ok = false; }
    if (d.paidInitial > 0 && !d.accountId) { App.setInvalid($f('#payAccount'), 'Please add a cash or bank account in Settings first, then choose it here.'); ok = false; }
    const need = Svc.payNeeds($f('#payMethod').value);
    if (need && d.paidInitial > 0) {
      if (!d.payRef) { App.setInvalid($f('#payRefNo'), 'Please enter the ' + need.ref.toLowerCase() + '.'); ok = false; }
      if (need.bank && !d.payBank) { App.setInvalid($f('#payBank'), 'Please enter the bank name.'); ok = false; }
      if (need.date && !d.payChequeDate) { App.setInvalid($f('#payChqDate'), 'Please enter the cheque date.'); ok = false; }
    }
    if (!ok) { App.toast('Please fix the highlighted fields.', 'warning', 'Something is missing'); const f = $('.is-invalid', root) || eb; f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return null; }
    if (forSubmit && sales) { const bad = editor.problems(); if (bad.length) { eb.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i> Not enough stock: ' + bad.map(b => E(b.name) + ' (you entered ' + App.num(b.need) + ', only ' + App.num(b.have) + ' in stock)').join('; ') + '. Please reduce the quantity, or save as a draft until stock arrives.'; eb.hidden = false; eb.scrollIntoView({ block: 'center', behavior: 'smooth' }); App.toast('Some products do not have enough stock.', 'error', 'Cannot submit yet'); return null; } }
    return d;
  }

  $f('#draftBtn').onclick = () => {
    if (saving || confirming) return; const d = check(false); if (!d) return; const b = $f('#draftBtn'); saving = true; App.busy(b, true);
    try { const inv = Svc.saveInvoice(d); existing = inv; saving = false; formDirty = false; editor.markClean(); history.replaceState(null, '', 'invoice-create.html?type=' + type + '&id=' + encodeURIComponent(inv.id)); App.toast(inv.number + ' was saved as a draft. You can continue later from the Invoices page.', 'success', 'Draft saved'); }
    catch (err) { saving = false; App.toast(err.message, 'error'); } finally { App.busy(b, false); }
  };
  $f('#invForm').addEventListener('submit', async (e) => {
    e.preventDefault(); if (saving || confirming) return; const d = check(true); if (!d) return;
    confirming = true;   // lock BEFORE the first await so a second submit event is ignored
    const bal = Svc.round2(grand - d.paidInitial);
    const ok = await App.confirm({ title: 'Submit ' + number + '?', confirmText: 'Yes, submit', html: '<ul class="mb-2 ps-3"><li>' + partyWord + ': <strong>' + E((party || {}).name || '') + '</strong></li><li>Grand total: <strong>' + App.money(grand) + '</strong></li><li>' + (sales ? 'Received now' : 'Paid now') + ': <strong>' + App.money(d.paidInitial) + '</strong> · ' + (sales ? 'Balance' : 'Payable') + ': <strong>' + App.money(bal) + '</strong></li>' + (d.paidInitial > 0 ? '<li>' + (sales ? 'Into account' : 'From account') + ': <strong>' + E(Svc.accountName(d.accountId)) + '</strong></li>' : '') + '</ul>The invoice is saved and finalized at once. Stock and accounts update automatically. After you submit, you cannot edit it (you can cancel / reverse it later if needed).' });
    confirming = false;
    if (!ok || saving) return;
    const b = $f('#submitBtn'); saving = true; App.busy(b, true, 'Submitting…');
    try { const inv = Svc.saveInvoice(d, { submit: true }); formDirty = false; editor.markClean(); App.toast(inv.number + ' was submitted. Stock and accounts are updated.', 'success', 'Invoice submitted successfully.'); setTimeout(() => { location.href = 'invoice-details.html?id=' + encodeURIComponent(inv.id); }, 700); }
    catch (err) { saving = false; App.busy(b, false); App.toast(err.message, 'error'); }
  });
  $f('#cancelBtn').addEventListener('click', e => { if (formDirty || editor.isDirty()) { e.preventDefault(); App.confirm({ title: 'Leave without saving?', message: 'You have entered information that has not been saved. If you leave now it will be lost.', confirmText: 'Leave anyway', cancelText: 'Stay and keep editing', tone: 'danger' }).then(ok => { if (ok) { saving = true; location.href = 'invoices.html'; } }); } });
  if (window.innerWidth > 768 && !App.param('id')) setTimeout(() => $f('#partyInput').focus(), 200); // no auto-open of the list on phones
});
