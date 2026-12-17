/* User Management: add/edit users, assign permissions, activate/deactivate, activity history, demo role switcher.
   DEMO ONLY — real sign-in and permission checks must be done by the PHP backend. */
App.ready(function () {
  const E = App.esc, $ = App.$, by = () => Svc.currentUser().name, me = () => Svc.currentUser();
  const roleName = r => r === 'admin' ? 'Admin' : 'Data Entry Operator';
  const users = () => Svc.db().users;

  /* ---------- cards ---------- */
  function cards() {
    const U = users(), c = (i, tone, l, v, n) => '<div class="col-6 col-xl-3"><div class="card-box stat-card"><div class="stat-icon ' + tone + '"><i class="bi ' + i + '"></i></div><div><div class="stat-label">' + l + '</div><div class="stat-value">' + v + '</div><div class="stat-note">' + n + '</div></div></div></div>';
    $('#uCards').innerHTML = c('bi-people', '', 'Total users', U.length, 'All accounts') + c('bi-shield-check', 'green', 'Admins', U.filter(u => u.role === 'admin').length, 'Full access') +
      c('bi-keyboard', 'amber', 'Data Entry Operators', U.filter(u => u.role === 'operator').length, 'Limited access') + c('bi-pause-circle', 'grey', 'Inactive', U.filter(u => u.status === 'Inactive').length, 'Cannot sign in');
  }

  /* ---------- table ---------- */
  const T = new App.DataTable({
    el: '#uTable', data: users, search: '#uSearch', pageSize: 8, defaultSort: { key: 'name', dir: 'asc' }, searchText: r => r.name + ' ' + r.email + ' ' + r.title,
    filters: [{ el: '#uRole', test: (r, v) => r.role === v }, { el: '#uStatus', test: (r, v) => r.status === v }],
    emptyIcon: 'bi-people', emptyTitle: 'No users found',
    columns: [
      { key: 'name', label: 'User', render: r => '<div class="cell-flex"><span class="avatar">' + E(App.initials(r.name)) + '</span><div><div class="cell-main">' + E(r.name) + (r.id === me().id ? ' <span class="chip chip-s">You</span>' : '') + '</div><div class="cell-sub">' + E(r.email) + '</div></div></div>' },
      { key: 'role', label: 'Role', render: r => '<span class="chip ' + (r.role === 'admin' ? 'chip-p' : 'chip-s') + '"><i class="bi ' + (r.role === 'admin' ? 'bi-shield-check' : 'bi-keyboard') + ' me-1"></i>' + roleName(r.role) + '</span><div class="cell-sub">' + E(r.title || '') + '</div>' },
      { key: 'status', label: 'Status', render: r => App.badge(r.status) },
      { key: 'lastLogin', label: 'Last active', render: r => r.lastLogin ? App.dateTime(r.lastLogin) : '<span class="text-muted">Never</span>' },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('edit', r.id, 'bi-pencil', 'Edit user') + ' ' +
        (r.role === 'operator' ? App.iconBtn('perms', r.id, 'bi-key', 'Choose what this person can do', 'btn-outline-primary') : '') + ' ' + App.iconBtn('hist', r.id, 'bi-clock-history', 'See activity') + ' ' +
        (r.status === 'Active' ? App.iconBtn('off', r.id, 'bi-person-dash', 'Deactivate (stop access)', 'btn-outline-danger') : App.iconBtn('on', r.id, 'bi-person-check', 'Activate (allow access)', 'btn-outline-success')) }
    ],
    onAction: async (a, r) => {
      if (a === 'edit') return openUser(r); if (a === 'perms') return openPerms(r); if (a === 'hist') return openHistory(r);
      const on = a === 'on';
      if (!await App.confirm({ title: on ? 'Activate ' + r.name + '?' : 'Deactivate ' + r.name + '?', message: on ? 'This person will be able to use the system again.' : 'This person will no longer be able to use the system. Their past records stay as they are.', confirmText: on ? 'Yes, activate' : 'Yes, deactivate', tone: on ? 'success' : 'danger' })) return;
      try { Svc.setUserStatus(r.id, on ? 'Active' : 'Inactive', by()); App.toast(r.name + (on ? ' is active again.' : ' was deactivated.'), on ? 'success' : 'info'); refresh(); } catch (err) { App.toast(err.message, 'error'); }
    }
  });

  /* ---------- add / edit ---------- */
  const form = $('#uForm'); let dirty = false;
  form.addEventListener('input', () => { dirty = true; });
  const help = () => { $('#uRoleHelp').textContent = form.role.value === 'admin' ? 'Admin can do everything, including approving returns and stock changes and managing users.' : 'Starts with simple permissions. Use the key button in the list to change them.'; };
  form.role.addEventListener('change', help);
  function openUser(u) {
    App.fillForm(form, u || { role: 'operator' }); $('#uTitle').textContent = u ? 'Edit User' : 'Add User'; dirty = false; help();
    form.role.disabled = !!u && u.id === me().id; // cannot change your own role
    App.openModal('uModal'); $('#uModal').addEventListener('shown.bs.modal', () => form.name.focus(), { once: true });
  }
  $('#uAdd').onclick = () => openUser(null);
  form.onsubmit = e => {
    e.preventDefault(); if (!App.validate(form)) return; const btn = form.querySelector('[type=submit]'); App.busy(btn, true);
    try {
      const d = App.formData(form); if (form.role.disabled) d.role = me().role;
      const wasRole = d.id ? (Svc.db().users.find(x => x.id === d.id) || {}).role : null;
      const u = Svc.saveUser(d, by()); dirty = false; App.closeModal('uModal'); App.toast(u.name + ' was saved' + (wasRole && wasRole !== u.role ? '. Their role changed, so permissions were reset to the ' + (u.role === 'admin' ? 'Admin' : 'Operator') + ' defaults. Use the key button to adjust them.' : d.id ? '.' : '. Now choose what they can do with the key button.'), 'success', 'User saved'); refresh();
    } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  };
  $('#uModal').addEventListener('hide.bs.modal', e => { if (dirty) { e.preventDefault(); App.confirm({ title: 'Close without saving?', message: 'The details you typed have not been saved.', confirmText: 'Close and discard', cancelText: 'Keep editing', tone: 'warning' }).then(ok => { if (ok) { dirty = false; App.closeModal('uModal'); } }); } });

  /* ---------- permissions ---------- */
  let permUser = null, perms = null;
  const ACT = Perm.ACTIONS;
  function drawPerms() {
    $('#pBody').innerHTML = Perm.MODULES.map(m => '<tr><th scope="row" class="fw-semibold">' + E(m.label) + '</th>' + ACT.map(a => '<td class="text-center"><input type="checkbox" class="form-check-input" data-m="' + m.key + '" data-a="' + a + '" ' + (perms[m.key][a] ? 'checked' : '') + ' aria-label="' + a + ' ' + E(m.label) + '"></td>').join('') + '</tr>').join('');
    const see = Perm.MODULES.filter(m => perms[m.key].view).map(m => '<span class="chip chip-s">' + E(m.label) + '</span>');
    $('#pSees').innerHTML = see.length ? see.join('') : '<span class="text-muted">Nothing yet — tick “View” for at least one area.</span>';
    const warn = []; if (perms.accounts.view || perms.reports.view) warn.push('This person can see money and financial reports.'); if (Perm.MODULES.some(m => perms[m.key].approve)) warn.push('This person can approve returns (Invoices) or stock adjustments (Inventory).'); if (Perm.MODULES.some(m => perms[m.key].delete)) warn.push('This person can delete records.');
    $('#pNote').innerHTML = (warn.length ? '<div class="help-strip warn mb-2"><i class="bi bi-exclamation-triangle"></i><div>' + warn.join('<br>') + '</div></div>' : '') + 'User Management and Settings are always for Admins only.';
  }
  function openPerms(u) {
    permUser = u; perms = JSON.parse(JSON.stringify(u.perms || Perm.operatorDefaults())); Perm.MODULES.forEach(m => { perms[m.key] = Object.assign({ view: false, create: false, edit: false, delete: false, approve: false }, perms[m.key]); });
    $('#pTitle').textContent = 'What can ' + u.name + ' do?'; drawPerms(); App.openModal('pModal');
  }
  $('#pBody').addEventListener('change', e => {
    const c = e.target.closest('input[data-m]'); if (!c) return; const p = perms[c.dataset.m]; p[c.dataset.a] = c.checked;
    if (c.dataset.a === 'view' && !c.checked) ACT.forEach(a => { p[a] = false; }); else if (c.checked) p.view = true; drawPerms();
  });
  $('#pDefault').onclick = () => { perms = Perm.operatorDefaults(); drawPerms(); };
  $('#pAll').onclick = () => { perms = Perm.full(); drawPerms(); };
  $('#pNone').onclick = () => { perms = Perm.blank(); drawPerms(); };
  $('#pSave').onclick = async () => {
    if (!Perm.MODULES.some(m => perms[m.key].view)) { App.toast('Please allow at least one area, or deactivate the user instead.', 'warning'); return; }
    if (Perm.MODULES.some(m => perms[m.key].approve) && !await App.confirm({ title: 'Allow approvals?', message: permUser.name + ' will be able to approve returns (Invoices permission) or stock adjustments (Inventory permission). Normally only the Admin approves these.', confirmText: 'Yes, allow', tone: 'warning' })) return;
    try { Svc.saveUserPerms(permUser.id, perms, by()); App.closeModal('pModal'); App.toast('Permissions saved for ' + permUser.name + '.', 'success'); refresh(); } catch (err) { App.toast(err.message, 'error'); }
  };

  /* ---------- history ---------- */
  function openHistory(u) {
    const logs = Svc.db().logs.filter(l => l.user === u.name).slice(0, 40);
    $('#hTitle').textContent = 'Activity of ' + u.name;
    $('#hBody').innerHTML = logs.length ? '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>When</th><th>Action</th><th>Area</th><th>Record</th></tr></thead><tbody>' + logs.map(l => '<tr><td class="text-nowrap">' + App.dateTime(l.at) + '</td><td>' + E(l.action) + '</td><td>' + E(l.module) + '</td><td>' + E(l.recordId || '—') + '</td></tr>').join('') + '</tbody></table></div><div class="small text-muted">Showing the latest ' + logs.length + ' actions.</div>'
      : '<div class="empty-state"><i class="bi bi-clock-history"></i><strong>No activity yet</strong>Actions by this person will appear here.</div>';
    App.openModal('hModal');
  }

  /* ---------- roles + switcher ---------- */
  function roles() {
    const def = { admin: Perm.full(), operator: Perm.operatorDefaults() };
    const row = (role, title, text) => '<div class="info-card mb-3"><div class="d-flex align-items-center gap-2 mb-1"><i class="bi ' + (role === 'admin' ? 'bi-shield-check' : 'bi-keyboard') + '"></i><strong>' + title + '</strong></div><div class="small text-muted mb-2">' + text + '</div><div class="chip-list">' +
      Perm.MODULES.map(m => { const p = def[role][m.key], n = ACT.filter(a => p[a]).length; return '<span class="chip ' + (p.view ? 'chip-s' : 'chip-off') + '" title="' + (p.view ? ACT.filter(a => p[a]).join(', ') : 'No access') + '">' + (p.view ? '<i class="bi bi-check2 me-1"></i>' : '<i class="bi bi-x me-1"></i>') + E(m.label) + '</span>'; }).join('') + (role === 'admin' ? '<span class="chip chip-s"><i class="bi bi-check2 me-1"></i>User Management</span><span class="chip chip-s"><i class="bi bi-check2 me-1"></i>Settings</span>' : '<span class="chip chip-off"><i class="bi bi-x me-1"></i>User Management</span><span class="chip chip-off"><i class="bi bi-x me-1"></i>Settings</span>') + '</div></div>';
    $('#uRoles').innerHTML = row('admin', 'Admin — Business Owner', 'Sees everything, approves returns and stock changes, manages users and settings.') + row('operator', 'Data Entry Operator — Employee (default)', 'Enters invoices, stock and customer details. Cannot approve, delete permanently, or open financial reports unless the Admin allows it.');
  }
  function switcher() {
    $('#uSwitch').innerHTML = users().map(u => '<button type="button" class="btn ' + (u.id === me().id ? 'btn-primary' : 'btn-outline-secondary') + ' text-start d-flex align-items-center gap-2" data-sw="' + u.id + '" ' + (u.status !== 'Active' ? 'disabled' : '') + ' ' + (u.id === me().id ? 'aria-pressed="true"' : 'aria-pressed="false"') + '><span class="avatar">' + E(App.initials(u.name)) + '</span><span class="flex-grow-1"><span class="d-block fw-semibold">' + E(u.name) + '</span><span class="d-block small opacity-75">' + roleName(u.role) + (u.id === me().id ? ' — viewing as this person' : '') + '</span></span>' + (u.id === me().id ? '<i class="bi bi-check-circle-fill"></i>' : '') + '</button>').join('');
  }
  $('#uSwitch').addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (!b || b.dataset.sw === me().id) return; Svc.setCurrentUser(b.dataset.sw); const u = Svc.db().users.find(x => x.id === b.dataset.sw); location.href = u.role === 'admin' ? '../index.html' : '../index.html'; });

  function refresh() { cards(); roles(); switcher(); T.refresh(); }
  refresh();
});
