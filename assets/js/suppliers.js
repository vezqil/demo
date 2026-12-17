/* Suppliers list. Add / Edit uses the shared PartyModal. Row click opens the supplier page. */
App.ready(function () {
  const E = App.esc, $ = App.$;
  const rows = () => Svc.db().suppliers.map(s => ({ id: s.id, s, out: Svc.partyOutstanding('supplier', s.id) }));
  function cards() {
    const r = rows(), total = Svc.sum(r, x => Math.max(0, x.out));
    const c = (i, tone, l, v, n2) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n2 + '</div></div></div></div>';
    $('#sCards').innerHTML = c('bi-truck', '', 'Total suppliers', r.length, 'Active suppliers') + c('bi-cash-stack', 'amber', 'Total payable', App.money(total), 'Money you owe suppliers') + c('bi-hourglass-split', 'amber', 'Suppliers to pay', r.filter(x => x.out > 0.5).length, 'Have unpaid bills') + c('bi-check-circle', 'green', 'Fully paid', r.filter(x => x.out <= 0.5).length, 'No balance due');
  }
  const T = new App.DataTable({
    el: '#sTable', data: rows, search: '#sSearch', defaultSort: { key: 'name', dir: 'asc' }, searchText: r => [r.s.name, r.s.business, r.s.phone, r.s.city, r.id].join(' '),
    filters: [{ el: '#sBal', test: (r, v) => v === 'owes' ? r.out > 0.5 : r.out <= 0.5 }],
    onRowClick: r => { location.href = 'supplier-details.html?id=' + r.id; }, emptyIcon: 'bi-truck', emptyTitle: 'No suppliers yet', emptyText: 'Press “Add New Supplier”.',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'name', label: 'Supplier', value: r => r.s.name, render: r => '<div class="cell-flex"><div class="avatar" style="width:36px;height:36px;flex-basis:36px;font-size:.78rem" aria-hidden="true">' + E(App.initials(r.s.name)) + '</div><div><div class="cell-main">' + E(r.s.name) + '</div><div class="cell-sub">' + E(r.s.business || '—') + '</div></div></div>' },
      { key: 'phone', label: 'Phone', value: r => r.s.phone, render: r => E(r.s.phone) + (r.s.email ? '<div class="cell-sub">' + E(r.s.email) + '</div>' : '') }, { key: 'city', label: 'City', value: r => r.s.city, render: r => E(r.s.city) },
      { key: 'opening', label: 'Opening balance', value: r => r.s.opening, align: 'end', render: r => '<span class="text-money">' + App.money(r.s.opening) + '</span>' },
      { key: 'out', label: 'You owe', align: 'end', render: r => '<span class="text-money ' + (r.out > 0.5 ? 'fw-semibold' : 'text-muted') + '">' + App.money(Math.max(0, r.out)) + '</span>' },
      { key: 'status', label: 'Status', value: r => r.s.status, render: r => App.badge(r.s.status || 'Active') },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'Open supplier') + (Perm.can('suppliers', 'edit') ? ' ' + App.iconBtn('edit', r.id, 'bi-pencil', 'Edit supplier', 'btn-soft') : '') }
    ],
    onAction: (a, r) => { if (a === 'view') location.href = 'supplier-details.html?id=' + r.id; else PartyModal.open('supplier', r.s, () => { cards(); T.refresh(); }); }
  });
  $('#sAdd').onclick = () => PartyModal.open('supplier', null, () => { cards(); T.refresh(); });
  $('#sExport').onclick = () => T.exportCSV('suppliers');
  cards();
});
