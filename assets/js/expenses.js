/* Expenses: add, search and review running costs. */
App.ready(function () {
  const E = App.esc, $ = App.$, S = Svc.db().settings;
  const all = () => Svc.db().expenses.map(e => Object.assign({}, e, { account: (Svc.getAccount(e.accountId) || {}).name || '—' }));
  const mStart = Svc.todayStr().slice(0, 8) + '01';
  let chart;

  function cards() {
    const list = all(), mon = list.filter(e => e.date >= mStart), today = list.filter(e => e.date === Svc.todayStr());
    const by = {}; mon.forEach(e => { by[e.category] = (by[e.category] || 0) + e.amount; });
    const top = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
    const c = (i, tone, l, v, n) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n + '</div></div></div></div>';
    $('#xCards').innerHTML = c('bi-calendar-month', '', 'Spent this month', App.money(Svc.sum(mon, e => e.amount)), mon.length + ' expense' + (mon.length === 1 ? '' : 's')) +
      c('bi-calendar-day', 'amber', 'Spent today', App.money(Svc.sum(today, e => e.amount)), today.length + ' expense' + (today.length === 1 ? '' : 's')) +
      c('bi-trophy', 'grey', 'Biggest cost this month', E(top || '—'), top ? App.money(by[top]) : 'Nothing yet') +
      c('bi-journal-text', 'green', 'Total expenses recorded', list.length, 'In the history');
    const labels = Object.keys(by), none = !labels.length;
    $('#xChartNone').hidden = !none; $('#xChart').parentElement.hidden = none;
    if (chart) chart.destroy();
    if (!none && window.Chart) {
      const cols = ['#0f2a4f', '#2f74e6', '#8db8f6', '#1e9e63', '#e3a008', '#d64545', '#18a3a3', '#9aa7ba'];
      chart = new Chart($('#xChart'), { type: 'doughnut', data: { labels, datasets: [{ data: labels.map(l => by[l]), backgroundColor: cols, borderWidth: 2 }] }, options: { cutout: '58%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => ' ' + c.label + ': ' + App.money(c.parsed) } } } } });
    }
  }

  App.fillSelect($('#xCat'), S.expenseCategories, { placeholder: 'All categories' });
  App.fillSelect($('#xMethod'), S.paymentMethods, { placeholder: 'Any payment method' });
  const T = new App.DataTable({
    el: '#xTable', data: all, idKey: 'id', search: '#xSearch', defaultSort: { key: 'date', dir: 'desc' }, pageSize: 8,
    searchText: r => r.id + ' ' + r.description + ' ' + r.category + ' ' + r.ref + ' ' + r.createdBy,
    filters: [{ el: '#xCat', test: (r, v) => r.category === v }, { el: '#xMethod', test: (r, v) => r.method === v }, { el: '#xFrom', test: (r, v) => r.date >= v }, { el: '#xTo', test: (r, v) => r.date <= v }],
    emptyIcon: 'bi-wallet2', emptyTitle: 'No expenses yet', emptyText: 'Click "Add Expense" to record your first one.',
    onRender: rows => { $('#xTotal').textContent = App.money(Svc.sum(rows, r => r.amount)); },
    onAction: (a, r) => a === 'edit' ? edit(r) : view(r),
    columns: [
      { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true },
      { key: 'category', label: 'Category', render: r => '<span class="chip chip-s">' + E(r.category) + '</span>' },
      { key: 'description', label: 'Description', render: r => '<div class="cell-main">' + E(r.description) + '</div>' + (r.ref ? '<div class="cell-sub">Ref: ' + E(r.ref) + '</div>' : '') },
      { key: 'amount', label: 'Amount', align: 'end', render: r => '<span class="text-money">' + App.money(r.amount) + '</span>' },
      { key: 'method', label: 'Paid by' }, { key: 'createdBy', label: 'Entered by', cls: 'text-muted' },
      { label: 'View', noSort: true, noExport: true, align: 'end', render: r => App.iconBtn('view', r.id, 'bi-eye', 'View details') + (Perm.can('expenses', 'edit') ? ' ' + App.iconBtn('edit', r.id, 'bi-pencil', 'Edit expense', 'btn-soft') : '') }
    ]
  });
  $('#xExport').onclick = () => T.exportCSV('expenses');
  $('#xClear').onclick = () => { ['#xSearch', '#xCat', '#xMethod', '#xFrom', '#xTo'].forEach(s => { $(s).value = ''; }); T.q = ''; T.page = 1; T.render(); };

  function view(r) {
    $('#xViewTitle').textContent = 'Expense ' + r.id;
    $('#xViewBody').innerHTML = '<div class="h4 mb-3 text-money">' + App.money(r.amount) + '</div><dl class="kv"><dt>Category</dt><dd>' + E(r.category) + '</dd><dt>Description</dt><dd>' + E(r.description) + '</dd><dt>Date</dt><dd>' + App.date(r.date) + '</dd><dt>Paid by</dt><dd>' + E(r.method) + '</dd><dt>Account</dt><dd>' + E(r.account) + '</dd><dt>Reference</dt><dd>' + E(r.ref || '—') + '</dd><dt>Notes</dt><dd>' + E(r.notes || '—') + '</dd><dt>Entered by</dt><dd>' + E(r.createdBy) + '</dd></dl>';
    $('#xViewActions').innerHTML = (Perm.can('expenses', 'edit') ? '<button type="button" class="btn btn-primary" id="xvEdit"><i class="bi bi-pencil me-1"></i>Edit</button>' : '') + (Perm.can('expenses', 'delete') ? '<button type="button" class="btn btn-outline-danger" id="xvDel"><i class="bi bi-trash me-1"></i>Delete</button>' : '');
    const ev = $('#xvEdit'), dv = $('#xvDel');
    if (ev) ev.onclick = () => { const m = $('#xView'); m.addEventListener('hidden.bs.modal', () => edit(r), { once: true }); App.closeModal(m); };
    if (dv) dv.onclick = async () => {
      const t = await App.askText({ title: 'Delete expense ' + r.id + '?', intro: 'The expense is removed and the money goes back into <strong>' + E(r.account) + '</strong>. The activity log keeps a record of what was deleted.', label: 'Reason', confirmText: 'Delete expense', tone: 'danger' });
      if (!t) return;
      try { Svc.deleteExpense(r.id, t, Svc.currentUser().name); App.closeModal('xView'); App.toast('Expense ' + r.id + ' was deleted.', 'warning', 'Expense deleted'); cards(); T.refresh(); } catch (err) { App.toast(err.message, 'error'); }
    };
    App.openModal('xView');
  }
  function edit(r) {
    editId = r.id; $('#xModalTitle').textContent = 'Edit Expense ' + r.id; App.fillForm(form, r); syncAccounts(); form.accountId.value = r.accountId; dirty = false; App.openModal('xModal');
  }

  /* add */
  const form = $('#xForm'); let editId = '';
  App.fillSelect(form.category, S.expenseCategories, { placeholder: 'Choose…' });
  App.fillSelect(form.method, S.paymentMethods);
  App.fillSelect(form.accountId, Svc.db().accounts.filter(a => a.status !== 'Inactive').map(a => ({ value: a.id, label: a.name })), { placeholder: 'Automatic (by payment method)' });
  const syncAccounts = () => App.fillSelect(form.accountId, Svc.accountsForMethod(form.method.value).map(a => ({ value: a.id, label: a.name })), { placeholder: 'Automatic (by payment method)' });
  form.method.addEventListener('change', syncAccounts);
  let dirty = false; form.addEventListener('input', () => { dirty = true; });
  $('#xAdd').onclick = () => { editId = ''; $('#xModalTitle').textContent = 'Add Expense'; App.fillForm(form, { date: Svc.todayStr(), method: S.paymentMethods[0] }); syncAccounts(); dirty = false; App.openModal('xModal'); $('#xModal').addEventListener('shown.bs.modal', () => form.category.focus(), { once: true }); };
  form.onsubmit = e => {
    e.preventDefault(); if (!App.validate(form)) return;
    const btn = form.querySelector('[type=submit]'); App.busy(btn, true);
    try {
      const rec = editId ? Svc.updateExpense(editId, App.formData(form), Svc.currentUser().name) : Svc.addExpense(App.formData(form), Svc.currentUser().name);
      dirty = false; App.closeModal('xModal'); App.toast('Expense of ' + App.money(rec.amount) + (editId ? ' updated (' : ' saved (') + rec.id + ').', 'success', editId ? 'Expense updated' : 'Expense saved');
      cards(); T.refresh();
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  };
  cards();
});
