/* Activity Logs: read-only record of who did what and when. */
App.ready(function () {
  const E = App.esc, $ = App.$;
  const logs = () => Svc.db().logs;
  const uniq = k => [...new Set(logs().map(l => l[k]).filter(Boolean))].sort();
  const dayOf = l => (l.at || '').slice(0, 10) ? new Date(l.at) : null;
  const localDay = l => { const d = new Date(l.at); return isNaN(d) ? '' : Svc.dstr(d); };

  function cards() {
    const L = logs(), t = Svc.todayStr(), today = L.filter(l => localDay(l) === t);
    const c = (i, tone, l, v, n) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n + '</div></div></div></div>';
    $('#lCards').innerHTML = c('bi-journal-text', '', 'Entries recorded', L.length, 'Latest 800 are kept in this demo') + c('bi-calendar-day', 'green', 'Today', today.length, 'Actions today') +
      c('bi-people', 'amber', 'People active today', new Set(today.map(l => l.user)).size, 'Different users') + c('bi-patch-check', 'grey', 'Approvals today', today.filter(l => /Approved|Rejected/.test(l.action)).length, 'Approved or rejected');
  }
  App.fillSelect($('#lUser'), uniq('user'), { placeholder: 'All users' });
  App.fillSelect($('#lModule'), uniq('module'), { placeholder: 'All modules' });
  App.fillSelect($('#lAction'), uniq('action'), { placeholder: 'All actions' });

  const tone = a => /Approved|Created|Completed|Recorded|Activated/.test(a) ? 'chip-ok' : /Rejected|Cancelled|Deactivated|Reversed/.test(a) ? 'chip-bad' : 'chip-s';
  const T = new App.DataTable({
    el: '#lTable', data: logs, search: '#lSearch', pageSize: 12, defaultSort: { key: 'at', dir: 'desc' },
    searchText: r => [r.user, r.action, r.module, r.recordId, r.prev, r.next].join(' '),
    filters: [{ el: '#lUser', test: (r, v) => r.user === v }, { el: '#lModule', test: (r, v) => r.module === v }, { el: '#lAction', test: (r, v) => r.action === v },
      { el: '#lFrom', test: (r, v) => localDay(r) >= v }, { el: '#lTo', test: (r, v) => localDay(r) <= v }],
    emptyIcon: 'bi-journal-text', emptyTitle: 'No activity recorded yet', emptyText: 'Actions such as creating products or submitting invoices will appear here.',
    columns: [
      { key: 'user', label: 'User', render: r => '<div class="cell-flex"><span class="avatar avatar-sm">' + E(App.initials(r.user)) + '</span><span>' + E(r.user) + '</span></div>' },
      { key: 'action', label: 'Action', render: r => '<span class="chip ' + tone(r.action) + '">' + E(r.action) + '</span>' },
      { key: 'module', label: 'Module' },
      { key: 'recordId', label: 'Record ID', render: r => r.recordId ? '<code>' + E(r.recordId) + '</code>' : '<span class="text-muted">—</span>' },
      { key: 'at', label: 'Date', render: r => App.date(r.at), nowrap: true, export: r => App.date(r.at) },
      { key: 'time', label: 'Time', value: r => r.at, render: r => App.time(r.at), nowrap: true, export: r => App.time(r.at) },
      { key: 'prev', label: 'Previous value', render: r => r.prev ? '<span class="text-muted">' + E(r.prev) + '</span>' : '<span class="text-muted">—</span>' },
      { key: 'next', label: 'New value', render: r => r.next ? E(r.next) : '<span class="text-muted">—</span>' }
    ]
  });
  $('#lExport').onclick = () => T.exportCSV('activity-logs');
  $('#lClear').onclick = () => { ['#lSearch', '#lUser', '#lModule', '#lAction', '#lFrom', '#lTo'].forEach(s => { $(s).value = ''; }); T.q = ''; T.page = 1; T.render(); };
  cards();
});
