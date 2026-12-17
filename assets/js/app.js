/* =====================================================================
   App core: layout shell, shared UI helpers and reusable components.
   Every page loads this file, so the sidebar/top bar/toasts/tables look
   and behave identically everywhere.
   Page scripts register work with App.ready(fn); fn runs after the shell
   is built and only if the current user may open the page.
   ===================================================================== */
(function () {
  'use strict';
  const body = document.body;
  const ROOT = body.dataset.root || '';
  const readyFns = [];

  /* ---------------- formatting ---------------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat(APP_CONFIG.LOCALE, { maximumFractionDigits: 2 });
  const nfMoney = new Intl.NumberFormat(APP_CONFIG.LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (n) => nf.format(Svc.num(n));
  const money = (n, plain) => { n = Svc.num(n); return (n < 0 ? '-' : '') + (plain ? '' : (Svc.db().settings.currency.symbol || 'PKR') + ' ') + nfMoney.format(Math.abs(n)); };
  function date(s) {
    if (!s) return '—';
    const d = s.length > 10 ? new Date(s) : new Date(s + 'T12:00:00');
    return isNaN(d) ? s : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  const pad = n => String(n).padStart(2, '0');
  function time(s) { if (!s) return ''; const d = new Date(s); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }); }
  const dateTime = s => s ? date(s) + ', ' + time(s) : '—';
  const longDate = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const initials = n => (n || '?').replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const param = (k) => new URLSearchParams(location.search).get(k);
  const url = (path) => ROOT + path;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 200); }; };
  const html = (str) => { const t = document.createElement('template'); t.innerHTML = str.trim(); return t.content.firstElementChild; };

  /* ---------------- status badges (icon + text — never colour alone) ---------------- */
  const STATUS = {
    'Submitted': ['s-green', 'bi-check-circle-fill'], 'Approved': ['s-green', 'bi-check-circle-fill'], 'Paid': ['s-green', 'bi-check-circle-fill'], 'In Stock': ['s-green', 'bi-check-circle-fill'], 'Active': ['s-green', 'bi-check-circle-fill'],
    'Completed': ['s-green', 'bi-check-circle-fill'], 'Posted': ['s-green', 'bi-check-circle-fill'], 'Received': ['s-green', 'bi-check-circle-fill'], 'Invoiced': ['s-green', 'bi-receipt'],
    'Pending Approval': ['s-amber', 'bi-hourglass-split'], 'Partial': ['s-amber', 'bi-circle-half'], 'Low Stock': ['s-amber', 'bi-exclamation-triangle-fill'], 'In Progress': ['s-amber', 'bi-gear-fill'],
    'Changes Requested': ['s-amber', 'bi-arrow-counterclockwise'],
    'Rejected': ['s-red', 'bi-x-circle-fill'], 'Unpaid': ['s-red', 'bi-exclamation-circle-fill'], 'Out of Stock': ['s-red', 'bi-x-octagon-fill'], 'Overdue': ['s-red', 'bi-clock-history'],
    'Draft': ['s-grey', 'bi-pencil-fill'], 'Cancelled': ['s-grey', 'bi-slash-circle'], 'Inactive': ['s-grey', 'bi-pause-circle-fill'], 'Reversed': ['s-grey', 'bi-arrow-repeat'],
    'Planned': ['s-blue', 'bi-calendar-event'], 'Sent': ['s-blue', 'bi-send-fill'], 'Confirmed': ['s-blue', 'bi-check2-circle'], 'Open': ['s-blue', 'bi-circle'], 'Not posted': ['s-grey', 'bi-dash-circle']
  };
  function badge(status, label) {
    const m = STATUS[status] || ['s-grey', 'bi-circle'];
    return '<span class="status ' + m[0] + '"><i class="bi ' + m[1] + '" aria-hidden="true"></i>' + esc(label || status) + '</span>';
  }

  /* ---------------- toasts ---------------- */
  function toast(message, type, title) {
    type = type || 'success';
    let wrap = $('.toast-wrap'); if (!wrap) { wrap = html('<div class="toast-wrap" aria-live="polite"></div>'); body.appendChild(wrap); }
    const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' };
    const t = html('<div class="app-toast ' + type + '" role="' + (type === 'error' ? 'alert' : 'status') + '"><i class="bi ' + icons[type] + '"></i><div class="flex-grow-1"><div class="t-title">' + esc(title || { success: 'Done', error: 'Something went wrong', warning: 'Please check', info: 'Note' }[type]) + '</div><div class="t-msg">' + esc(message) + '</div></div><button type="button" class="btn-close btn-sm" aria-label="Close"></button></div>');
    wrap.appendChild(t);
    const close = () => { t.style.opacity = '0'; t.style.transition = 'opacity .2s'; setTimeout(() => t.remove(), 200); };
    t.querySelector('.btn-close').onclick = close; setTimeout(close, type === 'error' ? 7000 : 4500);
  }

  /* ---------------- modals / dialogs ---------------- */
  const modalOf = (id) => bootstrap.Modal.getOrCreateInstance(typeof id === 'string' ? document.getElementById(id) : id);
  const openModal = (id) => modalOf(id).show();
  const closeModal = (id) => modalOf(id).hide();
  function confirmDialog(o) {
    return new Promise(resolve => {
      const tone = o.tone || 'primary';
      const icon = { danger: 'bi-exclamation-octagon-fill text-danger', success: 'bi-check-circle-fill text-success', warning: 'bi-exclamation-triangle-fill text-warning', primary: 'bi-question-circle-fill text-primary' }[tone] || 'bi-question-circle-fill text-primary';
      const m = html('<div class="modal fade" tabindex="-1" aria-modal="true"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-body p-4">' +
        '<div class="d-flex gap-3"><i class="bi ' + icon + '" style="font-size:2rem"></i><div><h2 class="h5 mb-2">' + esc(o.title || 'Are you sure?') + '</h2><div class="text-muted">' + (o.html || esc(o.message || '')) + '</div></div></div></div>' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-no>' + esc(o.cancelText || 'Cancel') + '</button><button type="button" class="btn btn-' + (tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'primary') + '" data-yes>' + esc(o.confirmText || 'Yes, continue') + '</button></div></div></div></div>');
      body.appendChild(m); const inst = new bootstrap.Modal(m); let answer = false;
      m.querySelector('[data-yes]').onclick = () => { answer = true; inst.hide(); };
      m.querySelector('[data-no]').onclick = () => inst.hide();
      m.addEventListener('hidden.bs.modal', () => { inst.dispose(); m.remove(); resolve(answer); });
      m.addEventListener('shown.bs.modal', () => m.querySelector('[data-yes]').focus());
      inst.show();
    });
  }
  function askText(o) {
    return new Promise(resolve => {
      const m = html('<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><form class="modal-content" novalidate><div class="modal-header"><h2 class="modal-title">' + esc(o.title) + '</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
        '<div class="modal-body">' + (o.intro ? '<p class="text-muted">' + o.intro + '</p>' : '') + '<label class="form-label ' + (o.required !== false ? 'req' : '') + '" for="askTextArea">' + esc(o.label || 'Comment') + '</label><textarea id="askTextArea" class="form-control" rows="3" ' + (o.required !== false ? 'required' : '') + ' data-msg="' + esc(o.requiredMsg || 'Please write a short note — it is saved in the history.') + '" placeholder="' + esc(o.placeholder || '') + '"></textarea><div class="invalid-feedback"></div></div>' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-' + (o.tone || 'primary') + '">' + esc(o.confirmText || 'Save') + '</button></div></form></div></div>');
      body.appendChild(m); const inst = new bootstrap.Modal(m); let answer = null;
      m.querySelector('form').onsubmit = (e) => { e.preventDefault(); if (!validate(e.target)) return; answer = m.querySelector('textarea').value.trim(); inst.hide(); };
      m.addEventListener('hidden.bs.modal', () => { inst.dispose(); m.remove(); resolve(answer); });
      m.addEventListener('shown.bs.modal', () => m.querySelector('textarea').focus());
      inst.show();
    });
  }

  /* ---------------- forms ---------------- */
  function feedbackEl(input) {
    const anchor = input.parentElement.classList.contains('input-group') ? input.parentElement : input;
    let fb = anchor.nextElementSibling;
    if (!(fb && fb.classList.contains('invalid-feedback'))) { fb = html('<div class="invalid-feedback"></div>'); anchor.after(fb); }
    return fb;
  }
  function setInvalid(input, msg) { input.classList.add('is-invalid'); input.setAttribute('aria-invalid', 'true'); const fb = feedbackEl(input); fb.textContent = msg; fb.classList.add('d-block'); }
  function clearInvalid(input) {
    input.classList.remove('is-invalid'); input.removeAttribute('aria-invalid');
    const anchor = input.parentElement.classList.contains('input-group') ? input.parentElement : input; const fb = anchor.nextElementSibling;
    if (fb && fb.classList.contains('invalid-feedback')) fb.classList.remove('d-block');
  }
  function validate(form) {
    let first = null;
    $$('[required]', form).forEach(f => {
      if (f.disabled || f.closest('[hidden]')) return;
      const val = (f.value || '').trim(); let msg = '';
      if (!val) msg = f.dataset.msg || (f.tagName === 'SELECT' ? 'Please choose an option from the list.' : 'This field is required.');
      else if (f.type === 'number' && (f.min !== '' && Number(val) < Number(f.min))) msg = f.dataset.minmsg || ('Please enter ' + (f.min === '0' ? 'zero or more.' : 'at least ' + f.min + '.'));
      else if (f.type === 'number' && f.min === '0.01' && Number(val) <= 0) msg = f.dataset.minmsg || 'Please enter a number greater than zero.';
      else if (f.type === 'email' && !f.checkValidity()) msg = 'Please enter a valid email address, e.g. name@company.com';
      else if (f.pattern && !new RegExp('^(?:' + f.pattern + ')$').test(val)) msg = f.dataset.patmsg || 'Please check the format.';
      if (msg) { setInvalid(f, msg); if (!first) first = f; } else clearInvalid(f);
    });
    if (first) { first.focus(); toast('Please fill in the highlighted fields.', 'warning'); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return !first;
  }
  document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('is-invalid')) clearInvalid(e.target); });
  document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('is-invalid')) clearInvalid(e.target); });
  function formData(form) {
    const o = {};
    $$('[name]', form).forEach(f => { if (f.type === 'checkbox') o[f.name] = f.checked; else if (f.type === 'radio') { if (f.checked) o[f.name] = f.value; } else o[f.name] = f.value; });
    return o;
  }
  function fillForm(form, obj) {
    form.reset(); $$('.is-invalid', form).forEach(clearInvalid);
    $$('[name]', form).forEach(f => { const v = obj ? obj[f.name] : ''; if (f.type === 'checkbox') f.checked = !!v; else if (f.type === 'radio') f.checked = f.value === v; else f.value = v == null ? '' : v; });
  }
  function busy(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>' + (text || 'Saving…'); }
    else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  }
  function fillSelect(sel, options, o) {
    o = o || {}; const cur = sel.value;
    sel.innerHTML = (o.placeholder !== undefined ? '<option value="">' + esc(o.placeholder) + '</option>' : '') + options.map(x => { const v = typeof x === 'object' ? x.value : x, l = typeof x === 'object' ? x.label : x; return '<option value="' + esc(v) + '">' + esc(l) + '</option>'; }).join('');
    if (cur && $$('option', sel).some(op => op.value === cur)) sel.value = cur;
  }
  let unsavedFn = null;
  window.addEventListener('beforeunload', e => { if (unsavedFn && unsavedFn()) { e.preventDefault(); e.returnValue = ''; } });
  const guardUnsaved = (fn) => { unsavedFn = fn; };

  /* ---------------- tabs: remember the open tab in the URL hash ---------------- */
  function tabsFromHash() {
    $$('[data-bs-toggle="tab"]').forEach(b => b.addEventListener('shown.bs.tab', () => { history.replaceState(null, '', location.pathname + location.search + b.dataset.bsTarget); }));
    if (location.hash) { const b = $('[data-bs-toggle="tab"][data-bs-target="' + location.hash + '"]'); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); }
  }

  /* ---------------- DataTable ---------------- */
  class DataTable {
    constructor(o) {
      this.o = Object.assign({ pageSize: (Svc.db().settings.prefs.pageSize || 10), emptyText: 'Nothing to show here yet.', emptyIcon: 'bi-inbox' }, o);
      this.el = typeof o.el === 'string' ? $(o.el) : o.el;
      this.page = 1; this.q = ''; this.sort = o.defaultSort ? { key: o.defaultSort.key, dir: o.defaultSort.dir || 'asc' } : null;
      this.el.innerHTML = '<div class="table-responsive"><table class="table erp-table align-middle"><thead></thead><tbody></tbody></table></div><div class="table-footer"></div>';
      this.thead = $('thead', this.el); this.tbody = $('tbody', this.el); this.foot = $('.table-footer', this.el);
      if (o.search) { const s = typeof o.search === 'string' ? $(o.search) : o.search; if (s) s.addEventListener('input', debounce(() => { this.q = s.value.trim().toLowerCase(); this.page = 1; this.render(); }, 150)); }
      (o.filters || []).forEach(f => { const e = typeof f.el === 'string' ? $(f.el) : f.el; f.node = e; if (e) e.addEventListener('change', () => { this.page = 1; this.render(); }); });
      this.el.addEventListener('click', ev => {
        const sb = ev.target.closest('.sort-btn'); if (sb) { const k = sb.dataset.key; this.sort = (this.sort && this.sort.key === k && this.sort.dir === 'asc') ? { key: k, dir: 'desc' } : { key: k, dir: 'asc' }; this.render(); return; }
        const pg = ev.target.closest('[data-page]'); if (pg && this.el.contains(pg) && !pg.closest('.disabled')) { this.page = +pg.dataset.page; this.render(); this.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
        const act = ev.target.closest('[data-act]');
        if (act && this.o.onAction) { ev.stopPropagation(); const row = this.all().find(r => String(r[this.o.idKey || 'id']) === act.dataset.id); this.hideTips(); this.o.onAction(act.dataset.act, row, act); return; }
        const tr = ev.target.closest('tr.clickable'); if (tr && this.o.onRowClick && !ev.target.closest('a,button,input,select')) { const row = this.all().find(r => String(r[this.o.idKey || 'id']) === tr.dataset.id); this.o.onRowClick(row); }
      });
      this.el.addEventListener('keydown', ev => { const tr = ev.target.closest && ev.target.closest('tr.clickable'); if (tr && ev.key === 'Enter' && this.o.onRowClick) { const row = this.all().find(r => String(r[this.o.idKey || 'id']) === tr.dataset.id); this.o.onRowClick(row); } });
      this.render();
    }
    hideTips() { $$('.tooltip').forEach(t => t.remove()); }
    all() { return typeof this.o.data === 'function' ? this.o.data() : this.o.data; }
    rows() {
      let rows = this.all().slice();
      if (this.q) { const st = this.o.searchText || (r => Object.values(r).filter(v => typeof v !== 'object').join(' ')); rows = rows.filter(r => st(r).toLowerCase().includes(this.q)); }
      (this.o.filters || []).forEach(f => { const v = f.node ? f.node.value : ''; if (v !== '' && v != null) rows = rows.filter(r => f.test(r, v)); });
      if (this.sort) {
        const col = this.o.columns.find(c => c.key === this.sort.key); const val = col && col.value ? col.value : r => r[this.sort.key]; const d = this.sort.dir === 'asc' ? 1 : -1;
        rows.sort((a, b) => { let x = val(a), y = val(b); if (x == null) x = ''; if (y == null) y = ''; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * d; });
      }
      return rows;
    }
    render() {
      const cols = this.o.columns, rows = this.rows(), size = this.o.pageSize, pages = Math.max(1, Math.ceil(rows.length / size));
      if (this.page > pages) this.page = pages;
      this.thead.innerHTML = '<tr>' + cols.map(c => {
        const sortable = c.sortable !== false && c.key && !c.noSort; const active = this.sort && this.sort.key === c.key;
        const aria = active ? (this.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
        const icon = active ? (this.sort.dir === 'asc' ? 'bi-sort-up' : 'bi-sort-down') : 'bi-arrow-down-up';
        return '<th scope="col" class="' + (c.align === 'end' ? 'text-end' : c.align === 'center' ? 'text-center' : '') + '"' + (sortable ? ' aria-sort="' + aria + '"' : '') + '>' + (sortable ? '<button type="button" class="sort-btn' + (c.align === 'end' ? ' flex-row-reverse' : '') + '" data-key="' + esc(c.key) + '" title="Sort by ' + esc(c.label) + '">' + esc(c.label) + '<i class="bi ' + icon + '"></i></button>' : esc(c.label)) + '</th>';
      }).join('') + '</tr>';
      const start = (this.page - 1) * size, slice = rows.slice(start, start + size);
      if (!slice.length) {
        this.tbody.innerHTML = '<tr><td colspan="' + cols.length + '"><div class="empty-state"><i class="bi ' + this.o.emptyIcon + '"></i><strong>' + (this.q || this.hasFilter() ? 'No matching records' : esc(this.o.emptyTitle || 'No records yet')) + '</strong>' + (this.q || this.hasFilter() ? 'Try a different search or clear the filters.' : esc(this.o.emptyText)) + '</div></td></tr>';
      } else {
        this.tbody.innerHTML = slice.map(r => '<tr data-id="' + esc(r[this.o.idKey || 'id']) + '"' + (this.o.onRowClick ? ' class="clickable ' + (this.o.rowClass ? this.o.rowClass(r) : '') + '" tabindex="0"' : (this.o.rowClass ? ' class="' + this.o.rowClass(r) + '"' : '')) + '>' +
          cols.map(c => '<td class="' + (c.align === 'end' ? 'text-end ' : c.align === 'center' ? 'text-center ' : '') + (c.nowrap ? 'text-nowrap ' : '') + (c.cls || '') + '">' + (c.render ? c.render(r) : esc(r[c.key])) + '</td>').join('') + '</tr>').join('');
      }
      const from = rows.length ? start + 1 : 0, to = Math.min(rows.length, start + size);
      let pager = '';
      if (pages > 1) {
        const set = new Set([1, pages, this.page - 1, this.page, this.page + 1]); const list = [...set].filter(p => p >= 1 && p <= pages).sort((a, b) => a - b);
        pager = '<nav aria-label="Pages"><ul class="pagination pagination-sm">' + '<li class="page-item ' + (this.page === 1 ? 'disabled' : '') + '"><button class="page-link" data-page="' + (this.page - 1) + '" aria-label="Previous page"><i class="bi bi-chevron-left"></i></button></li>' +
          list.map((p, i) => (i && p - list[i - 1] > 1 ? '<li class="page-item disabled"><span class="page-link">…</span></li>' : '') + '<li class="page-item ' + (p === this.page ? 'active' : '') + '"><button class="page-link" data-page="' + p + '"' + (p === this.page ? ' aria-current="page"' : '') + '>' + p + '</button></li>').join('') +
          '<li class="page-item ' + (this.page === pages ? 'disabled' : '') + '"><button class="page-link" data-page="' + (this.page + 1) + '" aria-label="Next page"><i class="bi bi-chevron-right"></i></button></li></ul></nav>';
      }
      this.foot.innerHTML = '<div>' + (rows.length ? 'Showing <strong>' + from + '–' + to + '</strong> of <strong>' + rows.length + '</strong>' : 'No records') + '</div>' + pager;
      this.count = rows.length;
      if (this.o.onRender) this.o.onRender(rows);
    }
    hasFilter() { return (this.o.filters || []).some(f => f.node && f.node.value); }
    refresh() { this.render(); }
    exportCSV(name) {
      const cols = this.o.columns.filter(c => !c.noExport && c.label);
      exportCSV(name || 'export', cols.map(c => c.label), this.rows().map(r => cols.map(c => c.export ? c.export(r) : (c.value ? c.value(r) : r[c.key]))));
    }
  }
  const iconBtn = (act, id, icon, label, cls) => '<button type="button" class="btn btn-sm btn-icon ' + (cls || 'btn-outline-secondary') + '" data-act="' + act + '" data-id="' + esc(id) + '" data-bs-toggle="tooltip" title="' + esc(label) + '" aria-label="' + esc(label) + '"><i class="bi ' + icon + '"></i></button>';

  /* ---------------- Combo: searchable dropdown (products, customers...) ---------------- */
  function combo(input, o) {
    const list = html('<div class="combo-list" role="listbox"></div>'); body.appendChild(list);
    let items = [], idx = -1, current = null;
    input.setAttribute('autocomplete', 'off'); input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false');
    const place = () => { const r = input.getBoundingClientRect(); list.style.left = r.left + 'px'; list.style.minWidth = Math.max(r.width, 280) + 'px'; const below = window.innerHeight - r.bottom; if (below < 240 && r.top > below) { list.style.top = 'auto'; list.style.bottom = (window.innerHeight - r.top + 4) + 'px'; } else { list.style.bottom = 'auto'; list.style.top = (r.bottom + 4) + 'px'; } };
    const draw = () => {
      const q = input.value.trim().toLowerCase(); const all = o.items();
      items = current && input.value === current.label && !o.alwaysAll ? all : all;
      const words = q.split(/\s+/).filter(Boolean);
      items = all.filter(it => !words.length || words.every(w => (it.label + ' ' + (it.sub || '') + ' ' + (it.keywords || '')).toLowerCase().includes(w))).slice(0, 40);
      idx = items.length ? 0 : -1;
      list.innerHTML = (items.length ? items.map((it, i) => '<div class="combo-item ' + (i === idx ? 'active' : '') + '" role="option" data-i="' + i + '"><div><div class="c-main">' + esc(it.label) + '</div>' + (it.sub ? '<div class="c-sub">' + esc(it.sub) + '</div>' : '') + '</div>' + (it.right ? '<div class="c-right">' + it.right + '</div>' : '') + '</div>').join('') : '<div class="combo-empty">' + esc(o.emptyText || 'Nothing found. Try another word.') + '</div>') +
        (o.addNew ? '<div class="combo-add"><div class="combo-item" data-add><div class="c-main"><i class="bi bi-plus-circle me-1"></i>' + esc(o.addNew.label) + '</div></div></div>' : '');
    };
    const open = () => { draw(); place(); list.classList.add('show'); input.setAttribute('aria-expanded', 'true'); };
    const close = () => { list.classList.remove('show'); input.setAttribute('aria-expanded', 'false'); };
    const choose = (it) => { current = it; input.value = it.label; input.dataset.value = it.id; clearInvalid(input); close(); if (o.onSelect) o.onSelect(it); input.dispatchEvent(new Event('combo-change', { bubbles: true })); };
    const mark = () => { $$('.combo-item[data-i]', list).forEach((e, i) => e.classList.toggle('active', i === idx)); const a = $('.combo-item.active', list); if (a) a.scrollIntoView({ block: 'nearest' }); };
    input.addEventListener('focus', () => { input.select(); open(); });
    input.addEventListener('input', () => { if (current && input.value !== current.label) { current = null; input.dataset.value = ''; if (o.onClear) o.onClear(); } open(); });
    input.addEventListener('blur', () => setTimeout(() => { close(); if (!current && input.dataset.value === '' && input.value && !o.free) { /* leave typed text; validation will ask to choose */ } }, 160));
    input.addEventListener('keydown', e => {
      if (!list.classList.contains('show') && (e.key === 'ArrowDown')) { open(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); mark(); }
      else if (e.key === 'Enter' && list.classList.contains('show') && items[idx]) { e.preventDefault(); choose(items[idx]); }
      else if (e.key === 'Escape') close();
    });
    list.addEventListener('mousedown', e => {
      e.preventDefault(); const add = e.target.closest('[data-add]'); if (add) { close(); o.addNew.onClick(); return; }
      const it = e.target.closest('[data-i]'); if (it) choose(items[+it.dataset.i]);
    });
    window.addEventListener('scroll', () => { if (list.classList.contains('show')) place(); }, true);
    window.addEventListener('resize', () => { if (list.classList.contains('show')) place(); });
    return {
      set(id) { const it = o.items().find(x => x.id === id); if (it) { current = it; input.value = it.label; input.dataset.value = it.id; } else { current = null; input.value = ''; input.dataset.value = ''; } },
      get() { return input.dataset.value || ''; }, clear() { current = null; input.value = ''; input.dataset.value = ''; }, input, destroy() { list.remove(); }
    };
  }

  /* ---------------- export / print ---------------- */
  function download(name, mime, content) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function exportCSV(name, headers, rows) {
    const q = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]|^[+\-](?![\d\s.,]*$)/.test(v)) v = "'" + v;   /* Excel must not run text as a formula */ return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    download(name.replace(/\.csv$/, '') + '.csv', 'text/csv;charset=utf-8', '﻿' + [headers].concat(rows).map(r => r.map(q).join(',')).join('\r\n'));
    toast('Your file "' + name + '.csv" was downloaded. Open it with Excel.', 'success', 'Export ready');
  }
  function printHtml(content, o) {
    o = o || {};
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f); const d = f.contentWindow.document;
    const abs = p => new URL(ROOT + p, location.href).href;
    d.open(); d.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(o.title || 'Print') + '</title>' +
      '<link rel="stylesheet" href="' + abs('assets/vendor/bootstrap/css/bootstrap.min.css') + '"><link rel="stylesheet" href="' + abs('assets/css/style.css') + '"><link rel="stylesheet" href="' + abs('assets/css/invoice.css') + '">' +
      '<style>@page{size:' + (o.pageSize || 'A4') + ';margin:' + (o.margin != null ? o.margin : '8mm') + '} html,body{background:#fff!important;margin:0}.invoice-sheet,.receipt{box-shadow:none!important}' + (o.css || '') + '</style></head><body>' + content + '</body></html>'); d.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 2000); } };
    let done = false; const fire = () => { if (!done) { done = true; setTimeout(go, 250); } };
    f.onload = fire; setTimeout(fire, 1500);
  }

  /* ---------------- chart defaults ---------------- */
  const palette = { navy: '#202429', blue: '#c46b45', sky: '#b9a58a', green: '#27856a', amber: '#d69a42', red: '#c65c5c', grey: '#9a9da2', teal: '#6389a8' };
  function chartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.font.family = '"Inter","Segoe UI",system-ui,sans-serif'; Chart.defaults.font.size = 12; Chart.defaults.color = '#5b6776';
    Chart.defaults.plugins.legend.labels.usePointStyle = true; Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.maintainAspectRatio = false; Chart.defaults.plugins.tooltip.padding = 10; Chart.defaults.plugins.tooltip.cornerRadius = 8;
  }
  const compact = n => { n = Math.abs(n); return n >= 1e7 ? (n / 1e7).toFixed(1) + ' Cr' : n >= 1e5 ? (n / 1e5).toFixed(1) + ' L' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'K' : String(n); };

  /* ---------------- layout shell ---------------- */
  function buildShell() {
    const u = Svc.currentUser(), co = Svc.db().settings.company, page = body.dataset.page;
    body.classList.add('role-' + u.role);
    if (Svc.db().settings.prefs.sidebarCollapsed || localStorage.getItem('mederp_sidebar') === '1') body.classList.add('sidebar-collapsed');
    const items = window.NAV_ITEMS.filter(n => n.group || (Perm.can(n.module, n.action || 'view') || (n.alt && Perm.can(n.alt[0], n.alt[1]))));
    const pend = (Perm.can('invoices', 'approve') ? Svc.db().returns.filter(r => r.status === 'Pending Approval').length : 0) + (Perm.can('inventory', 'approve') ? Svc.db().adjustments.filter(a => a.status === 'Pending Approval').length : 0);
    let nav = '', lastGroup = null;
    items.forEach((n, i) => {
      if (n.group) { const next = items[i + 1]; if (next && !next.group) nav += '<div class="nav-group-label">' + esc(n.group) + '</div>'; return; }
      nav += '<a class="side-link ' + (n.child ? 'child ' : '') + (n.key === page ? 'active' : '') + '" href="' + url(n.href) + '" title="' + esc(n.label) + '"' + (n.key === page ? ' aria-current="page"' : '') + '><i class="bi ' + n.icon + '"></i><span class="lbl">' + esc(n.label) + '</span>' + (n.key === 'approvals' && pend ? '<span class="side-badge" aria-label="' + pend + ' waiting">' + pend + '</span>' : '') + '</a>';
    });
    const notes = Svc.notifications();
    const switchItems = Svc.db().users.filter(x => x.status === 'Active').map(x => '<li><a class="dropdown-item d-flex align-items-center gap-2" href="#" data-switch="' + x.id + '"><i class="bi ' + (x.id === u.id ? 'bi-check-circle-fill text-success' : 'bi-person') + '"></i><span>' + esc(x.name) + '<br><small class="text-muted">' + (x.role === 'admin' ? 'Admin' : 'Data Entry Operator') + '</small></span></a></li>').join('');
    const crumbs = [];
    if (page === 'dashboard') crumbs.push('<li class="breadcrumb-item active" aria-current="page">Dashboard</li>');
    else {
      crumbs.push('<li class="breadcrumb-item"><a href="' + url('index.html') + '">Home</a></li>');
      if (body.dataset.parent) crumbs.push('<li class="breadcrumb-item"><a href="' + url(body.dataset.parentHref) + '">' + esc(body.dataset.parent) + '</a></li>');
      crumbs.push('<li class="breadcrumb-item active" aria-current="page">' + esc(body.dataset.title || '') + '</li>');
    }
    const shell = html('<div class="app-shell"><a href="#mainContent" class="skip-link">Skip to main content</a>' +
      '<aside class="sidebar" id="sidebar" aria-label="Main menu"><a class="sidebar-brand" href="' + url('index.html') + '"><div class="brand-logo">' + (co.logo ? '<img src="' + esc(co.logo) + '" alt="">' : '<i class="bi bi-heart-pulse-fill"></i>') + '</div><div class="brand-text"><strong>' + esc(co.name.split(' ').slice(0, 2).join(' ')) + '</strong><small>Business Manager</small></div></a>' +
      '<nav class="sidebar-nav">' + nav + '</nav>' +
      '<div class="sidebar-user"><div class="avatar">' + esc(initials(u.name)) + '</div><div class="meta"><strong>' + esc(u.name) + '</strong><small>' + esc(u.role === 'admin' ? 'Admin — Business Owner' : 'Data Entry Operator') + '</small></div></div></aside>' +
      '<div class="sidebar-backdrop" id="backdrop"></div>' +
      '<div class="main-wrap"><header class="topbar">' +
      '<button class="icon-btn" id="sidebarToggle" type="button" aria-label="Show or hide menu" title="Show or hide menu"><i class="bi bi-list"></i></button>' +
      '<nav aria-label="Breadcrumb"><ol class="breadcrumb">' + crumbs.join('') + '</ol></nav>' +
      '<div class="global-search"><i class="bi bi-search"></i><input id="globalSearch" type="search" class="form-control" placeholder="Search invoices, products, customers…" aria-label="Search" autocomplete="off"><div class="search-results" id="searchResults" role="listbox"></div></div>' +
      '<button class="btn btn-help" type="button" id="helpBtn" data-bs-toggle="tooltip" title="Step-by-step help: how to create invoices and add stock"><i class="bi bi-question-circle"></i><span>Help</span></button>' +
      '<span class="date-chip"><i class="bi bi-calendar3"></i>' + esc(longDate(new Date())) + '</span>' +
      '<span class="demo-chip" data-bs-toggle="tooltip" title="' + esc(APP_CONFIG.DEMO_NOTICE) + '">TEST MODE</span>' +
      '<div class="dropdown"><button class="icon-btn" type="button" data-bs-toggle="dropdown" aria-label="Notifications (' + notes.length + ')" title="Notifications"><i class="bi bi-bell"></i>' + (notes.length ? '<span class="dot">' + notes.length + '</span>' : '') + '</button>' +
      '<ul class="dropdown-menu dropdown-menu-end"><li><h6 class="dropdown-header">Things that need attention</h6></li>' + (notes.length ? notes.map(n => '<li><a class="dropdown-item notif-item" href="' + url(n.href) + '"><i class="bi ' + n.icon + ' ' + (n.tone === 'red' ? 'text-danger' : 'text-warning') + '"></i><span>' + esc(n.text) + '</span></a></li>').join('') : '<li><span class="dropdown-item-text text-muted"><i class="bi bi-check-circle text-success me-1"></i>All clear. Nothing needs attention.</span></li>') + '</ul></div>' +
      '<div class="dropdown"><button class="btn d-flex align-items-center gap-2 p-1" type="button" data-bs-toggle="dropdown" aria-label="User menu"><span class="avatar" style="width:36px;height:36px">' + esc(initials(u.name)) + '</span><i class="bi bi-chevron-down d-none d-md-inline small"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end"><li class="px-3 py-2"><strong>' + esc(u.name) + '</strong><br><small class="text-muted">' + esc(u.role === 'admin' ? 'Admin — Business Owner' : 'Data Entry Operator') + '</small></li><li><hr class="dropdown-divider"></li>' +
      (Perm.isAdmin() ? '<li><a class="dropdown-item" href="' + url('pages/activity-logs.html') + '"><i class="bi bi-clock-history me-2"></i>Activity Logs</a></li><li><a class="dropdown-item" href="' + url('pages/settings.html') + '"><i class="bi bi-gear me-2"></i>Settings</a></li><li><hr class="dropdown-divider"></li>' : '') +
      '<li><h6 class="dropdown-header">Demo only: switch role to test</h6></li>' + switchItems + '<li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="' + url('login.html') + '"><i class="bi bi-box-arrow-right me-2"></i>Log out</a></li></ul></div>' +
      '</header><main class="page-content" id="mainContent" tabindex="-1"></main><footer class="page-footer">' + esc(co.name) + ' · Frontend demo — data is stored in this browser only and is not secure.</footer></div></div>');
    const content = document.getElementById('pageContent');
    // modals must live directly under <body> so they always stack above everything
    $$('.modal, .offcanvas', content).forEach(m => body.appendChild(m));
    body.insertBefore(shell, body.firstChild);
    const main = $('#mainContent', shell); content.hidden = false; main.appendChild(content);
    body.classList.remove('loading');

    /* sidebar behaviour */
    const isMobile = () => window.matchMedia('(max-width: 991.98px)').matches;
    $('#sidebarToggle').addEventListener('click', () => {
      if (isMobile()) body.classList.toggle('drawer-open'); else { body.classList.toggle('sidebar-collapsed'); try { localStorage.setItem('mederp_sidebar', body.classList.contains('sidebar-collapsed') ? '1' : '0'); } catch (e) {} }
    });
    $('#backdrop').addEventListener('click', () => body.classList.remove('drawer-open'));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') body.classList.remove('drawer-open'); });
    $$('.side-link', shell).forEach(a => a.addEventListener('click', () => body.classList.remove('drawer-open')));
    $$('[data-switch]', shell).forEach(a => a.addEventListener('click', e => { e.preventDefault(); Svc.setCurrentUser(a.dataset.switch); Svc.log('Demo role switched', 'Users', a.dataset.switch, u.name, Svc.userName(a.dataset.switch)); location.href = url('index.html'); }));

    /* global search */
    const inp = $('#globalSearch'), box = $('#searchResults');
    const runSearch = debounce(() => {
      const res = Svc.search(inp.value); if (inp.value.trim().length < 2) { box.classList.remove('show'); return; }
      let h = '', g = ''; res.forEach(r => { if (r.group !== g) { g = r.group; h += '<div class="grp">' + esc(g) + '</div>'; } h += '<a href="' + url(r.href) + '"><i class="bi ' + r.icon + '"></i><span><strong>' + esc(r.label) + '</strong><br><small class="text-muted">' + esc(r.sub) + '</small></span></a>'; });
      box.innerHTML = h || '<div class="none">No results for "' + esc(inp.value) + '".</div>'; box.classList.add('show');
    }, 180);
    inp.addEventListener('input', runSearch);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $('a', box); if (a) location.href = a.href; } if (e.key === 'Escape') { box.classList.remove('show'); inp.blur(); } });
    document.addEventListener('click', e => { if (!e.target.closest('.global-search')) box.classList.remove('show'); });
  }

  /* hide elements the user may not use: data-perm="module:action" */
  function applyPerms(root) {
    $$('[data-perm]', root || document).forEach(el => { const [m, a] = el.dataset.perm.split(':'); el.hidden = !Perm.can(m, a || 'view'); if (el.hidden) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden'); });
    $$('[data-admin-only]', root || document).forEach(el => { el.hidden = !Perm.isAdmin(); });
  }

  function restricted() {
    const c = document.getElementById('pageContent'); const mods = Perm.isAdmin() ? '' : '';
    c.innerHTML = '<div class="restricted"><i class="bi bi-shield-lock"></i><h1 class="h4 mt-3">You do not have access to this page</h1><p class="text-muted">Your role does not include <strong>' + esc(body.dataset.title || 'this page') + '</strong>. If you need it, please ask the Admin to give you permission.</p><a class="btn btn-primary" href="' + url('index.html') + '"><i class="bi bi-house me-1"></i>Go to Dashboard</a></div>';
  }

  function boot() {
    try { Svc.db(); } catch (e) { console.error(e); }
    chartDefaults();
    if (body.dataset.bare) { const pc = document.getElementById('pageContent'); if (pc) pc.hidden = false; readyFns.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); return; }
    buildShell();
    const cu = Svc.currentUser();
    if (cu && cu.status !== 'Active') {   // a switched-off account sees nothing, not even the dashboard
      document.getElementById('pageContent').innerHTML = '<div class="restricted"><i class="bi bi-shield-lock"></i><h1 class="h4 mt-3">Your account is switched off</h1><p class="text-muted">Please ask the Admin to switch your account back on.</p></div>'; return;
    }
    const mod = body.dataset.module;
    if (mod && !Perm.can(mod, 'view')) { restricted(); return; }
    applyPerms();
    // delegated tooltips (work on dynamically created buttons too)
    try { new bootstrap.Tooltip(document.body, { selector: '[data-bs-toggle="tooltip"]', container: 'body', trigger: 'hover focus' }); } catch (e) {}
    readyFns.forEach(fn => { try { fn(); } catch (e) { console.error(e); toast('This page hit a problem: ' + e.message, 'error'); } });
    applyPerms();
  }

  /* ---------------- Help guide: "How do I…?" (plain steps for new staff) ---------------- */
  function openHelp(startId) {
    const can = p => { const a = p.split(':'); return Perm.can(a[0], a[1]); };
    const all = [
      { id: 'purchase', icon: 'bi-bag-plus', title: 'Create a purchase invoice', sub: 'You bought goods from a supplier', perm: 'purchases:create', go: 'pages/invoice-create.html?type=purchase', goText: 'Start a purchase invoice',
        steps: ['Click <b>Purchases</b> in the menu, then <b>New Purchase Invoice</b>.', 'Under <b>Which supplier?</b> type the supplier name and pick it from the list. No supplier yet? Click <b>Add new</b>.', 'Under <b>Products</b> type a product name or code and press <b>Enter</b>. The price fills in by itself. Type the <b>Quantity</b>.', 'Need more products? Click <b>Add another product</b>.', 'If you paid something already, type it in <b>Amount paid now</b>. The balance is worked out for you.', 'Click <b>Submit Invoice</b>. Not ready? Click <b>Save as Draft</b> and finish later.'] },
      { id: 'sales', icon: 'bi-cart-plus', title: 'Create a sales invoice', sub: 'You sold goods to a customer', perm: 'sales:create', go: 'pages/invoice-create.html?type=sales', goText: 'Start a sales invoice',
        steps: ['Click <b>Sales</b> in the menu, then <b>New Sales Invoice</b>.', 'Under <b>Who is buying?</b> type the customer name or phone and pick them from the list. New customer? Click <b>Add new</b>.', 'Under <b>Products</b> type a product name or code and press <b>Enter</b>. Set the <b>Quantity</b>. A warning appears if there is not enough stock.', 'Add a <b>Discount %</b> if you give one. Totals are calculated automatically.', 'Type the money received in <b>Amount received now</b> (leave 0 if nothing was paid).', 'Click <b>Submit Invoice</b>. Stock goes down as soon as you submit.'] },
      { id: 'stock', icon: 'bi-plus-slash-minus', title: 'Add stock', sub: 'Put products into the stock list', perm: 'inventory:create', go: 'pages/inventory.html', goText: 'Open Inventory',
        steps: ['<b>Stock you bought:</b> make a <b>Purchase Invoice</b>. Stock goes up as soon as you submit it.', '<b>Stock you made:</b> open <b>Manufacturing</b>, create a production order and complete it.', '<b>Any other stock</b> (for example, stock you found in a count): open <b>Inventory</b> and click <b>Add / Remove Stock</b>.', 'Choose the product, choose <b>Add stock</b>, type the quantity and a short reason. Click <b>Save</b>.', 'Your entry may need Admin approval. Watch the status on the <b>Stock Adjustments</b> tab.'] },
      { id: 'submit', icon: 'bi-send-check', title: 'Submit an invoice', sub: 'Create it and it is done', perm: 'invoices:create', go: 'pages/invoices.html', goText: 'See my invoices',
        steps: ['Fill in the invoice. Fields marked with a red <b>*</b> are required.', 'Check the <b>Grand Total</b> and <b>Remaining Balance</b> in the box on the right.', 'Click <b>Submit Invoice</b>, read the summary and click <b>Yes, submit</b>.', 'The invoice is saved as <b>Submitted</b> at once. Stock and accounts update automatically. Nobody needs to approve it.', 'To keep working on it later, use <b>Save as Draft</b>. A draft does not change stock or accounts.'] },
      { id: 'payment', icon: 'bi-cash-coin', title: 'Record a payment', sub: 'A customer paid you, or you paid a supplier', perm: 'accounts:create', go: 'pages/accounts.html', goText: 'Open Accounts & Finance',
        steps: ['Open <b>Accounts & Finance</b>, then click <b>Record Payment Received</b> (a customer paid you) or <b>Record Payment Made</b> (you paid a supplier).', 'Choose the name and the invoice. The amount is filled in; change it for a part payment.', 'Click <b>Save</b>. The invoice shows <b>Partial</b> or <b>Paid</b> and the balance updates.'] }
    ].filter(g => can(g.perm));
    if (!all.length) { toast('No guides are available for your role.', 'info'); return; }
    const first = all.find(g => g.id === startId) || all[0];
    const old = document.getElementById('helpModal'); if (old) old.remove();
    const m = html('<div class="modal fade" id="helpModal" tabindex="-1" aria-labelledby="helpTitle"><div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable"><div class="modal-content">' +
      '<div class="modal-header"><h2 class="modal-title" id="helpTitle"><i class="bi bi-question-circle me-2 text-primary"></i>How do I…?</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close help"></button></div>' +
      '<div class="modal-body"><div class="row g-3"><div class="col-md-4"><div class="help-list" role="tablist" aria-label="Help topics">' +
      all.map(g => '<button type="button" class="help-topic" role="tab" data-g="' + g.id + '" aria-selected="false"><i class="bi ' + g.icon + '"></i><span><strong>' + g.title + '</strong><small>' + g.sub + '</small></span></button>').join('') +
      '</div></div><div class="col-md-8"><div id="helpPane" role="tabpanel" aria-live="polite"></div></div></div></div>' +
      '<div class="modal-footer"><small class="text-muted me-auto">Tip: red <b class="text-danger">*</b> means the field is required. Hover over any icon to see what it does.</small><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button></div></div></div></div>');
    body.appendChild(m);
    const show = id => {
      const g = all.find(x => x.id === id);
      m.querySelectorAll('.help-topic').forEach(b => { const on = b.dataset.g === id; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
      m.querySelector('#helpPane').innerHTML = '<h3 class="h5 mb-1">' + g.title + '</h3><p class="text-muted mb-3">' + g.sub + '</p><ol class="help-steps">' + g.steps.map(t => '<li>' + t + '</li>').join('') + '</ol><a class="btn btn-primary mt-2" href="' + url(g.go) + '"><i class="bi bi-arrow-right-circle me-1"></i>' + g.goText + '</a>';
    };
    m.querySelectorAll('.help-topic').forEach(b => b.onclick = () => show(b.dataset.g));
    show(first.id);
    const inst = new bootstrap.Modal(m); m.addEventListener('hidden.bs.modal', () => { inst.dispose(); m.remove(); }); inst.show();
  }
  document.addEventListener('click', e => { const t = e.target.closest('#helpBtn, [data-help]'); if (t) { e.preventDefault(); openHelp(t.dataset.help); } });

  window.App = {
    root: ROOT, url, $, $$, esc, num, money, date, time, dateTime, initials, param, debounce, html, badge, toast, palette, compact, pad,
    openModal, closeModal, modalOf, confirm: confirmDialog, askText, validate, setInvalid, clearInvalid, formData, fillForm, busy, fillSelect, guardUnsaved, tabsFromHash,
    restricted, help: openHelp, DataTable, iconBtn, combo, exportCSV, download, printHtml, applyPerms, can: (m, a) => Perm.can(m, a),
    ready: fn => readyFns.push(fn)
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
