/* Reports: 14 business reports with date / month / product / customer / supplier filters,
   print, "Save as PDF" (via the print window) and Excel (CSV) export.
   All numbers come from Svc (services.js) — this file only arranges them for reading. */
App.ready(function () {
  const E = App.esc, $ = App.$, db = () => Svc.db(), S = Svc;
  const M = v => ({ m: v }), N = v => ({ n: v }), D = v => ({ d: v }), H = (h, plain) => ({ h, plain: plain == null ? String(h).replace(/<[^>]+>/g, '') : plain });
  const pname = id => S.productName(id), pcode = id => (S.getProduct(id) || {}).sku || '';
  const company = () => db().settings.company;

  /* ---------- filters ---------- */
  const F = { from: '', to: '', productId: '', customerId: '', supplierId: '' };
  const inRange = d => (!F.from || d >= F.from) && (!F.to || d <= F.to);
  const hasProduct = inv => !F.productId || inv.items.some(x => x.productId === F.productId);
  const ds = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  /* ---------- report definitions ---------- */
  const R = [
    { key: 'stock-summary', group: 'Stock', icon: 'bi-boxes', title: 'Stock Summary', desc: 'How much of every product you have right now.', uses: ['product'], run() {
      const rows = db().products.filter(p => p.status === 'Active' && (!F.productId || p.id === F.productId)).map(p => ({ p, cur: S.stockOf(p.id) }));
      const val = rows.reduce((a, r) => a + Math.max(0, r.cur) * S.num(r.p.purchasePrice), 0);
      return { head: ['Product', 'Code', 'Category', 'Opening', 'Stock In', 'Stock Out', 'Current', 'Reserved', 'Available', 'Stock value (cost)', 'Status'], al: 'llle eeeeee l'.replace(/ /g, '').split('').map(x => x === 'e' ? 'end' : ''),
        rows: rows.map(({ p, cur }) => [p.name, p.sku, p.category, N(p.openingStock), N(S.stockInOf(p.id)), N(S.stockOutOf(p.id)), N(cur), N(S.reservedOf(p.id)), N(S.availableOf(p.id)), M(Math.max(0, cur) * S.num(p.purchasePrice)), H(App.badge(S.stockStatus(p)), S.stockStatus(p))]),
        foot: ['Total', '', '', '', '', '', '', '', '', M(val), ''], summary: [['Products', rows.length], ['Total stock value (at cost)', App.money(val)], ['Low or out of stock', rows.filter(r => S.stockStatus(r.p) !== 'In Stock').length]] };
    } },
    { key: 'stock-in', group: 'Stock', icon: 'bi-box-arrow-in-down', title: 'Stock In Report', desc: 'Everything that came into stock.', uses: ['date', 'product'], run() { return moveReport('in'); } },
    { key: 'stock-out', group: 'Stock', icon: 'bi-box-arrow-up', title: 'Stock Out Report', desc: 'Everything that left stock.', uses: ['date', 'product'], run() { return moveReport('out'); } },
    { key: 'low-stock', group: 'Stock', icon: 'bi-exclamation-triangle', title: 'Low Stock Report', desc: 'Products to re-order soon.', uses: [], run() {
      const rows = db().products.filter(p => p.status === 'Active' && S.stockStatus(p) !== 'In Stock').map(p => ({ p, cur: S.stockOf(p.id) })).sort((a, b) => a.cur - b.cur);
      return { head: ['Product', 'Code', 'Category', 'In stock', 'Minimum level', 'Short by', 'Status'], al: ['', '', '', 'end', 'end', 'end', ''],
        rows: rows.map(({ p, cur }) => [p.name, p.sku, p.category, N(cur), N(p.minStock), N(Math.max(0, S.num(p.minStock) - cur)), H(App.badge(S.stockStatus(p)), S.stockStatus(p))]), summary: [['Products needing attention', rows.length], ['Out of stock', rows.filter(r => r.cur <= 0).length]], empty: 'Great news — every product has enough stock.' };
    } },
    { key: 'purchase', group: 'Buying & Selling', icon: 'bi-bag-plus', title: 'Purchase Report', desc: 'Submitted purchase invoices.', uses: ['date', 'product', 'supplier'], run() { return invReport('purchase'); } },
    { key: 'sales', group: 'Buying & Selling', icon: 'bi-cart-check', title: 'Sales Report', desc: 'Submitted sales invoices.', uses: ['date', 'product', 'customer'], run() { return invReport('sales'); } },
    { key: 'manufacturing', group: 'Buying & Selling', icon: 'bi-gear-wide-connected', title: 'Manufacturing Report', desc: 'Completed production orders and their costs.', uses: ['date', 'product'], run() {
      const list = db().production.filter(o => o.status === 'Completed' && inRange((o.completedAt || '').slice(0, 10)) && (!F.productId || o.productId === F.productId)).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
      const t = k => list.reduce((a, o) => a + S.num(o[k]), 0);
      return { head: ['Completed', 'Order', 'Product', 'Planned', 'Made', 'Wastage', 'Material cost', 'Labour', 'Other costs', 'Total cost', 'Cost per unit'], al: ['', '', '', 'end', 'end', 'end', 'end', 'end', 'end', 'end', 'end'],
        rows: list.map(o => [D(o.completedAt.slice(0, 10)), o.id, pname(o.productId), N(o.qty), N(o.actualOutput), N(o.materials.reduce((a, m) => a + S.num(m.wasteQty), 0)), M(o.materialCost), M(o.labour), M(o.overhead), M(o.totalCost), M(o.unitCost)]),
        foot: ['Total', '', '', '', N(t('actualOutput')), '', M(t('materialCost')), M(t('labour')), M(t('overhead')), M(t('totalCost')), ''], summary: [['Orders completed', list.length], ['Units made', App.num(t('actualOutput'))], ['Total production cost', App.money(t('totalCost'))]], empty: 'No production was completed in this period.' };
    } },
    { key: 'customer-ledger', group: 'People', icon: 'bi-journal-text', title: 'Customer Ledger', desc: 'Every sale and payment of one customer.', uses: ['date', 'customer'], need: 'customer', run() { return ledger('customer', F.customerId); } },
    { key: 'supplier-ledger', group: 'People', icon: 'bi-journal-text', title: 'Supplier Ledger', desc: 'Every purchase and payment of one supplier.', uses: ['date', 'supplier'], need: 'supplier', run() { return ledger('supplier', F.supplierId); } },
    { key: 'receivables', group: 'People', icon: 'bi-arrow-down-left-circle', title: 'Receivables Report', desc: 'Money customers still owe you.', uses: ['customer'], run() { return owed('customer'); } },
    { key: 'payables', group: 'People', icon: 'bi-arrow-up-right-circle', title: 'Payables Report', desc: 'Money you still owe suppliers.', uses: ['supplier'], run() { return owed('supplier'); } },
    { key: 'payments', group: 'Money', icon: 'bi-cash-stack', title: 'Payment Report', desc: 'Money received and money paid.', uses: ['date', 'customer', 'supplier'], run() {
      const list = db().payments.filter(p => !p.reversed && inRange(p.date) && ((!F.customerId && !F.supplierId) || (F.customerId && p.partyType === 'customer' && p.partyId === F.customerId) || (F.supplierId && p.partyType === 'supplier' && p.partyId === F.supplierId))).sort((a, b) => a.date.localeCompare(b.date));
      const rec = list.filter(p => p.type === 'Received').reduce((a, p) => a + p.amount, 0), made = list.filter(p => p.type === 'Made').reduce((a, p) => a + p.amount, 0);
      return { head: ['Date', 'Transaction', 'Type', 'Party', 'Invoice', 'Method', 'Account', 'Amount'], al: ['', '', '', '', '', '', '', 'end'],
        rows: list.map(p => [D(p.date), p.id, H(p.type === 'Received' ? '<span class="num-pos"><i class="bi bi-arrow-down-left"></i> Received</span>' : '<span class="num-neg"><i class="bi bi-arrow-up-right"></i> Paid</span>', p.type === 'Received' ? 'Received' : 'Paid'), S.partyName(p.partyType, p.partyId), (S.getInvoice(p.invoiceId) || {}).number || '—', p.method + (S.payDetails(p) ? ' — ' + S.payDetails(p) : ''), (S.getAccount(p.accountId) || {}).name || '', M(p.amount)]),
        summary: [['Money received', App.money(rec)], ['Money paid out', App.money(made)], ['Difference', App.money(rec - made)]], empty: 'No payments in this period.' };
    } },
    { key: 'expenses', group: 'Money', icon: 'bi-wallet2', title: 'Expense Report', desc: 'Money spent on running costs.', uses: ['date'], run() {
      const list = db().expenses.filter(e => inRange(e.date)).sort((a, b) => a.date.localeCompare(b.date)), tot = list.reduce((a, e) => a + e.amount, 0), by = {};
      list.forEach(e => { by[e.category] = (by[e.category] || 0) + e.amount; });
      return { head: ['Date', 'Expense', 'Category', 'Description', 'Paid by', 'Amount'], al: ['', '', '', '', '', 'end'], rows: list.map(e => [D(e.date), e.id, e.category, e.description, e.method, M(e.amount)]), foot: ['Total', '', '', '', '', M(tot)],
        summary: [['Total expenses', App.money(tot)], ['Number of expenses', list.length]].concat(Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 2).map(k => [k, App.money(by[k])])), empty: 'No expenses in this period.' };
    } },
    { key: 'profit-loss', group: 'Money', icon: 'bi-graph-up-arrow', title: 'Profit & Loss Report', desc: 'What you earned and spent.', uses: ['date'], run() {
      const p = S.profitLoss(F.from, F.to), lines = [['Sales (before tax, after returns)', p.revenue, ''], ['Cost of goods sold', -p.cogs, 'sub'], ['Gross profit', p.grossProfit, 'total']];
      Object.keys(p.expenseByCategory).forEach(k => lines.push(['Expense — ' + k, -p.expenseByCategory[k], 'sub'])); lines.push(['Total expenses', -p.expenses, '']); if (p.damageLoss) lines.push(['Damaged / expired goods loss (at cost)', -p.damageLoss, '']); lines.push(['Net profit', p.netProfit, 'total']);
      return { statement: lines, summary: [['Sales invoices', p.salesCount], ['Gross profit', App.money(p.grossProfit)], ['Net profit', App.money(p.netProfit)]], note: 'Cost of goods sold is estimated from each product’s purchase price. Tax is not included.' };
    } }
  ];

  /* ---------- builders ---------- */
  function moveReport(dir) {
    const list = db().movements.filter(m => m.dir === dir && inRange(m.date) && (!F.productId || m.productId === F.productId)).sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
    const tot = list.reduce((a, m) => a + m.qty, 0);
    return { head: ['Date', 'Transaction', 'Product', 'Type', 'Quantity', 'Reference', 'Entered by'], al: ['', '', '', '', 'end', '', ''],
      rows: list.map(m => [D(m.date), m.id, pname(m.productId) + ' (' + pcode(m.productId) + ')', m.type, N(m.qty), (S.getInvoice(m.ref) || {}).number || m.ref || '—', m.by]), foot: ['Total', '', '', '', N(tot), '', ''],
      summary: [['Movements', list.length], ['Total quantity', App.num(tot)]], empty: 'No stock ' + (dir === 'in' ? 'came in' : 'went out') + ' in this period.' };
  }
  function invReport(type) {
    const sales = type === 'sales', pid = sales ? F.customerId : F.supplierId;
    const list = S.approved(type, F.from, F.to).filter(i => (!pid || i.partyId === pid) && hasProduct(i)).sort((a, b) => a.date.localeCompare(b.date));
    const c = list.map(i => S.calcInvoice(i)), sum = k => c.reduce((a, x) => a + x[k], 0), paid = list.reduce((a, i) => a + S.invoicePaid(i), 0), bal = list.reduce((a, i) => a + S.invoiceBalance(i), 0);
    return { head: ['Date', 'Invoice', sales ? 'Customer' : 'Supplier', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance', 'Payment'], al: ['', '', '', 'end', 'end', 'end', 'end', 'end', 'end', ''],
      rows: list.map((i, k) => [D(i.date), i.number, (S.invoiceParty(i) || {}).name || '—', M(c[k].subtotal), M(c[k].discount), M(c[k].tax), M(c[k].grand), M(S.invoicePaid(i)), M(S.invoiceBalance(i)), S.paymentStatus(i)]),
      foot: ['Total', '', '', M(sum('subtotal')), M(sum('discount')), M(sum('tax')), M(sum('grand')), M(paid), M(bal), ''],
      summary: [['Invoices', list.length], [sales ? 'Total sales' : 'Total purchases', App.money(sum('grand'))], [sales ? 'Still to collect' : 'Still to pay', App.money(bal)]], empty: 'No submitted ' + (sales ? 'sales' : 'purchase') + ' invoices match these filters.' };
  }
  function ledger(type, id) {
    const p = S.getParty(type, id), all = S.partyLedger(type, id), cust = type === 'customer';
    const before = F.from ? all.filter(r => r.date === '' || r.date < F.from) : []   /* the opening balance counts as "before" */, inP = all.filter(r => r.date === '' || inRange(r.date));
    const bf = F.from && before.length ? before[before.length - 1].balance : 0, rows = [];
    let bal = F.from ? bf : 0;
    if (F.from && before.length) rows.push(['', 'Balance brought forward', '', M(0), M(0), M(bf)]);
    inP.forEach(r => { if (F.from && r.date === '') { /* opening already inside brought-forward */ return; } bal = S.round2(bal + r.charge - r.settle); rows.push([r.date ? D(r.date) : '', r.label, r.ref || '', M(r.charge), M(r.settle), M(bal)]); });
    const ch = inP.reduce((a, r) => a + (F.from && r.date === '' ? 0 : r.charge), 0), st = inP.reduce((a, r) => a + r.settle, 0);
    return { title2: p.name + (p.business ? ' — ' + p.business : ''), head: ['Date', 'Details', 'Reference', cust ? 'Sale (debit)' : 'Purchase (credit)', cust ? 'Received (credit)' : 'Paid (debit)', 'Balance'], al: ['', '', '', 'end', 'end', 'end'], rows,
      foot: ['Total', '', '', M(ch), M(st), M(bal)], summary: [['Closing balance', App.money(bal)], [cust ? 'Total sales' : 'Total purchases', App.money(ch)], [cust ? 'Total received' : 'Total paid', App.money(st)]], note: cust ? 'A positive balance means the customer owes you money.' : 'A positive balance means you owe the supplier money.', empty: 'No entries in this period.' };
  }
  function owed(type) {
    const cust = type === 'customer', pid = cust ? F.customerId : F.supplierId;
    const list = (cust ? db().customers : db().suppliers).filter(p => !pid || p.id === pid).map(p => ({ p, o: S.partyOutstanding(type, p.id) })).filter(r => r.o > 0.5).sort((a, b) => b.o - a.o), tot = list.reduce((a, r) => a + r.o, 0);
    return { head: cust ? ['Customer', 'Type', 'Phone', 'City', 'Credit limit', 'Owes you', 'Share'] : ['Supplier', 'Company', 'Phone', 'City', 'You owe'], al: cust ? ['', '', '', '', 'end', 'end', 'end'] : ['', '', '', '', 'end'],
      rows: list.map(({ p, o }) => cust ? [p.name, p.type, p.phone, p.city, p.creditLimit ? M(p.creditLimit) : '—', M(o), (tot ? Math.round(o / tot * 100) : 0) + '%'] : [p.name, p.business || '', p.phone, p.city, M(o)]),
      foot: cust ? ['Total', '', '', '', '', M(tot), ''] : ['Total', '', '', '', M(tot)], summary: [[cust ? 'Customers who owe' : 'Suppliers owed', list.length], [cust ? 'Total receivable' : 'Total payable', App.money(tot)]], empty: cust ? 'No customer owes you money.' : 'You do not owe any supplier.' };
  }

  /* ---------- cell formatting ---------- */
  const cellHtml = c => c == null ? '' : typeof c === 'object' ? ('m' in c ? '<span class="text-money">' + App.money(c.m) + '</span>' : 'n' in c ? App.num(c.n) : 'd' in c ? App.date(c.d) : c.h) : (/^(Paid|Partial|Unpaid)$/.test(c) ? App.badge(c) : E(c));
  const cellText = c => c == null ? '' : typeof c === 'object' ? ('m' in c ? c.m : 'n' in c ? c.n : 'd' in c ? App.date(c.d) : c.plain) : c;

  /* ---------- state + UI ---------- */
  let cur = R.find(r => r.key === (location.hash || '').slice(1)) || R[0], last = null;
  const periodText = () => F.from || F.to ? (F.from ? App.date(F.from) : 'start') + ' to ' + (F.to ? App.date(F.to) : 'today') : 'All dates';

  function pick() {
    let g = '', html = '';
    R.forEach(r => { if (r.group !== g) { g = r.group; html += '<div class="report-group">' + g + '</div>'; } html += '<button type="button" data-k="' + r.key + '" class="' + (r.key === cur.key ? 'active' : '') + '" ' + (r.key === cur.key ? 'aria-current="true"' : '') + '><i class="bi ' + r.icon + '"></i>' + E(r.title) + '</button>'; });
    $('#rpPick').innerHTML = html;
    $('#rpSelect').innerHTML = R.map(r => '<option value="' + r.key + '" ' + (r.key === cur.key ? 'selected' : '') + '>' + E(r.title) + '</option>').join('');
  }
  $('#rpPick').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) choose(b.dataset.k); });
  $('#rpSelect').addEventListener('change', e => choose(e.target.value));
  function choose(k) { cur = R.find(r => r.key === k); history.replaceState(null, '', '#' + k); pick(); showFilters(); run(); }

  function showFilters() {
    document.querySelectorAll('#rpFilters [data-f]').forEach(el => { el.hidden = !cur.uses.includes(el.dataset.f); });
    $('#rpFilters').hidden = !cur.uses.length;
    const need = cur.need;
    // ledgers need one person chosen
    $('#rpCustomer').options[0].textContent = need === 'customer' ? '— Choose a customer —' : 'All customers';
    $('#rpSupplier').options[0].textContent = need === 'supplier' ? '— Choose a supplier —' : 'All suppliers';
  }

  function run() {
    if (cur.need === 'customer' && !F.customerId || cur.need === 'supplier' && !F.supplierId) {
      last = null; $('#rpOut').innerHTML = '<div class="card-box"><div class="empty-state"><i class="bi bi-person-lines-fill"></i><strong>Choose a ' + cur.need + '</strong>Pick one from the list above to see the ledger.</div></div>'; return;
    }
    const r = cur.run(); last = r;
    const head = '<div class="report-head"><div><h2>' + E(cur.title) + (r.title2 ? ' — ' + E(r.title2) : '') + '</h2><div class="small text-muted">' + E(company().name) + '</div></div><div class="small text-muted text-md-end">Period: <strong>' + E(cur.uses.includes('date') ? periodText() : 'As of today') + '</strong><br>Printed on ' + App.date(new Date().toISOString()) + ' by ' + E(S.currentUser().name) + '</div></div>';
    const sum = r.summary ? '<div class="row g-2 mb-3">' + r.summary.map(s => '<div class="col-6 col-md-4"><div class="mini-stat"><div class="small text-muted">' + E(s[0]) + '</div><div class="fw-bold fs-6">' + E(s[1]) + '</div></div></div>').join('') + '</div>' : '';
    let body;
    if (r.statement) body = '<div style="max-width:620px">' + r.statement.map(l => '<div class="stmt-row ' + l[2] + '"><span>' + E(l[0]) + '</span><span class="' + (l[1] < 0 ? 'num-neg' : l[2] === 'total' ? (l[1] >= 0 ? 'num-pos' : 'num-neg') : '') + '">' + App.money(l[1]) + '</span></div>').join('') + '</div>';
    else if (!r.rows.length) body = '<div class="empty-state"><i class="bi bi-file-earmark-text"></i><strong>Nothing to show</strong>' + E(r.empty || 'No records match these filters. Try a wider date range.') + '</div>';
    else body = '<div class="table-responsive"><table class="table erp-table report-table align-middle"><thead><tr>' + r.head.map((h, i) => '<th scope="col" class="' + (r.al[i] === 'end' ? 'text-end' : '') + '">' + E(h) + '</th>').join('') + '</tr></thead><tbody>' +
      r.rows.map(row => '<tr>' + row.map((c, i) => '<td class="' + (r.al[i] === 'end' ? 'text-end' : '') + '">' + cellHtml(c) + '</td>').join('') + '</tr>').join('') + '</tbody>' + (r.foot ? '<tfoot><tr>' + r.foot.map((c, i) => '<td class="' + (r.al[i] === 'end' ? 'text-end' : '') + '">' + cellHtml(c) + '</td>').join('') + '</tr></tfoot>' : '') + '</table></div><div class="small text-muted mt-2">' + r.rows.length + ' row' + (r.rows.length === 1 ? '' : 's') + '</div>';
    last.printHtml = '<div class="report-sheet" style="padding:6mm">' + head + sum + body + (r.note ? '<p class="small text-muted mt-3">' + E(r.note) + '</p>' : '') + '</div>';
    $('#rpOut').innerHTML = '<div class="card-box report-sheet"><div class="card-body-pad">' + head + sum + body + (r.note ? '<p class="small text-muted mt-3 mb-0"><i class="bi bi-info-circle me-1"></i>' + E(r.note) + '</p>' : '') + '</div></div>';
  }

  /* ---------- filter controls ---------- */
  const fromEl = $('#rpFrom'), toEl = $('#rpTo'), monEl = $('#rpMonth');
  function setRange(from, to, preset) { F.from = from; F.to = to; fromEl.value = from; toEl.value = to; $('#rpPresets').querySelectorAll('button').forEach(b => { const on = b.dataset.p === preset; b.classList.toggle('btn-primary', on); b.classList.toggle('btn-outline-secondary', !on); b.setAttribute('aria-pressed', on); }); if (preset !== 'month-pick') monEl.value = ''; }
  $('#rpPresets').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return; const n = new Date(), y = n.getFullYear(), m = n.getMonth(), p = b.dataset.p;
    if (p === 'today') setRange(ds(n), ds(n), p); else if (p === 'month') setRange(ds(new Date(y, m, 1)), ds(new Date(y, m + 1, 0)), p); else if (p === 'lastmonth') setRange(ds(new Date(y, m - 1, 1)), ds(new Date(y, m, 0)), p);
    else if (p === 'year') setRange(y + '-01-01', y + '-12-31', p); else setRange('', '', 'all'); run();
  });
  monEl.addEventListener('change', () => { if (!monEl.value) return; const [y, m] = monEl.value.split('-').map(Number); setRange(ds(new Date(y, m - 1, 1)), ds(new Date(y, m, 0)), 'month-pick'); run(); });
  const manual = () => { F.from = fromEl.value; F.to = toEl.value; monEl.value = ''; $('#rpPresets').querySelectorAll('button').forEach(b => { b.classList.remove('btn-primary'); b.classList.add('btn-outline-secondary'); }); if (F.from && F.to && F.from > F.to) { App.toast('The “From” date is after the “To” date. Please correct it.', 'warning'); return; } run(); };
  fromEl.addEventListener('change', manual); toEl.addEventListener('change', manual);
  App.fillSelect($('#rpCustomer'), db().customers.map(c => ({ value: c.id, label: c.name })), { placeholder: 'All customers' });
  App.fillSelect($('#rpSupplier'), db().suppliers.map(s => ({ value: s.id, label: s.name })), { placeholder: 'All suppliers' });
  $('#rpCustomer').addEventListener('change', e => { F.customerId = e.target.value; run(); });
  $('#rpSupplier').addEventListener('change', e => { F.supplierId = e.target.value; run(); });
  const prodCombo = App.combo($('#rpProduct'), { items: () => db().products.map(p => ({ id: p.id, label: p.name, sub: p.sku })), onSelect: it => { F.productId = it.id; run(); }, onClear: () => { if (F.productId) { F.productId = ''; run(); } } });
  $('#rpProductX').onclick = () => { prodCombo.clear(); if (F.productId) { F.productId = ''; run(); } };

  /* ---------- output actions ---------- */
  const need = () => { if (!last) { App.toast('Please choose a ' + (cur.need || 'report') + ' first.', 'warning'); return false; } return true; };
  const wide = () => last && last.head && last.head.length > 7;
  $('#rpPrint').onclick = () => { if (need()) App.printHtml(last.printHtml, { title: cur.title, pageSize: wide() ? 'A4 landscape' : 'A4' }); };
  $('#rpPdf').onclick = () => { if (!need()) return; App.toast('In the print window that opens, choose “Save as PDF” as the printer.', 'info', 'Save as PDF'); setTimeout(() => App.printHtml(last.printHtml, { title: cur.title.replace(/\s+/g, '-') + '-' + Svc.todayStr(), pageSize: wide() ? 'A4 landscape' : 'A4' }), 600); };
  $('#rpExcel').onclick = () => {
    if (!need()) return;
    if (last.statement) App.exportCSV(cur.key, ['Item', 'Amount (' + db().settings.currency.code + ')'], last.statement.map(l => [l[0], l[1]]));
    else App.exportCSV(cur.key, last.head, last.rows.concat(last.foot ? [last.foot] : []).map(r => r.map(cellText)));
  };

  const n = new Date(); setRange(n.getFullYear() + '-01-01', n.getFullYear() + '-12-31', 'year');
  pick(); showFilters(); run();
});
