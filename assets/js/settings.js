/* Settings (Admin only): company, logo, currency, tax, numbering, units, categories, preferences, backup, security.
   DEMO ONLY: settings are kept in browser localStorage. The backend will store them in MySQL later. */
App.ready(function () {
  const E = App.esc, $ = App.$, by = () => Svc.currentUser().name;
  const S = () => Svc.db().settings;
  const SECTIONS = [
    ['company', 'bi-building', 'Company Profile'], ['logo', 'bi-image', 'Company Logo'], ['currency', 'bi-cash-coin', 'Currency & Dates'], ['bank', 'bi-bank', 'Bank Accounts'], ['tax', 'bi-percent', 'Tax Settings'],
    ['numbering', 'bi-123', 'Invoice Numbering'], ['units', 'bi-rulers', 'Units of Measurement'], ['categories', 'bi-tags', 'Product Categories'],
    ['prefs', 'bi-sliders', 'My Preferences'], ['backup', 'bi-cloud-arrow-up', 'Backup Information'], ['security', 'bi-shield-lock', 'Security']
  ];
  const dirty = {};
  const field = (id, label, val, o) => { o = o || {}; return '<div class="' + (o.col || 'col-md-6') + '"><label class="form-label ' + (o.req ? 'req' : '') + '" for="' + id + '">' + label + '</label><input class="form-control" id="' + id + '" name="' + id + '" type="' + (o.type || 'text') + '" value="' + E(val == null ? '' : val) + '" ' + (o.req ? 'required' : '') + ' ' + (o.min != null ? 'min="' + o.min + '"' : '') + ' ' + (o.ph ? 'placeholder="' + E(o.ph) + '"' : '') + (o.msg ? ' data-msg="' + E(o.msg) + '"' : '') + '>' + (o.help ? '<div class="form-text">' + o.help + '</div>' : '') + '</div>'; };
  const save = (label) => '<div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top"><button type="reset" class="btn btn-outline-secondary">Undo changes</button><button type="submit" class="btn btn-primary"><i class="bi bi-check2-circle me-1"></i>' + (label || 'Save Changes') + '</button></div>';
  const pane = (key, title, desc, inner, formless) => '<div class="tab-pane fade" id="s-' + key + '" role="tabpanel"><div class="card-box"><div class="card-head"><div><h2>' + title + '</h2><div class="small text-muted">' + desc + '</div></div></div><div class="card-body-pad">' + (formless ? inner : '<form data-sec="' + key + '" novalidate>' + inner + '</form>') + '</div></div></div>';

  const fmtNo = (n) => n.prefix + '-' + (n.useYear === false ? '' : new Date().getFullYear() + '-') + String(n.next).padStart(n.pad || 4, '0');
  const NUM_LABELS = { purchase: 'Purchase Invoice', sales: 'Sales Invoice', po: 'Purchase Order', so: 'Sales Order', preturn: 'Purchase Return', sreturn: 'Sales Return', production: 'Production Order' };

  function build() {
    const s = S(), c = s.company;
    $('#setNav').innerHTML = SECTIONS.map((x, i) => '<button class="nav-link ' + (i ? '' : 'active') + '" data-bs-toggle="pill" data-bs-target="#s-' + x[0] + '" type="button" role="tab"><i class="bi ' + x[1] + ' me-2"></i>' + x[2] + '</button>').join('');
    $('#setPanes').innerHTML =
      pane('company', 'Company Profile', 'Printed at the top of every invoice and report.', '<div class="row g-3">' +
        field('name', 'Company name', c.name, { req: true, col: 'col-12', msg: 'Please enter the company name.' }) + field('tagline', 'Tagline (what you do)', c.tagline, { col: 'col-12' }) + field('address', 'Address', c.address, { col: 'col-12' }) +
        field('phone', 'Phone', c.phone) + field('mobile', 'Mobile', c.mobile) + field('email', 'Email', c.email, { type: 'email' }) + field('website', 'Website', c.website) + field('ntn', 'NTN', c.ntn, { help: 'National Tax Number' }) + field('strn', 'STRN', c.strn, { help: 'Sales Tax Registration Number' }) + '</div>' + save()) +
      pane('logo', 'Company Logo', 'Shown on invoices, receipts and the sidebar. PNG, JPG or SVG, up to 300 KB.', '<div class="d-flex flex-wrap gap-4 align-items-center"><div class="logo-preview" id="logoPrev" style="width:160px;height:110px;border:1px dashed var(--border);border-radius:12px;display:flex;align-items:center;justify-content:center;background:#fff;overflow:hidden"></div><div><input type="file" id="logoFile" accept="image/png,image/jpeg,image/svg+xml" class="form-control mb-2" aria-label="Choose logo file"><button type="button" class="btn btn-outline-secondary btn-sm" id="logoRemove"><i class="bi bi-trash me-1"></i>Use the default logo</button><div class="form-text mt-2">In this demo the logo is kept only in this browser.</div></div></div>', true) +
      pane('currency', 'Currency & Dates', 'Amounts are shown in Pakistani Rupees. Dates use the day/month/year format.', '<div class="row g-3">' + field('code', 'Currency code', s.currency.code, { req: true }) + field('symbol', 'Symbol shown before amounts', s.currency.symbol, { req: true }) +
        '<div class="col-md-6"><label class="form-label">Date format</label><input class="form-control" value="DD/MM/YYYY (e.g. ' + App.date(Svc.todayStr()) + ')" disabled aria-label="Date format"><div class="form-text">Pakistani date format. Fixed.</div></div><div class="col-md-6"><label class="form-label">Example amount</label><input class="form-control" id="curEx" disabled aria-label="Example amount"></div></div>' + save()) +
      pane('bank', 'Bank Accounts', 'Your cash and bank accounts. You choose one on every sale and purchase invoice: money received is added to it and money paid is deducted from it.', '<div id="bankList"></div><div class="mt-3"><button type="button" class="btn btn-primary" id="bankAdd"><i class="bi bi-plus-lg me-1"></i>Add account</button></div><form id="bankForm" class="info-card mt-3" novalidate hidden></form>', true) +
      pane('tax', 'Tax Settings', 'The tax name and rates offered when creating invoices.', '<div class="row g-3">' + field('label', 'Tax name', s.tax.label, { req: true, help: 'e.g. GST' }) + field('defaultRate', 'Default tax rate (%)', s.tax.defaultRate, { type: 'number', min: 0, req: true }) + '</div><div class="fw-semibold mt-4 mb-2">Tax rates in the list</div><div id="taxRates"></div><button type="button" class="btn btn-sm btn-soft mt-2" id="taxAdd"><i class="bi bi-plus-lg me-1"></i>Add a rate</button>' + save()) +
      pane('numbering', 'Invoice Numbering', 'Numbers are created automatically. Change the starting point only if you need to.', '<div class="help-strip warn mb-3"><i class="bi bi-exclamation-triangle"></i><div>Lowering a “next number” can create duplicate numbers. Only increase it unless you know what you are doing.</div></div><div class="table-responsive"><table class="table erp-table align-middle"><thead><tr><th>Document</th><th style="width:110px">Prefix</th><th style="width:130px">Next number</th><th style="width:110px">Digits</th><th style="width:110px">Add year</th><th>Next number will look like</th></tr></thead><tbody id="numRows"></tbody></table></div>' + save()) +
      pane('units', 'Units of Measurement', 'The units you can choose when adding a product.', '<div class="chip-list mb-3" id="unitList"></div><div class="input-group" style="max-width:360px"><input class="form-control" id="unitNew" placeholder="Add a unit, e.g. dozen" aria-label="New unit"><button class="btn btn-primary" type="button" id="unitAdd"><i class="bi bi-plus-lg me-1"></i>Add</button></div><div class="form-text">Units already used by products cannot be removed.</div>', true) +
      pane('categories', 'Product Categories', 'Group your products. Each category can have sub-categories.', '<div id="catList"></div><div class="input-group mt-3" style="max-width:420px"><input class="form-control" id="catNew" placeholder="New category name" aria-label="New category"><button class="btn btn-primary" type="button" id="catAdd"><i class="bi bi-plus-lg me-1"></i>Add category</button></div>', true) +
      pane('prefs', 'My Preferences', 'How the screens look for you on this computer.', '<div class="row g-3"><div class="col-md-6"><label class="form-label" for="pageSize">Rows per page in tables</label><select class="form-select" id="pageSize" name="pageSize">' + [8, 10, 15, 25, 50].map(n => '<option ' + (s.prefs.pageSize === n ? 'selected' : '') + '>' + n + '</option>').join('') + '</select></div><div class="col-md-6"><label class="form-label" for="printLayout">Default print layout</label><select class="form-select" id="printLayout" name="printLayout"><option value="a4" ' + (s.prefs.printLayout === 'a4' ? 'selected' : '') + '>A4 invoice (full page)</option><option value="thermal" ' + (s.prefs.printLayout === 'thermal' ? 'selected' : '') + '>Thermal receipt (small roll)</option></select></div><div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="sidebarCollapsed" name="sidebarCollapsed" ' + (s.prefs.sidebarCollapsed ? 'checked' : '') + '><label class="form-check-label" for="sidebarCollapsed">Keep the left menu narrow (icons only)</label></div></div></div>' + save()) +
      pane('backup', 'Backup Information', 'How your data is protected.', '<div class="help-strip warn mb-3"><i class="bi bi-exclamation-triangle"></i><div><strong>Test mode:</strong> ' + E(APP_CONFIG.DEMO_NOTICE) + ' Clearing browser data will erase it.</div></div><div class="row g-3"><div class="col-md-6"><div class="info-card h-100"><div class="fw-semibold mb-1"><i class="bi bi-cloud-check me-1"></i>Live system (later)</div><div class="small text-muted">When connected to the PHP server and MySQL cloud database, the server will take automatic daily backups and keep them safely. Nothing to do on your side.</div></div></div><div class="col-md-6"><div class="info-card h-100"><div class="fw-semibold mb-1"><i class="bi bi-download me-1"></i>Demo data file</div><div class="small text-muted mb-2">Save a copy of the demo data on this computer, or start again with fresh sample data.</div><div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-outline-secondary btn-sm" id="bkDownload"><i class="bi bi-download me-1"></i>Download demo data</button><button type="button" class="btn btn-outline-danger btn-sm" id="bkReset"><i class="bi bi-arrow-counterclockwise me-1"></i>Erase all data</button></div></div></div></div><dl class="kv mt-3"><dt>Demo data created</dt><dd>' + App.dateTime(Svc.db().seededOn) + '</dd><dt>Records in demo data</dt><dd>' + ['products', 'customers', 'suppliers', 'invoices', 'payments', 'expenses', 'movements'].map(k => Svc.db()[k].length + ' ' + k).join(' · ') + '</dd></dl>', true) +
      pane('security', 'Security', 'Sign-in rules. These will be enforced by the server later.', '<div class="help-strip mb-3"><i class="bi bi-info-circle"></i><div>Real security (passwords, sessions, permissions) is checked by the PHP backend. These options are saved here so the screens are ready.</div></div><div class="row g-3">' + field('sessionTimeout', 'Sign out after (minutes of no activity)', s.security.sessionTimeout, { type: 'number', min: 5, req: true }) +
        '<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="strongPasswords" name="strongPasswords" ' + (s.security.strongPasswords ? 'checked' : '') + '><label class="form-check-label" for="strongPasswords">Require strong passwords (8+ characters, letters and numbers)</label></div></div><div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="twoFactor" name="twoFactor" ' + (s.security.twoFactor ? 'checked' : '') + '><label class="form-check-label" for="twoFactor">Ask for a second step when signing in (2-step verification)</label></div></div></div>' + save());
    $('#s-company').classList.add('show', 'active');
    drawBank(); drawCurEx(); drawTax(); drawNum(); drawUnits(); drawCats(); drawLogo();
  }

  /* ----- generic form handling ----- */
  document.addEventListener('input', e => { const f = e.target.closest('form[data-sec]'); if (f) dirty[f.dataset.sec] = true; });
  document.addEventListener('reset', e => { const f = e.target.closest('form[data-sec]'); if (f) { dirty[f.dataset.sec] = false; setTimeout(() => { taxDraft = null; drawTax(); drawNum(); }, 0); } });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-sec]'); if (!f) return; e.preventDefault(); if (!App.validate(f)) return; const k = f.dataset.sec, g = n => f.querySelector('[name=' + n + ']');
    try {
      if (k === 'company') Svc.saveSettings({ company: { name: g('name').value.trim(), tagline: g('tagline').value, address: g('address').value, phone: g('phone').value, mobile: g('mobile').value, email: g('email').value, website: g('website').value, ntn: g('ntn').value, strn: g('strn').value } }, by());
      else if (k === 'currency') Svc.saveSettings({ currency: { code: g('code').value.trim().toUpperCase(), symbol: g('symbol').value.trim() } }, by());
      else if (k === 'tax') { const rates = rateRows(); if (!rates.length) throw new Error('Please keep at least one tax rate.'); Svc.saveSettings({ tax: { label: g('label').value.trim(), defaultRate: Svc.num(g('defaultRate').value), rates } }, by()); }
      else if (k === 'numbering') { const n = {}; Object.keys(NUM_LABELS).forEach(key => { const r = $('#numRows [data-k="' + key + '"]'); n[key] = { prefix: $('.n-prefix', r).value.trim().toUpperCase() || key.toUpperCase(), next: Math.max(1, Math.floor(Svc.num($('.n-next', r).value))), pad: Math.min(8, Math.max(1, Math.floor(Svc.num($('.n-pad', r).value) || 4))), useYear: $('.n-year', r).checked }; }); Svc.saveSettings({ numbering: n }, by()); }
      else if (k === 'prefs') { Svc.saveSettings({ prefs: { pageSize: +g('pageSize').value, printLayout: g('printLayout').value, sidebarCollapsed: g('sidebarCollapsed').checked } }, by()); try { localStorage.setItem('mederp_sidebar', g('sidebarCollapsed').checked ? '1' : '0'); } catch (x) {} }
      else if (k === 'security') Svc.saveSettings({ security: { sessionTimeout: Svc.num(g('sessionTimeout').value), strongPasswords: g('strongPasswords').checked, twoFactor: g('twoFactor').checked } }, by());
      taxDraft = null; dirty[k] = false; App.toast('Your settings were saved.', 'success', 'Saved'); if (k === 'currency') drawCurEx(); if (k === 'numbering') drawNum();
      if (k === 'company' || k === 'prefs') setTimeout(() => location.reload(), 700);
    } catch (err) { App.toast(err.message, 'error'); }
  });
  /* never silently discard edits when switching sections */
  document.addEventListener('hide.bs.tab', async e => {
    const pane = e.target && e.target.dataset && e.target.dataset.bsTarget ? $(e.target.dataset.bsTarget) : null; const f = pane && pane.querySelector('form[data-sec]');
    if (f && dirty[f.dataset.sec] && !e.target.dataset.ok) { e.preventDefault(); const next = e.relatedTarget; if (await App.confirm({ title: 'Leave without saving?', message: 'You changed something in this section but did not press Save. Your changes will be lost.', confirmText: 'Leave and discard', cancelText: 'Stay here', tone: 'warning' })) { dirty[f.dataset.sec] = false; f.reset(); bootstrap.Tab.getOrCreateInstance(next).show(); } }
  });

  /* ----- bank accounts ----- */
  const accUsed = id => { const d = Svc.db(); return d.payments.some(p => p.accountId === id) || d.expenses.some(e => e.accountId === id); };
  function drawBank() {
    const accs = Svc.db().accounts;
    $('#bankList').innerHTML = accs.length ? '<div class="table-responsive"><table class="table erp-table align-middle mb-0"><thead><tr><th>Account</th><th>Details</th><th class="text-end">Opening balance</th><th class="text-end">Current balance</th><th>Status</th><th></th></tr></thead><tbody>' + accs.map(a => '<tr><td><i class="bi ' + (a.kind === 'Cash' ? 'bi-cash-stack' : 'bi-bank') + ' me-2 text-primary"></i><span class="fw-semibold">' + E(a.name) + '</span><div class="small text-muted">' + E(a.kind) + '</div></td><td class="small">' +
      (a.kind === 'Bank' ? [a.bankName, a.title && 'Title: ' + a.title, a.number && 'A/C ' + a.number, a.iban && 'IBAN ' + a.iban, a.branch && 'Branch: ' + a.branch].filter(Boolean).map(E).join('<br>') || '<span class="text-muted">—</span>' : '<span class="text-muted">Cash drawer</span>') +
      '</td><td class="text-end">' + App.money(a.opening) + '</td><td class="text-end fw-semibold">' + App.money(Svc.accountBalance(a.id)) + '</td><td>' + App.badge(a.status || 'Active') + '</td><td class="text-end"><button type="button" class="btn btn-sm btn-outline-secondary" data-bankedit="' + E(a.id) + '"><i class="bi bi-pencil me-1"></i>Edit</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="text-muted">No accounts yet. Add your first bank account.</div>';
  }
  function bankForm(a) {
    a = a || { kind: 'Bank', status: 'Active', opening: 0 }; const f = $('#bankForm');
    f.innerHTML = '<div class="fw-semibold mb-3">' + (a.id ? 'Edit account' : 'Add account') + '</div><input type="hidden" name="id" value="' + E(a.id || '') + '"><div class="row g-3">' +
      '<div class="col-md-4"><label class="form-label req" for="bfKind">Type</label><select class="form-select" id="bfKind" name="kind"><option ' + (a.kind === 'Bank' ? 'selected' : '') + '>Bank</option><option ' + (a.kind === 'Cash' ? 'selected' : '') + '>Cash</option></select></div>' +
      field('bfName', 'Account name (shown on invoices)', a.name, { req: true, col: 'col-md-8', ph: 'e.g. Meezan Bank — Current A/C', msg: 'Please enter an account name.' }).replace('id="bfName" name="bfName"', 'id="bfName" name="name"') +
      '<div class="col-12 row g-3 m-0 p-0" id="bfBank">' +
      field('bfBankName', 'Bank name', a.bankName, { ph: 'e.g. Meezan Bank' }).replace('name="bfBankName"', 'name="bankName"') + field('bfTitle', 'Account title', a.title, { ph: 'Name the account is in' }).replace('name="bfTitle"', 'name="title"') +
      field('bfNumber', 'Account number', a.number).replace('name="bfNumber"', 'name="number"') + field('bfIban', 'IBAN', a.iban, { ph: 'PK00 XXXX 0000 0000 0000 0000' }).replace('name="bfIban"', 'name="iban"') + field('bfBranch', 'Branch', a.branch, { col: 'col-12' }).replace('name="bfBranch"', 'name="branch"') + '</div>' +
      field('bfOpen', 'Opening balance (PKR)', a.opening, { type: 'number' }).replace('name="bfOpen"', 'name="opening"').replace('type="number"', 'type="number" step="0.01"') +
      '<div class="col-md-6"><label class="form-label" for="bfStatus">Status</label><select class="form-select" id="bfStatus" name="status"><option ' + (a.status !== 'Inactive' ? 'selected' : '') + '>Active</option><option ' + (a.status === 'Inactive' ? 'selected' : '') + '>Inactive</option></select><div class="form-text">Inactive accounts are hidden from invoices but keep their history.</div></div></div>' +
      '<div class="d-flex justify-content-end gap-2 mt-3"><button type="button" class="btn btn-outline-secondary" id="bankCancel">Cancel</button><button type="submit" class="btn btn-primary"><i class="bi bi-check2-circle me-1"></i>Save account</button></div>';
    const sync = () => { $('#bfBank').hidden = f.elements.kind.value !== 'Bank'; }; f.elements.kind.onchange = sync; sync();
    f.hidden = false; f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); f.elements.name.focus();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#bankAdd')) bankForm(null);
    const ed = e.target.closest('[data-bankedit]'); if (ed) bankForm(Svc.getAccount(ed.dataset.bankedit));
    if (e.target.closest('#bankCancel')) $('#bankForm').hidden = true;
  });
  document.addEventListener('submit', e => {
    if (!e.target.matches('#bankForm')) return; e.preventDefault(); const f = e.target; if (!App.validate(f)) return;
    try { const r = Svc.saveAccount(App.formData(f), by()); f.hidden = true; drawBank(); App.toast('Account “' + r.name + '” saved.', 'success', 'Saved'); } catch (err) { App.toast(err.message, 'error'); }
  });

  /* ----- currency ----- */
  function drawCurEx() { const el = $('#curEx'); if (el) el.value = App.money(1250000); }

  /* ----- tax rates ----- */
  let taxDraft = null;
  function drawTax() {
    $('#taxRates').innerHTML = (taxDraft || S().tax.rates).map(r => '<div class="row g-2 align-items-center mb-2 tax-row"><div class="col-7 col-md-6"><input class="form-control t-name" value="' + E(r.name) + '" aria-label="Rate name"></div><div class="col-3 col-md-3"><div class="input-group"><input type="number" min="0" step="any" class="form-control t-rate" value="' + r.rate + '" aria-label="Rate percent"><span class="input-group-text">%</span></div></div><div class="col-2"><button type="button" class="btn btn-sm btn-icon btn-outline-danger" data-taxrm title="Remove this rate" aria-label="Remove this rate"><i class="bi bi-trash"></i></button></div></div>').join('');
  }
  const rateRows = () => [...document.querySelectorAll('.tax-row')].map(r => ({ name: r.querySelector('.t-name').value.trim(), rate: Svc.num(r.querySelector('.t-rate').value) })).filter(r => r.name);
  document.addEventListener('click', e => {
    if (e.target.closest('#taxAdd')) { const cur = rateRows(); taxDraft = cur.concat([{ name: 'New rate', rate: 0 }]); drawTax(); dirty.tax = true; const last = [...document.querySelectorAll('.t-name')].pop(); last.focus(); last.select(); }
    const rm = e.target.closest('[data-taxrm]'); if (rm) { rm.closest('.tax-row').remove(); dirty.tax = true; }
  });

  /* ----- numbering ----- */
  function drawNum() {
    $('#numRows').innerHTML = Object.keys(NUM_LABELS).map(k => { const n = S().numbering[k]; return '<tr data-k="' + k + '"><td class="fw-semibold">' + NUM_LABELS[k] + '</td><td><input class="form-control n-prefix" value="' + E(n.prefix) + '" maxlength="6" aria-label="Prefix for ' + NUM_LABELS[k] + '"></td><td><input type="number" min="1" class="form-control n-next" value="' + n.next + '" aria-label="Next number"></td><td><input type="number" min="1" max="8" class="form-control n-pad" value="' + (n.pad || 4) + '" aria-label="Digits"></td><td><div class="form-check form-switch"><input type="checkbox" class="form-check-input n-year" ' + (n.useYear === false ? '' : 'checked') + ' aria-label="Add year"></div></td><td><code class="n-prev">' + E(fmtNo(n)) + '</code></td></tr>'; }).join('');
  }
  document.addEventListener('input', e => { const r = e.target.closest('#numRows tr'); if (r) $('.n-prev', r).textContent = fmtNo({ prefix: $('.n-prefix', r).value.toUpperCase(), next: Math.max(1, Svc.num($('.n-next', r).value)), pad: Svc.num($('.n-pad', r).value) || 4, useYear: $('.n-year', r).checked }); });
  document.addEventListener('change', e => { const r = e.target.closest('#numRows tr'); if (r && e.target.classList.contains('n-year')) $('.n-prev', r).textContent = fmtNo({ prefix: $('.n-prefix', r).value.toUpperCase(), next: Math.max(1, Svc.num($('.n-next', r).value)), pad: Svc.num($('.n-pad', r).value) || 4, useYear: e.target.checked }); });

  /* ----- units ----- */
  const unitUsed = u => Svc.db().products.some(p => p.unit === u);
  function drawUnits() { $('#unitList').innerHTML = S().units.map(u => '<span class="chip chip-s d-inline-flex align-items-center gap-1">' + E(u) + (unitUsed(u) ? '<i class="bi bi-lock-fill small" title="Used by products"></i>' : '<button type="button" class="btn-close btn-sm ms-1" data-unitrm="' + E(u) + '" aria-label="Remove unit ' + E(u) + '"></button>') + '</span>').join(''); }
  function addUnit() { const v = $('#unitNew').value.trim(); if (!v) { App.toast('Type the unit name first.', 'warning'); $('#unitNew').focus(); return; } if (S().units.some(u => u.toLowerCase() === v.toLowerCase())) { App.toast('“' + v + '” is already in the list.', 'warning'); return; } Svc.saveSettings({ units: S().units.concat([v]) }, by()); $('#unitNew').value = ''; drawUnits(); App.toast('Unit “' + v + '” added.'); }
  document.addEventListener('click', async e => {
    if (e.target.closest('#unitAdd')) addUnit();
    const r = e.target.closest('[data-unitrm]'); if (r) { if (await App.confirm({ title: 'Remove unit “' + r.dataset.unitrm + '”?', message: 'It will no longer be offered when adding products.', confirmText: 'Remove', tone: 'danger' })) { Svc.saveSettings({ units: S().units.filter(u => u !== r.dataset.unitrm) }, by()); drawUnits(); } }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'unitNew') { e.preventDefault(); addUnit(); } if (e.key === 'Enter' && e.target.id === 'catNew') { e.preventDefault(); addCat(); } if (e.key === 'Enter' && e.target.dataset && e.target.dataset.subnew != null) { e.preventDefault(); addSub(e.target); } });

  /* ----- categories ----- */
  const catUsed = n => Svc.db().products.some(p => p.category === n);
  const subUsed = (c, n) => Svc.db().products.some(p => p.category === c && p.subcategory === n);
  function drawCats() {
    $('#catList').innerHTML = S().categories.map((c, i) => '<div class="info-card mb-2"><div class="d-flex justify-content-between align-items-center mb-2"><strong>' + E(c.name) + '</strong>' + (catUsed(c.name) ? '<span class="small text-muted"><i class="bi bi-lock-fill"></i> In use by products</span>' : '<button type="button" class="btn btn-sm btn-outline-danger" data-catrm="' + i + '"><i class="bi bi-trash me-1"></i>Remove</button>') + '</div><div class="chip-list mb-2">' +
      c.subs.map(s => '<span class="chip chip-s d-inline-flex align-items-center gap-1">' + E(s) + (subUsed(c.name, s) ? '' : '<button type="button" class="btn-close btn-sm ms-1" data-subrm="' + i + '|' + E(s) + '" aria-label="Remove ' + E(s) + '"></button>') + '</span>').join('') + (c.subs.length ? '' : '<span class="text-muted small">No sub-categories yet</span>') + '</div>' +
      '<div class="input-group input-group-sm" style="max-width:340px"><input class="form-control" data-subnew="' + i + '" placeholder="Add sub-category" aria-label="New sub-category for ' + E(c.name) + '"><button class="btn btn-outline-secondary" type="button" data-subadd="' + i + '">Add</button></div></div>').join('');
  }
  function addCat() { const v = $('#catNew').value.trim(); if (!v) { App.toast('Type the category name first.', 'warning'); return; } if (S().categories.some(c => c.name.toLowerCase() === v.toLowerCase())) { App.toast('This category already exists.', 'warning'); return; } Svc.saveSettings({ categories: S().categories.concat([{ name: v, subs: [] }]) }, by()); $('#catNew').value = ''; drawCats(); App.toast('Category “' + v + '” added.'); }
  function addSub(inp) { const v = inp.value.trim(), i = +inp.dataset.subnew; if (!v) { App.toast('Type the sub-category name first.', 'warning'); return; } const cats = JSON.parse(JSON.stringify(S().categories)); if (cats[i].subs.some(s => s.toLowerCase() === v.toLowerCase())) { App.toast('This sub-category already exists.', 'warning'); return; } cats[i].subs.push(v); Svc.saveSettings({ categories: cats }, by()); drawCats(); App.toast('Sub-category “' + v + '” added.'); }
  document.addEventListener('click', async e => {
    if (e.target.closest('#catAdd')) addCat();
    const sa = e.target.closest('[data-subadd]'); if (sa) addSub(sa.previousElementSibling);
    const sr = e.target.closest('[data-subrm]'); if (sr) { const [i, n] = sr.dataset.subrm.split('|'); const cats = JSON.parse(JSON.stringify(S().categories)); cats[+i].subs = cats[+i].subs.filter(s => s !== n); Svc.saveSettings({ categories: cats }, by()); drawCats(); }
    const cr = e.target.closest('[data-catrm]'); if (cr) { const c = S().categories[+cr.dataset.catrm]; if (await App.confirm({ title: 'Remove category “' + c.name + '”?', message: 'It and its sub-categories will be removed from the list.', confirmText: 'Remove', tone: 'danger' })) { Svc.saveSettings({ categories: S().categories.filter((x, i) => i !== +cr.dataset.catrm) }, by()); drawCats(); } }
  });

  /* ----- logo ----- */
  function drawLogo() { const l = S().company.logo; $('#logoPrev').innerHTML = l ? '<img src="' + E(l) + '" alt="Company logo" style="max-width:100%;max-height:100%">' : '<img src="' + App.url('assets/images/logo.svg') + '" alt="Default logo" style="max-width:70%;max-height:70%">'; }
  document.addEventListener('change', e => {
    if (e.target.id !== 'logoFile') return; const f = e.target.files[0]; if (!f) return;
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(f.type)) { App.toast('Please choose a PNG, JPG or SVG picture.', 'error'); e.target.value = ''; return; }
    if (f.size > 300 * 1024) { App.toast('This picture is too big (' + Math.round(f.size / 1024) + ' KB). Please choose one under 300 KB.', 'error'); e.target.value = ''; return; }
    const r = new FileReader(); r.onload = () => { Svc.saveSettings({ company: { logo: r.result } }, by()); drawLogo(); App.toast('Logo saved. It will appear on new invoices.', 'success'); setTimeout(() => location.reload(), 700); }; r.readAsDataURL(f);
  });
  document.addEventListener('click', e => { if (e.target.closest('#logoRemove')) { Svc.saveSettings({ company: { logo: '' } }, by()); drawLogo(); App.toast('Default logo restored.', 'info'); setTimeout(() => location.reload(), 700); } });

  /* ----- backup ----- */
  document.addEventListener('click', async e => {
    if (e.target.closest('#bkDownload')) { App.download('green-surgical-data-' + Svc.todayStr() + '.json', 'application/json', JSON.stringify(Svc.db(), null, 2)); App.toast('Demo data file downloaded.', 'success'); }
    if (e.target.closest('#bkReset')) { if (await App.confirm({ title: 'Erase all data?', html: 'Everything you entered (products, customers, invoices, payments, settings) will be erased and the software starts empty again. Download a backup first if you need it. <strong>This cannot be undone.</strong>', confirmText: 'Yes, reset everything', cancelText: 'Keep my data', tone: 'danger' })) { Svc.resetDemo(); App.toast('Demo data was reset.', 'success'); setTimeout(() => { location.href = '../index.html'; }, 700); } }
  });

  build();
  if (location.hash === '#bank') { const b = document.querySelector('[data-bs-target="#s-bank"]'); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); }
  window.addEventListener('beforeunload', e => { if (Object.values(dirty).some(Boolean)) { e.preventDefault(); e.returnValue = ''; } });
  App.tabsFromHash && 0;
});
