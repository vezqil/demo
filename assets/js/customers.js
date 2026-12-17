/* Customers list. Add / Edit uses the shared PartyModal. Row click opens the customer page. */
App.ready(function () {
  const E = App.esc, $ = App.$;
  const rows = () => Svc.db().customers.map(c => { const out = Svc.partyOutstanding('customer', c.id); return { id: c.id, c, out, over: c.creditLimit > 0 && out > c.creditLimit }; });
  function cards() {
    const r = rows(), total = Svc.sum(r, x => Math.max(0, x.out)), n = r.filter(x => x.out > 0.5).length, over = r.filter(x => x.over).length;
    const c = (i, tone, l, v, n2) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n2 + '</div></div></div></div>';
    $('#cCards').innerHTML = c('bi-people', '', 'Total customers', r.length, r.filter(x => x.c.type === 'Hospital').length + ' hospitals') + c('bi-cash-stack', 'amber', 'Total receivable', App.money(total), 'Money customers owe you') + c('bi-person-exclamation', 'amber', 'Customers with balance', n, 'Have unpaid invoices') + c('bi-exclamation-octagon', over ? 'red' : 'green', 'Over credit limit', over, over ? 'Needs follow-up' : 'All within limit');
  }
  const T = new App.DataTable({
    el: '#cTable', data: rows, search: '#cSearch', defaultSort: { key: 'name', dir: 'asc' }, searchText: r => [r.c.name, r.c.business, r.c.phone, r.c.city, r.c.type, r.id].join(' '),
    filters: [{ el: '#cType', test: (r, v) => r.c.type === v }, { el: '#cBal', test: (r, v) => v === 'owes' ? r.out > 0.5 : v === 'clear' ? r.out <= 0.5 : r.over }],
    onRowClick: r => { location.href = 'customer-details.html?id=' + r.id; }, emptyIcon: 'bi-people', emptyTitle: 'No customers yet', emptyText: 'Press “Add New Customer”.',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'name', label: 'Customer', value: r => r.c.name, render: r => '<div class="cell-flex"><div class="avatar" style="width:36px;height:36px;flex-basis:36px;font-size:.78rem" aria-hidden="true">' + E(App.initials(r.c.name)) + '</div><div><div class="cell-main">' + E(r.c.name) + '</div><div class="cell-sub">' + E(r.c.business || '—') + '</div></div></div>' },
      { key: 'type', label: 'Type', value: r => r.c.type, render: r => E(r.c.type) }, { key: 'phone', label: 'Phone', value: r => r.c.phone, render: r => E(r.c.phone) + (r.c.email ? '<div class="cell-sub">' + E(r.c.email) + '</div>' : '') }, { key: 'city', label: 'City', value: r => r.c.city, render: r => E(r.c.city) },
      { key: 'out', label: 'Owes you', align: 'end', render: r => '<span class="text-money ' + (r.out > 0.5 ? 'fw-semibold ' : 'text-muted') + (r.over ? 'text-danger' : '') + '">' + App.money(Math.max(0, r.out)) + '</span>' + (r.over ? '<div class="cell-sub text-danger"><i class="bi bi-exclamation-triangle-fill"></i> Over limit</div>' : '') },
      { key: 'limit', label: 'Credit limit', value: r => r.c.creditLimit, align: 'end', render: r => r.c.creditLimit ? '<span class="text-money">' + App.money(r.c.creditLimit) + '</span>' : '<span class="text-muted">—</span>' },
      { key: 'status', label: 'Status', value: r => r.c.status, render: r => App.badge(r.c.status || 'Active') },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'Open customer') + (Perm.can('customers', 'edit') ? ' ' + App.iconBtn('edit', r.id, 'bi-pencil', 'Edit customer', 'btn-soft') : '') }
    ],
    onAction: (a, r) => { if (a === 'view') location.href = 'customer-details.html?id=' + r.id; else PartyModal.open('customer', r.c, () => { cards(); T.refresh(); }); }
  });
  $('#cAdd').onclick = () => PartyModal.open('customer', null, () => { cards(); T.refresh(); });
  $('#cExport').onclick = () => T.exportCSV('customers');
  cards();
});
