/* Accounts & Finance: balances, receivables, payables, payments, ledgers, cashbook, profit & loss.
   All figures come from Svc (demo data layer). */
App.ready(function () {
  const E = App.esc, $ = App.$, today = Svc.todayStr(), mStart = today.slice(0, 8) + '01';
  const canAdd = Perm.can('accounts', 'create');
  const charts = {};
  const accName = id => (Svc.getAccount(id) || {}).name || '—';
  const card = (i, tone, l, v, n, href) => '<div class="col-12 col-sm-6 col-lg-4"><' + (href ? 'a href="' + href + '"' : 'div') + ' class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div class="min-w-0"><div class="stat-label">' + l + '</div><div class="stat-value acc-figure">' + v + '</div>' + (n ? '<div class="stat-note">' + n + '</div>' : '') + '</div></' + (href ? 'a' : 'div') + '></div>';
  const mini = (l, v, cls) => '<div class="col-6 col-md-3"><div class="mini-stat"><div class="l">' + l + '</div><div class="v ' + (cls || '') + '">' + v + '</div></div></div>';
  const activePays = () => Svc.db().payments.filter(p => !p.reversed);
  function drawChart(key, canvas, cfg) { if (charts[key]) charts[key].destroy(); if (window.Chart) charts[key] = new Chart(canvas, cfg); }

  /* ================= Overview ================= */
  function overview() {
    const accs = Svc.db().accounts.filter(a => a.status !== 'Inactive'), total = Svc.sum(accs, a => Svc.accountBalance(a.id));
    const recM = Svc.sum(activePays().filter(p => p.type === 'Received' && p.date >= mStart), p => p.amount), madeM = Svc.sum(activePays().filter(p => p.type === 'Made' && p.date >= mStart), p => p.amount);
    const pl = Svc.profitLoss(mStart, today);
    $('#aCards').innerHTML = card('bi-bank', '', 'Cash &amp; bank balance', App.money(total), accs.length + ' accounts') +
      card('bi-arrow-down-left-circle', 'amber', 'Customers owe you', App.money(Svc.totalReceivables()), 'Total receivable', '#t-rec') +
      card('bi-arrow-up-right-circle', 'red', 'You owe suppliers', App.money(Svc.totalPayables()), 'Total payable', '#t-pay') +
      card('bi-cash-coin', 'green', 'Received this month', App.money(recM), 'From customers') +
      card('bi-send', 'grey', 'Paid out this month', App.money(madeM), 'To suppliers') +
      card(pl.netProfit >= 0 ? 'bi-graph-up-arrow' : 'bi-graph-down-arrow', pl.netProfit >= 0 ? 'green' : 'red', 'Profit this month', App.money(pl.netProfit), pl.netProfit >= 0 ? 'Profit' : 'Loss');
    $('#aCards [href="#t-rec"]').addEventListener('click', e => { e.preventDefault(); showTab('rec'); });
    $('#aCards [href="#t-pay"]').addEventListener('click', e => { e.preventDefault(); showTab('pay'); });
    $('#aOverAccs').innerHTML = '<ul class="list-clean">' + Svc.db().accounts.map(a => '<li class="d-flex justify-content-between align-items-center py-2 border-bottom"><span><i class="bi ' + (a.kind === 'Cash' ? 'bi-cash-stack' : 'bi-bank') + ' me-2 text-primary"></i>' + E(a.name) + (a.status === 'Inactive' ? ' ' + App.badge('Inactive') : '') + '</span><strong class="text-money">' + App.money(Svc.accountBalance(a.id)) + '</strong></li>').join('') + '</ul>';
    // last 6 months
    const labels = [], keys = [], now = new Date();
    for (let k = 5; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); keys.push(d.getFullYear() + '-' + App.pad(d.getMonth() + 1)); labels.push(d.toLocaleString('en-GB', { month: 'short' })); }
    const inn = keys.map(() => 0), out = keys.map(() => 0);
    activePays().forEach(p => { const i = keys.indexOf(p.date.slice(0, 7)); if (i >= 0) (p.type === 'Received' ? inn : out)[i] += p.amount; });
    Svc.db().expenses.forEach(e => { const i = keys.indexOf(e.date.slice(0, 7)); if (i >= 0) out[i] += e.amount; });
    drawChart('over', $('#aChart'), { type: 'bar', data: { labels, datasets: [{ label: 'Money in', data: inn, backgroundColor: App.palette.green, borderRadius: 4 }, { label: 'Money out (payments + expenses)', data: out, backgroundColor: App.palette.navy, borderRadius: 4 }] },
      options: { scales: { y: { ticks: { callback: v => App.compact(v) }, grid: { color: '#eef0f4' } }, x: { grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: c => ' ' + c.dataset.label + ': ' + App.money(c.parsed.y) } } } } });
  }
  function showTab(k) { const b = $('[data-bs-target="#t-' + k + '"]'); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); }

  /* ================= Accounts list + add/edit ================= */
  function accountsList() {
    $('#accList').innerHTML = Svc.db().accounts.map(a => '<div class="col-md-6 col-xl-4"><div class="card-box h-100"><div class="card-body-pad pt-3"><div class="d-flex gap-3 align-items-center"><div class="stat-icon ' + (a.kind === 'Cash' ? 'green' : '') + '"><i class="bi ' + (a.kind === 'Cash' ? 'bi-cash-stack' : 'bi-bank') + '"></i></div><div class="flex-grow-1"><div class="cell-main">' + E(a.name) + '</div><div class="cell-sub">' + E(a.kind) + (a.number ? ' · ' + E(a.number) : '') + '</div></div>' + App.badge(a.status || 'Active') + '</div>' +
      '<div class="stat-label mt-3">Current balance</div><div class="stat-value">' + App.money(Svc.accountBalance(a.id)) + '</div><div class="stat-note">Opening balance: ' + App.money(a.opening) + '</div>' +
      '<div class="d-flex gap-2 mt-3"><button class="btn btn-soft btn-sm" data-ledger="' + E(a.id) + '"><i class="bi bi-journal-text me-1"></i>View ledger</button>' + (Perm.isAdmin() ? '<button class="btn btn-outline-secondary btn-sm" data-edit="' + E(a.id) + '"><i class="bi bi-pencil me-1"></i>Edit</button>' : '') + '</div></div></div></div>').join('');
  }
  $('#accList').addEventListener('click', e => {
    const l = e.target.closest('[data-ledger]'); if (l) { $('#lgAcc').value = l.dataset.ledger; ledger(); showTab('ledger'); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) openAcc(Svc.getAccount(ed.dataset.edit));
  });
  const af = $('#accForm');
  function openAcc(a) { App.fillForm(af, a || { kind: 'Bank', status: 'Active', opening: 0 }); $('#accTitle').textContent = a ? 'Edit Account' : 'Add Account'; App.openModal('accModal'); }
  $('#accAdd').onclick = () => openAcc(null);
  af.onsubmit = e => {
    e.preventDefault(); if (!App.validate(af)) return;
    try { const r = Svc.saveAccount(App.formData(af), Svc.currentUser().name); App.closeModal('accModal'); App.toast('Account "' + r.name + '" saved.'); refreshAll(); } catch (err) { App.toast(err.message, 'error'); }
  };

  /* ================= Receivables / payables ================= */
  function partyRows(type) {
    const cust = type === 'customer', list = cust ? Svc.db().customers : Svc.db().suppliers;
    return list.map(p => {
      const bal = Svc.partyOutstanding(type, p.id), invs = Svc.invoices({ type: cust ? 'sales' : 'purchase', status: 'Submitted', partyId: p.id });
      const open = invs.filter(i => Svc.invoiceBalance(i) > 0.5).sort((a, b) => a.date.localeCompare(b.date));
      const age = open.length ? Math.max(0, Math.round((new Date(today + 'T12:00:00') - new Date(open[0].date + 'T12:00:00')) / 864e5)) : 0;
      return { id: p.id, p, name: p.name, business: p.business || '', invoiced: Svc.sum(invs, i => Svc.calcInvoice(i).grand), balance: bal, limit: p.creditLimit || 0, age, openCount: open.length };
    }).filter(r => r.balance > 0.5);
  }
  function partyTable(type, host, search, exportBtn) {
    const cust = type === 'customer';
    const T = new App.DataTable({
      el: host, data: () => partyRows(type), search, defaultSort: { key: 'balance', dir: 'desc' }, searchText: r => r.name + ' ' + r.business,
      emptyIcon: 'bi-check2-circle', emptyTitle: cust ? 'No customer owes you money' : 'You do not owe any supplier', emptyText: 'Everything is paid.',
      onAction: (a, r) => { if (a === 'pay') PaymentModal.open({ partyType: type, partyId: r.id }, refreshAll); },
      columns: [
        { key: 'name', label: cust ? 'Customer' : 'Supplier', render: r => '<a class="link-strong" href="' + (cust ? 'customer-details.html' : 'supplier-details.html') + '?id=' + E(r.id) + '">' + E(r.name) + '</a>' + (r.business ? '<div class="cell-sub">' + E(r.business) + '</div>' : '') },
        { key: 'invoiced', label: 'Total invoiced', align: 'end', render: r => App.money(r.invoiced) },
        { key: 'balance', label: cust ? 'Owes you' : 'You owe', align: 'end', render: r => '<span class="text-money fw-semibold text-danger">' + App.money(r.balance) + '</span>' },
        cust ? { key: 'limit', label: 'Credit limit', align: 'end', render: r => r.limit ? App.money(r.limit) + (r.balance > r.limit ? ' <span class="status s-red"><i class="bi bi-exclamation-triangle-fill"></i>Over limit</span>' : '') : '<span class="text-muted">—</span>' } : null,
        { key: 'openCount', label: 'Unpaid invoices', align: 'end', render: r => r.openCount },
        { key: 'age', label: 'Oldest unpaid', render: r => r.openCount ? (r.age + ' days ' + (r.age > 30 ? App.badge('Overdue') : '')) : '<span class="text-muted">—</span>' },
        { label: 'Action', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => '<button class="btn btn-sm btn-primary" data-act="pay" data-id="' + E(r.id) + '"' + (canAdd ? '' : ' disabled title="You do not have permission to record payments"') + '><i class="bi bi-cash-coin me-1"></i>Record payment</button>' }
      ].filter(Boolean)
    });
    $(exportBtn).onclick = () => T.exportCSV(cust ? 'customer-receivables' : 'supplier-payables');
    return T;
  }

  /* ================= Payments received / made ================= */
  function payRows(type) {
    return Svc.db().payments.filter(p => p.type === type).map(p => ({ id: p.id, p, date: p.date, at: p.at || p.date, account: accName(p.accountId), kind: p.kind, invoice: p.invoiceId || '', party: Svc.partyName(p.partyType, p.partyId), amount: p.amount, method: p.method, details: Svc.payDetails(p), by: p.createdBy, status: p.reversed ? 'Reversed' : 'Posted' }));
  }
  function payTable(host, type) {
    const got = type === 'Received';
    host.innerHTML = '<div class="table-toolbar"><div class="search-box"><i class="bi bi-search"></i><input class="form-control" type="search" placeholder="Search ID, name or invoice…" aria-label="Search payments"></div>' +
      '<select class="form-select" aria-label="Account"><option value="">All accounts</option>' + Svc.db().accounts.map(a => '<option value="' + a.id + '">' + E(a.name) + '</option>').join('') + '</select>' +
      '<select class="form-select" aria-label="Payment method"><option value="">Any method</option>' + Svc.db().settings.paymentMethods.map(m => '<option>' + E(m) + '</option>').join('') + '</select>' +
      '<label class="small text-muted mb-0">From</label><input type="date" class="form-control" style="min-width:140px" aria-label="From date"><label class="small text-muted mb-0">To</label><input type="date" class="form-control" style="min-width:140px" aria-label="To date">' +
      '<button class="btn btn-outline-secondary ms-auto" data-x type="button"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Export to Excel</button></div><div class="px-3 pt-3 row g-2" data-sum></div><div></div>';
    const sels = host.querySelectorAll('select'), dates = host.querySelectorAll('input[type=date]');
    const T = new App.DataTable({
      el: host.lastElementChild, data: () => payRows(type), search: host.querySelector('input[type=search]'), defaultSort: { key: 'at', dir: 'desc' }, searchText: r => r.id + ' ' + r.party + ' ' + r.invoice + ' ' + r.account + ' ' + r.by,
      filters: [{ el: sels[0], test: (r, v) => r.p.accountId === v }, { el: sels[1], test: (r, v) => r.method === v }, { el: dates[0], test: (r, v) => r.date >= v }, { el: dates[1], test: (r, v) => r.date <= v }],
      emptyIcon: 'bi-cash-coin', emptyTitle: 'No payments yet', emptyText: 'Payments appear here after you record them.', rowClass: r => r.status === 'Reversed' ? 'text-muted' : '',
      onRender: rows => { const live = rows.filter(r => r.status !== 'Reversed'); host.querySelector('[data-sum]').innerHTML = mini(got ? 'Total received (shown)' : 'Total paid (shown)', App.money(Svc.sum(live, r => r.amount)), got ? 'text-success' : '') + mini('Number of payments', live.length); },
      columns: [
        { key: 'id', label: 'Transaction ID', render: r => '<span class="link-strong">' + E(r.id) + '</span>' },
        { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true },
        { key: 'party', label: got ? 'Received from' : 'Paid to', render: r => '<div class="cell-main">' + E(r.party) + '</div><div class="cell-sub">' + E(r.kind) + '</div>' },
        { key: 'account', label: 'Account' },
        { key: 'invoice', label: 'Related invoice', render: r => r.invoice ? '<a href="invoice-details.html?id=' + encodeURIComponent(r.invoice) + '">' + E(r.invoice) + '</a>' : '<span class="text-muted">On account</span>' },
        { key: 'amount', label: 'Amount', align: 'end', render: r => '<strong class="text-money ' + (got ? 'text-success' : '') + '">' + App.money(r.amount) + '</strong>' },
        { key: 'method', label: 'Method' }, { key: 'details', label: 'Cheque / bank details' }, { key: 'by', label: 'Created by', cls: 'text-muted' },
        { key: 'status', label: 'Status', render: r => App.badge(r.status) }
      ]
    });
    host.querySelector('[data-x]').onclick = () => T.exportCSV(got ? 'payments-received' : 'payments-made');
    return T;
  }

  /* ================= Account ledger ================= */
  const lg = { acc: $('#lgAcc'), from: $('#lgFrom'), to: $('#lgTo') };
  App.fillSelect(lg.acc, Svc.db().accounts.map(a => ({ value: a.id, label: a.name })));
  function ledgerRows() {
    const all = Svc.accountLedger(lg.acc.value); if (!all.length) return { rows: [], open: 0, close: 0, inn: 0, out: 0 };
    const f = lg.from.value, t = lg.to.value; let open = 0;
    if (f) { const before = all.filter(r => r.date && r.date < f || !r.date); open = before.length ? before[before.length - 1].balance : 0; }
    const rows = all.filter(r => r.date && (!f || r.date >= f) && (!t || r.date <= t) || (!f && !t && !r.date));
    let bal = f ? open : 0; const out = rows.map((r, i) => { bal = Svc.round2(bal + r.in - r.out); return Object.assign({ id: i }, r, { balance: bal }); });
    return { rows: out, open: f ? open : (all[0] ? all[0].in : 0), close: out.length ? out[out.length - 1].balance : open, inn: Svc.sum(out.filter(r => r.date), r => r.in), out: Svc.sum(out, r => r.out) };
  }
  let lgTable;
  function ledger() {
    const d = ledgerRows();
    $('#lgSum').innerHTML = mini('Opening balance', App.money(d.open)) + mini('Money in', App.money(d.inn), 'text-success') + mini('Money out', App.money(d.out), 'text-danger') + mini('Closing balance', App.money(d.close));
    if (!lgTable) lgTable = new App.DataTable({
      el: '#lgTable', data: () => ledgerRows().rows, pageSize: 15, emptyIcon: 'bi-journal', emptyTitle: 'No entries', emptyText: 'Nothing was recorded in this account for these dates.',
      columns: [
        { key: 'date', label: 'Date', noSort: true, render: r => r.date ? App.date(r.date) : '—', nowrap: true }, { key: 'ref', label: 'Reference', noSort: true, render: r => E(r.ref || '') },
        { key: 'desc', label: 'Details', noSort: true, render: r => E(r.desc) },
        { key: 'in', label: 'Money in', noSort: true, align: 'end', render: r => r.in ? '<span class="text-success">' + App.money(r.in) + '</span>' : '' },
        { key: 'out', label: 'Money out', noSort: true, align: 'end', render: r => r.out ? '<span class="text-danger">' + App.money(r.out) + '</span>' : '' },
        { key: 'balance', label: 'Balance', noSort: true, align: 'end', render: r => '<strong class="text-money">' + App.money(r.balance) + '</strong>' }
      ]
    }); else lgTable.refresh();
  }
  [lg.acc, lg.from, lg.to].forEach(e => e.addEventListener('change', ledger));
  $('#lgClear').onclick = () => { lg.from.value = ''; lg.to.value = ''; ledger(); };
  $('#lgExport').onclick = () => lgTable.exportCSV('ledger-' + accName(lg.acc.value).replace(/\W+/g, '-'));

  /* ================= Cashbook / bank book ================= */
  const cb = { from: $('#cbFrom'), to: $('#cbTo') }; cb.from.value = mStart; cb.to.value = today;
  const bookKind = () => $('input[name=bk]:checked').value;
  function bookData() {
    const kind = bookKind(), f = cb.from.value, t = cb.to.value; let open = 0; const lines = [];
    Svc.db().accounts.filter(a => a.kind === kind).forEach(a => {
      const l = Svc.accountLedger(a.id);
      l.forEach(r => { if (!r.date || (f && r.date < f)) open += r.in - r.out; else if (!t || r.date <= t) lines.push(Object.assign({ acc: a.name }, r)); });
    });
    lines.sort((x, y) => x.date.localeCompare(y.date));
    let bal = open; const rows = lines.map((r, i) => { bal = Svc.round2(bal + r.in - r.out); return Object.assign({}, r, { id: i, balance: bal }); });
    return { rows, open: Svc.round2(open), close: Svc.round2(bal), inn: Svc.sum(rows, r => r.in), out: Svc.sum(rows, r => r.out) };
  }
  let cbTable;
  function book() {
    const d = bookData(), kind = bookKind();
    $('#cbSum').innerHTML = mini('Opening balance', App.money(d.open)) + mini('Total in', App.money(d.inn), 'text-success') + mini('Total out', App.money(d.out), 'text-danger') + mini('Closing balance', App.money(d.close));
    if (!cbTable) cbTable = new App.DataTable({
      el: '#cbTable', data: () => bookData().rows, pageSize: 15, emptyIcon: 'bi-book', emptyTitle: 'No entries', emptyText: 'Nothing was recorded for these dates.',
      columns: [
        { key: 'date', label: 'Date', noSort: true, render: r => App.date(r.date), nowrap: true }, { key: 'acc', label: 'Account', noSort: true }, { key: 'desc', label: 'Details', noSort: true, render: r => E(r.desc) },
        { key: 'in', label: 'In', noSort: true, align: 'end', render: r => r.in ? '<span class="text-success">' + App.money(r.in) + '</span>' : '' },
        { key: 'out', label: 'Out', noSort: true, align: 'end', render: r => r.out ? '<span class="text-danger">' + App.money(r.out) + '</span>' : '' },
        { key: 'balance', label: 'Balance', noSort: true, align: 'end', render: r => '<strong class="text-money">' + App.money(r.balance) + '</strong>' }
      ]
    }); else cbTable.refresh();
  }
  [cb.from, cb.to].forEach(e => e.addEventListener('change', book));
  document.querySelectorAll('input[name=bk]').forEach(r => r.addEventListener('change', book));
  $('#cbExport').onclick = () => cbTable.exportCSV(bookKind().toLowerCase() + 'book');

  /* ================= Profit & Loss ================= */
  const pl = { preset: $('#plPreset'), from: $('#plFrom'), to: $('#plTo') };
  function setPreset() {
    const v = pl.preset.value, n = new Date(), y = n.getFullYear(), m = n.getMonth(), iso = d => Svc.dstr(d);
    if (v === 'month') { pl.from.value = iso(new Date(y, m, 1)); pl.to.value = today; }
    else if (v === 'last') { pl.from.value = iso(new Date(y, m - 1, 1)); pl.to.value = iso(new Date(y, m, 0)); }
    else if (v === 'year') { pl.from.value = y + '-01-01'; pl.to.value = today; }
    else if (v === 'all') { pl.from.value = ''; pl.to.value = ''; }
    renderPL();
  }
  let plData;
  function renderPL() {
    const d = plData = Svc.profitLoss(pl.from.value || '', pl.to.value || ''), row = (l, v, cls, sub) => '<tr class="' + (cls || '') + '"><td>' + (sub ? '<span class="ps-3 text-muted">' + l + '</span>' : l) + '</td><td class="text-end text-money">' + v + '</td></tr>';
    const cats = Object.keys(d.expenseByCategory).sort((a, b) => d.expenseByCategory[b] - d.expenseByCategory[a]);
    $('#plBody').innerHTML = '<p class="text-muted small">' + (pl.from.value || pl.to.value ? 'From ' + (pl.from.value ? App.date(pl.from.value) : 'the beginning') + ' to ' + (pl.to.value ? App.date(pl.to.value) : 'today') : 'All time') + ' · ' + d.salesCount + ' submitted sales invoices</p>' +
      '<table class="table table-sm align-middle mb-0"><tbody>' + row('Sales (after discounts, without tax)', App.money(d.revenue)) + row('Cost of goods sold', '− ' + App.money(d.cogs)) + row('Gross profit', App.money(d.grossProfit), 'fw-bold table-light') +
      row('Running expenses', '− ' + App.money(d.expenses), 'fw-semibold') + cats.map(c => row(E(c), App.money(d.expenseByCategory[c]), '', true)).join('') +
      (d.damageLoss ? row('Damaged / expired goods loss (at cost)', '− ' + App.money(d.damageLoss), 'fw-semibold') : '') +
      row(d.netProfit >= 0 ? 'Net profit' : 'Net loss', '<span class="' + (d.netProfit >= 0 ? 'text-success' : 'text-danger') + '">' + App.money(d.netProfit) + '</span>', 'fw-bold fs-6 border-top border-2') + '</tbody></table>' +
      '<p class="small text-muted mt-3 mb-0">Cost of goods is estimated from each product\'s purchase price. This is a management summary, not a tax statement.</p>';
    drawChart('pl', $('#plChart'), { type: 'bar', data: { labels: ['Sales', 'Cost of goods', 'Gross profit', 'Expenses', 'Net profit'], datasets: [{ data: [d.revenue, d.cogs, d.grossProfit, d.expenses, d.netProfit], backgroundColor: [App.palette.blue, App.palette.grey, App.palette.navy, App.palette.amber, d.netProfit >= 0 ? App.palette.green : App.palette.red], borderRadius: 4 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + App.money(c.parsed.y) } } }, scales: { y: { ticks: { callback: v => App.compact(v) }, grid: { color: '#eef0f4' } }, x: { grid: { display: false } } } } });
  }
  pl.preset.addEventListener('change', setPreset);
  [pl.from, pl.to].forEach(e => e.addEventListener('change', () => { pl.preset.value = 'custom'; renderPL(); }));
  $('#plPrint').onclick = () => { renderPL(); const co = Svc.db().settings.company; App.printHtml('<div style="padding:24px;font-family:Segoe UI,Arial,sans-serif"><h2 style="margin:0">' + E(co.name) + '</h2><h3>Profit &amp; Loss</h3>' + $('#plBody').innerHTML + '<p style="margin-top:20px;color:#666;font-size:12px">Printed on ' + App.date(today) + '</p></div>', { title: 'Profit and Loss' }); };

  /* ================= Quick payment buttons ================= */
  const who = $('#whoInput'); let whoType = 'customer';
  const whoCombo = App.combo(who, { items: () => (whoType === 'customer' ? Svc.db().customers : Svc.db().suppliers).map(p => ({ id: p.id, label: p.name, sub: p.business || p.city, right: App.money(Math.max(0, Svc.partyOutstanding(whoType, p.id))), keywords: p.phone })) });
  function askWho(type) {
    whoType = type; whoCombo.clear(); $('#whoTitle').textContent = type === 'customer' ? 'Record Payment Received' : 'Record Payment Made';
    $('#whoLabel').textContent = type === 'customer' ? 'Which customer paid you?' : 'Which supplier did you pay?'; who.placeholder = type === 'customer' ? 'Type the customer name…' : 'Type the supplier name…';
    App.openModal('whoModal'); $('#whoModal').addEventListener('shown.bs.modal', () => who.focus(), { once: true });
  }
  $('#qaRecv').onclick = () => askWho('customer'); $('#qaMade').onclick = () => askWho('supplier');
  $('#whoForm').onsubmit = e => {
    e.preventDefault(); if (!whoCombo.get()) { App.setInvalid(who, 'Please choose a name from the list.'); who.focus(); return; }
    const id = whoCombo.get(), m = $('#whoModal'); m.addEventListener('hidden.bs.modal', () => PaymentModal.open({ partyType: whoType, partyId: id }, refreshAll), { once: true }); App.closeModal(m);
  };

  /* ================= wiring ================= */
  const recT = partyTable('customer', '#rcTable', '#rcSearch', '#rcExport'), payT = partyTable('supplier', '#pyTable', '#pySearch', '#pyExport');
  const inT = payTable($('#inBox'), 'Received'), outT = payTable($('#outBox'), 'Made');
  function refreshAll() { overview(); accountsList(); recT.refresh(); payT.refresh(); inT.refresh(); outT.refresh(); ledger(); book(); renderPL(); }
  accountsList(); overview(); ledger(); book(); setPreset();
  document.querySelector('[data-bs-target="#t-pl"]').addEventListener('shown.bs.tab', renderPL);
  document.querySelector('[data-bs-target="#t-over"]').addEventListener('shown.bs.tab', overview);
  if (!Perm.isAdmin()) $('#accAdd').hidden = true;
  App.tabsFromHash();
});
