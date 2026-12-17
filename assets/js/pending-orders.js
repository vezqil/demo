/* Pending Orders page: every open sales / purchase order the user may see.
   Orders due today or tomorrow are highlighted yellow, late ones red. */
App.ready(function () {
  'use strict';
  const E = App.esc, $ = App.$;
  const kinds = [Perm.can('sales', 'view') ? 'sales' : '', Perm.can('purchases', 'view') ? 'purchase' : ''].filter(Boolean);
  if (!kinds.length) { App.restricted(); return; }
  if (kinds.length === 1) $('#pType').hidden = true;

  const link = r => (r.kind === 'sales' ? 'sales.html' : 'purchases.html') + '?order=' + encodeURIComponent(r.id) + '#t-orders';
  const rows = () => Svc.pendingOrders(kinds).map(x => {
    const o = x.order, sales = o.kind === 'sales';
    return { id: o.id, kind: o.kind, type: sales ? 'Sales' : 'Purchase', party: Svc.partyName(sales ? 'customer' : 'supplier', o.partyId), date: o.date, expected: o.expectedDate || '', dueIn: x.dueIn, urgency: x.urgency, count: o.items.length, total: Svc.orderTotal(o), status: o.status };
  });
  const dueCell = r => {
    if (!r.expected) return '<span class="text-muted">No due date</span>';
    const d = r.dueIn, days = n => n + (n === 1 ? ' day' : ' days');
    const note = r.urgency === 'overdue' ? '<span class="due-chip red"><i class="bi bi-exclamation-circle"></i>Overdue by ' + days(Math.abs(d)) + '</span>'
      : r.urgency === 'today' ? '<span class="due-chip amber"><i class="bi bi-alarm"></i>Due today</span>'
      : r.urgency === 'tomorrow' ? '<span class="due-chip amber"><i class="bi bi-alarm"></i>Due tomorrow</span>'
      : '<span class="small text-muted">in ' + days(d) + '</span>';
    return '<div>' + App.date(r.expected) + '</div><div class="mt-1">' + note + '</div>';
  };

  const T = new App.DataTable({
    el: '#pTable', data: rows, idKey: 'id', search: '#pSearch', defaultSort: { key: 'expected', dir: 'asc' },
    filters: [
      { el: '#pDue', test: (r, v) => v === 'soon' ? (r.urgency === 'today' || r.urgency === 'tomorrow') : r.urgency === v },
      { el: '#pType', test: (r, v) => r.kind === v },
      { el: '#pStatus', test: (r, v) => r.status === v }
    ],
    searchText: r => r.id + ' ' + r.party + ' ' + r.status + ' ' + r.type,
    emptyIcon: 'bi-check2-circle', emptyTitle: 'No pending orders', emptyText: 'Every order is finished. New orders you plan will show up here.',
    rowClass: r => r.urgency ? 'due-' + r.urgency : '',
    onRowClick: r => { location.href = link(r); },
    onRender: () => tiles(),
    columns: [
      { key: 'id', label: 'Order No.', nowrap: true, render: r => '<a class="link-strong" href="' + link(r) + '">' + E(r.id) + '</a>' },
      { key: 'type', label: 'Type', render: r => '<span class="badge text-bg-light border">' + E(r.type) + '</span>' },
      { key: 'party', label: 'Customer / Supplier', render: r => '<div class="cell-main">' + E(r.party) + '</div>' },
      { key: 'expected', label: 'Due date', nowrap: true, value: r => r.expected || '9999-12-31', export: r => r.expected, render: dueCell },
      { key: 'date', label: 'Order date', nowrap: true, render: r => App.date(r.date) },
      { key: 'count', label: 'Products', align: 'end' },
      { key: 'total', label: 'Order total', align: 'end', render: r => '<span class="text-money">' + App.money(r.total) + '</span>' },
      { key: 'status', label: 'Status', render: r => App.badge(r.status) },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => '<a class="btn btn-sm btn-outline-primary" href="' + link(r) + '">Open</a>' }
    ]
  });
  $('#pExport').onclick = () => T.exportCSV('pending-orders');

  /* summary tiles: click one to filter the list */
  function tiles() {
    const all = Svc.pendingOrders(kinds), n = k => all.filter(x => x.urgency === k).length, cur = $('#pDue').value;
    const tile = (icon, tone, label, val, note, f) => '<div class="col"><a href="#" class="card-box stat-card' + (cur === f ? ' is-active' : '') + '" data-f="' + f + '"><div class="stat-icon ' + tone + '"><i class="bi ' + icon + '"></i></div><div class="min-w-0"><div class="stat-label">' + label + '</div><div class="stat-value">' + App.num(val) + '</div><div class="stat-note">' + note + '</div></div></a></div>';
    $('#pTiles').innerHTML = tile('bi-hourglass-split', '', 'All pending', all.length, 'Not finished yet', '') + tile('bi-exclamation-circle', n('overdue') ? 'red' : 'grey', 'Overdue', n('overdue'), 'Past the due date', 'overdue') +
      tile('bi-alarm', n('today') ? 'amber' : 'grey', 'Due today', n('today'), 'Needs action today', 'today') + tile('bi-calendar-event', n('tomorrow') ? 'amber' : 'grey', 'Due tomorrow', n('tomorrow'), 'Get ready now', 'tomorrow');
  }
  $('#pTiles').addEventListener('click', e => {
    const a = e.target.closest('[data-f]'); if (!a) return; e.preventDefault();
    const sel = $('#pDue'); sel.value = (sel.value === a.dataset.f ? '' : a.dataset.f); sel.dispatchEvent(new Event('change'));
  });

  /* arriving from a dashboard link such as pending-orders.html?due=soon */
  const due = new URLSearchParams(location.search).get('due');
  if (due && [...$('#pDue').options].some(o => o.value === due)) { $('#pDue').value = due; $('#pDue').dispatchEvent(new Event('change')); }
  tiles();
});
