/* Dashboard: simple summary cards, quick actions, charts and short lists.
   Operators see a simpler page: only what their permissions allow, no money totals. */
App.ready(function () {
  'use strict';
  const E = App.esc, $ = App.$, P = Perm.can, u = Svc.currentUser(), today = Svc.todayStr();
  const fin = P('accounts', 'view'), isAdmin = Perm.isAdmin();
  const db = Svc.db(), P_ = App.palette;
  const hr = new Date().getHours();
  $('#dHello').textContent = (hr < 12 ? 'Good morning, ' : hr < 17 ? 'Good afternoon, ' : 'Good evening, ') + u.name.split(' ')[0];
  $('#dSub').textContent = isAdmin ? 'Here is how your business is doing today.' : 'Pick what you want to do below. Everything you need is here.';

  /* ---- alerts ---- */
  const low = Svc.lowStockProducts();
  const mine = db.invoices.filter(i => i.status === 'Changes Requested' && (isAdmin || i.createdBy === u.name));
  let al = '';
  mine.forEach(i => { al += '<div class="help-strip warn"><i class="bi bi-arrow-counterclockwise"></i><div><strong>' + E(i.number) + ' needs changes.</strong> <a class="fw-semibold" href="pages/invoice-create.html?type=' + i.type + '&id=' + encodeURIComponent(i.id) + '">Open and fix →</a></div></div>'; });
  if (low.length && P('inventory', 'view')) al += '<div class="help-strip danger" role="status"><i class="bi bi-exclamation-triangle-fill"></i><div><strong>' + low.length + ' product' + (low.length > 1 ? 's are' : ' is') + ' low or out of stock.</strong> <a class="fw-semibold" href="pages/inventory.html?filter=low">See which →</a></div></div>';
  $('#dAlerts').innerHTML = al;

  /* ---- quick actions ---- */
  const q = (perm, href, icon, text) => '<a class="quick-btn" data-perm="' + perm + '" href="' + href + '"><i class="bi ' + icon + '"></i>' + text + '</a>';
  $('#dQuick').innerHTML = q('sales:create', 'pages/invoice-create.html?type=sales', 'bi-cart-plus', 'New Sales Invoice') + q('purchases:create', 'pages/invoice-create.html?type=purchase', 'bi-bag-plus', 'New Purchase Invoice') +
    q('inventory:create', 'pages/inventory.html', 'bi-plus-slash-minus', 'Add / Remove Stock') + q('products:create', 'pages/products.html', 'bi-box-seam', 'Add Product') +
    q('inventory:view', 'pages/inventory.html?filter=low', 'bi-exclamation-triangle', 'Check Low Stock') +
    q('accounts:view', 'pages/accounts.html', 'bi-cash-coin', 'Record Payment') + q('expenses:create', 'pages/expenses.html', 'bi-wallet2', 'Add Expense');

  /* ---- pending orders: count, what is due soon, and a link to the full list ---- */
  const poKinds = [P('sales', 'view') ? 'sales' : '', P('purchases', 'view') ? 'purchase' : ''].filter(Boolean);
  if (poKinds.length) {
    const po = Svc.pendingOrders(poKinds), n = po.length, by = k => po.filter(x => x.urgency === k).length;
    const late = by('overdue'), dToday = by('today'), dTom = by('tomorrow'), urgent = late + dToday + dTom;
    const nS = po.filter(x => x.order.kind === 'sales').length, nP = n - nS;
    const chip = (num, text, tone) => num ? '<span class="due-chip ' + tone + '"><strong>' + num + '</strong> ' + text + '</span>' : '';
    const split = [poKinds.includes('sales') ? App.num(nS) + ' sales' : '', poKinds.includes('purchase') ? App.num(nP) + ' purchase' : ''].filter(Boolean).join(' · ');
    const dp = $('#dPending'); dp.hidden = false;
    dp.innerHTML = '<a class="card-box pending-banner' + (urgent ? ' has-urgent' : '') + '" href="pages/pending-orders.html" aria-label="Pending orders: ' + n + '. Open the list.">' +
      '<div class="pb-main"><div class="stat-icon ' + (late ? 'red' : urgent ? 'amber' : '') + '"><i class="bi bi-hourglass-split"></i></div>' +
      '<div class="min-w-0"><div class="stat-label">Pending Orders</div><div class="pb-count">' + App.num(n) + '</div><div class="stat-note">' + (n ? split : 'Nothing waiting right now') + '</div></div></div>' +
      '<div class="pb-chips">' + (urgent ? chip(late, 'overdue', 'red') + chip(dToday, 'due today', 'amber') + chip(dTom, 'due tomorrow', 'amber') : (n ? '<span class="text-muted small"><i class="bi bi-check-circle text-success me-1"></i>Nothing due today or tomorrow</span>' : '')) + '</div>' +
      '<span class="pb-go">See pending orders <i class="bi bi-arrow-right"></i></span></a>';
  }

  /* ---- numbers ---- */
  const mv = db.movements.filter(m => m.date === today);
  const inQ = Svc.sum(mv.filter(m => m.dir === 'in'), m => m.qty), outQ = Svc.sum(mv.filter(m => m.dir === 'out'), m => m.qty);
  const totalStock = Svc.sum(db.products, p => Math.max(0, Svc.stockOf(p.id)));
  const tSales = Svc.invoices({ type: 'sales', status: 'Submitted', from: today, to: today }), tBuy = Svc.invoices({ type: 'purchase', status: 'Submitted', from: today, to: today });
  const month = Svc.monthlySeries(1)[0];
  const mr = n => App.money(Math.round(Svc.num(n)));
  const inv_ = n => App.num(n) + (n === 1 ? ' invoice' : ' invoices');
  const card = (icon, tone, label, value, note, href, perm) => '<div class="col" ' + (perm ? 'data-perm="' + perm + '"' : '') + '><a class="card-box stat-card" href="' + href + '"><div class="stat-icon ' + tone + '"><i class="bi ' + icon + '"></i></div><div class="min-w-0"><div class="stat-label">' + label + '</div><div class="stat-value">' + value + '</div><div class="stat-note">' + note + '</div></div></a></div>';
  let c = '';
  c += card('bi-box-seam', '', 'Total Products', App.num(db.products.filter(p => p.status === 'Active').length), 'Active items', 'pages/products.html', 'products:view');
  c += card('bi-boxes', 'grey', 'Total Stock', App.num(totalStock), 'Units on hand', 'pages/inventory.html', 'inventory:view');
  c += card('bi-box-arrow-in-down', 'green', 'Stock In Today', App.num(inQ), 'Units received', 'pages/inventory.html#t-in', 'inventory:view');
  c += card('bi-box-arrow-up', 'amber', 'Stock Out Today', App.num(outQ), 'Units sent out', 'pages/inventory.html#t-out', 'inventory:view');
  c += card('bi-exclamation-triangle', low.length ? 'red' : 'green', 'Low Stock', App.num(low.length), low.length ? 'Need to reorder' : 'All stock is fine', 'pages/inventory.html?filter=low', 'inventory:view');
  c += card('bi-cart-check', '', "Today's Sales", fin ? mr(Svc.sumGrand(tSales)) : inv_(tSales.length), fin ? inv_(tSales.length) : 'Submitted today', 'pages/sales.html', 'sales:view');
  c += card('bi-bag-plus', 'grey', "Today's Purchases", fin ? mr(Svc.sumGrand(tBuy)) : inv_(tBuy.length), fin ? inv_(tBuy.length) : 'Submitted today', 'pages/purchases.html', 'purchases:view');
  if (fin) {
    c += card('bi-arrow-down-left-circle', 'green', 'Total Receivables', mr(Svc.totalReceivables()), 'Customers owe you', 'pages/accounts.html#receivables');
    c += card('bi-arrow-up-right-circle', 'red', 'Total Payables', mr(Svc.totalPayables()), 'You owe suppliers', 'pages/accounts.html#payables');
    c += card('bi-graph-up-arrow', '', 'Monthly Revenue', mr(month.revenue), 'This month', 'pages/reports.html');
  }
  $('#dCards').innerHTML = c;

  /* ---- lists ---- */
  const inv = (type) => Svc.invoices({ type, status: 'Submitted' }).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
  const invRows = (list) => list.length ? '<ul class="list-clean">' + list.map(i => { const p = Svc.invoiceParty(i) || {}; return '<li><div class="flex-grow-1 min-w-0"><a class="link-strong" href="pages/invoice-details.html?id=' + encodeURIComponent(i.id) + '">' + E(i.number) + '</a><div class="small text-muted text-truncate">' + E(p.name || '—') + ' · ' + App.date(i.date) + '</div></div><div class="text-end"><div class="text-money fw-semibold">' + App.money(Svc.calcInvoice(i).grand) + '</div>' + App.badge(Svc.paymentStatus(i)) + '</div></li>'; }).join('') + '</ul>' : '<div class="empty-state py-4"><i class="bi bi-inbox"></i>Nothing here yet.</div>';
  const box = (cols, title, link, body, perm) => '<div class="' + cols + '" ' + (perm ? 'data-perm="' + perm + '"' : '') + '><div class="card-box h-100"><div class="card-head"><h2>' + title + '</h2>' + (link ? '<a class="small fw-semibold" href="' + link[0] + '">' + link[1] + ' →</a>' : '') + '</div><div class="card-body-pad">' + body + '</div></div></div>';
  let L = '';
  L += box('col-xl-6', 'Recent Sales', ['pages/sales.html', 'All sales'], invRows(inv('sales')), 'sales:view');
  L += box('col-xl-6', 'Recent Purchases', ['pages/purchases.html', 'All purchases'], invRows(inv('purchase')), 'purchases:view');
  const lowRows = low.slice().sort((a, b) => Svc.stockOf(a.id) - Svc.stockOf(b.id)).slice(0, 7);
  L += box('col-xl-6', 'Low Stock Alerts', ['pages/inventory.html?filter=low', 'See all (' + low.length + ')'], lowRows.length ? '<ul class="list-clean">' + lowRows.map(p => '<li><div class="flex-grow-1 min-w-0"><div class="cell-main text-truncate">' + E(p.name) + '</div><div class="small text-muted">' + E(p.sku) + ' · minimum ' + App.num(p.minStock) + ' ' + E(p.unit) + '</div></div><div class="text-end"><strong>' + App.num(Svc.stockOf(p.id)) + ' ' + E(p.unit) + '</strong><div>' + App.badge(Svc.stockStatus(p)) + '</div></div></li>').join('') + '</ul>' : '<div class="empty-state py-4"><i class="bi bi-check-circle text-success"></i>All products have enough stock.</div>', 'inventory:view');
  const top = Svc.topSelling(30, 6), maxA = Math.max(1, ...top.map(t => t.amount));
  L += box('col-xl-6', 'Top Selling Products (30 days)', ['pages/reports.html', 'Reports'], top.length ? '<ul class="list-clean">' + top.map((t, i) => '<li><span class="text-muted fw-semibold" style="width:18px">' + (i + 1) + '</span><div class="flex-grow-1 min-w-0"><div class="cell-main text-truncate">' + E(Svc.productName(t.productId)) + '</div><div class="progress-thin mt-1"><span style="width:' + Math.round(t.amount / maxA * 100) + '%"></span></div></div><div class="text-end"><strong>' + App.num(t.qty) + '</strong> sold' + (fin ? '<div class="small text-muted">' + App.money(t.amount) + '</div>' : '') + '</div></li>').join('') + '</ul>' : '<div class="empty-state py-4"><i class="bi bi-inbox"></i>No sales yet.</div>', 'sales:view');
  if (isAdmin) {
    const logs = db.logs.slice(0, 8);
    L += box('col-xl-6', 'Recent Business Activities', ['pages/activity-logs.html', 'All activity'], '<ul class="list-clean">' + logs.map(l => '<li><div class="flex-grow-1 min-w-0"><div class="cell-main">' + E(l.action) + (l.recordId ? ' <span class="text-muted fw-normal">· ' + E(l.recordId) + '</span>' : '') + '</div><div class="small text-muted">' + E(l.user) + ' · ' + App.dateTime(l.at) + '</div></div></li>').join('') + '</ul>');
  }
  $('#dLists').innerHTML = L;

  /* ---- charts (money charts: finance users only) ---- */
  if (fin && window.Chart) {
    $('#dCharts').hidden = false;
    const ms = Svc.monthlySeries(6), labels = ms.map(m => m.label), tick = v => App.compact(v);
    const fmtTip = ctx => ' ' + ctx.dataset.label + ': ' + App.money(ctx.parsed.y);
    new Chart($('#chSP'), { type: 'bar', data: { labels, datasets: [{ label: 'Sales', data: ms.map(m => m.sales), backgroundColor: P_.blue, borderRadius: 4 }, { label: 'Purchases', data: ms.map(m => m.purchases), backgroundColor: P_.navy, borderRadius: 4, borderColor: P_.navy }] }, options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: fmtTip } } }, scales: { y: { ticks: { callback: tick }, grid: { color: '#eceff4' } }, x: { grid: { display: false } } } } });
    $('#chSPtxt').textContent = 'This month: sales ' + App.money(ms[5].sales) + ', purchases ' + App.money(ms[5].purchases) + '.';
    new Chart($('#chRev'), { type: 'line', data: { labels, datasets: [{ label: 'Revenue', data: ms.map(m => m.revenue), borderColor: P_.blue, backgroundColor: 'rgba(196,107,69,.12)', fill: true, tension: .3, pointRadius: 4, pointStyle: 'rectRot' }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: fmtTip } } }, scales: { y: { ticks: { callback: tick }, grid: { color: '#eceff4' } }, x: { grid: { display: false } } } } });
    $('#chRevtxt').textContent = 'Revenue this month: ' + App.money(ms[5].revenue) + '; last month: ' + App.money(ms[4].revenue) + '.';
    const dm = Svc.dailyMovement(14);
    new Chart($('#chMv'), { type: 'line', data: { labels: dm.map(d => d.label), datasets: [{ label: 'Stock In', data: dm.map(d => d.in), borderColor: P_.green, backgroundColor: P_.green, tension: .3, pointStyle: 'circle', pointRadius: 3 }, { label: 'Stock Out', data: dm.map(d => d.out), borderColor: P_.amber, backgroundColor: P_.amber, borderDash: [6, 4], tension: .3, pointStyle: 'triangle', pointRadius: 4 }] }, options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { grid: { color: '#eceff4' }, beginAtZero: true }, x: { grid: { display: false } } } } });
    $('#chMvtxt').textContent = 'Last 14 days: ' + App.num(Svc.sum(dm, d => d.in)) + ' units in, ' + App.num(Svc.sum(dm, d => d.out)) + ' units out.';
    const cat = Svc.categoryStockValue(), cols = [P_.navy, P_.blue, P_.sky, P_.teal, P_.amber, P_.grey];
    new Chart($('#chCat'), { type: 'doughnut', data: { labels: cat.map(x => x.category), datasets: [{ data: cat.map(x => x.value), backgroundColor: cols, borderColor: '#fff', borderWidth: 2 }] }, options: { cutout: '58%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => ' ' + ctx.label + ': ' + App.money(ctx.parsed) } } } } });
    $('#chCattxt').textContent = cat.length ? 'Largest stock value: ' + cat[0].category + ' (' + App.money(cat[0].value) + ').' : '';
  }
});
