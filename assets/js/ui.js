/* Presentation-only enhancements. No business logic lives here. */
window.addEventListener('load', () => {
  const side = document.getElementById('sidebar');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (side) {
    side.querySelectorAll('.nav-group-label').forEach(label => {
      const name = label.textContent, key = 'ui_nav_' + name;
      const btn = document.createElement('button'), sec = document.createElement('div'), inner = document.createElement('div');
      btn.type = 'button'; btn.className = 'nav-group-label'; btn.innerHTML = '<span></span><i class="bi bi-chevron-down"></i>'; btn.firstChild.textContent = name;
      sec.className = 'nav-sec'; sec.appendChild(inner);
      while (label.nextElementSibling && !label.nextElementSibling.matches('.nav-group-label')) inner.appendChild(label.nextElementSibling);
      label.replaceWith(btn); btn.after(sec);
      const set = shut => { sec.classList.toggle('shut', shut); btn.setAttribute('aria-expanded', !shut); };
      set(localStorage.getItem(key) === '1' && !inner.querySelector('.active'));
      btn.onclick = () => { const shut = !sec.classList.contains('shut'); set(shut); localStorage.setItem(key, shut ? '1' : '0'); };
    });
    new bootstrap.Tooltip(side, { selector: '.side-link', placement: 'right', customClass: 'nav-tip', container: 'body', trigger: 'hover focus' });

    /* Ctrl/Cmd+K: jump to any page this role can see (copies the sidebar links) */
    const d = document.createElement('dialog'); d.id = 'cmdk'; d.setAttribute('aria-label', 'Go to page');
    d.innerHTML = '<input placeholder="Go to page…" aria-label="Go to page">';
    side.querySelectorAll('.side-link').forEach(l => { const a = document.createElement('a'); a.href = l.href; a.innerHTML = l.querySelector('i').outerHTML; a.append(l.querySelector('.lbl').textContent); d.appendChild(a); });
    document.body.appendChild(d);
    const input = d.querySelector('input'), links = [...d.querySelectorAll('a')];
    const filter = () => { let first = true; links.forEach(a => { a.hidden = !a.textContent.toLowerCase().includes(input.value.toLowerCase()); a.classList.toggle('first', !a.hidden && first); if (!a.hidden) first = false; }); };
    input.oninput = filter;
    input.onkeydown = e => { if (e.key === 'Enter') d.querySelector('a.first')?.click(); };
    d.onclick = e => { if (e.target === d) d.close(); };
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('.modal.show')) { e.preventDefault(); if (!d.open) { input.value = ''; filter(); d.showModal(); } } });
  }
  /* lead with revenue when this role sees it, and close any gap in the last row */
  const grid = document.getElementById('dCards');
  if (grid) {
    const lead = [...grid.children].find(c => !c.hidden && c.textContent.includes('Monthly Revenue'));
    if (lead) grid.prepend(lead);
    const cards = [...grid.children].filter(c => !c.hidden), cols = matchMedia('(max-width: 991.98px)').matches ? 2 : 4;
    const rest = (cards.length + 3) % cols;
    if (cards.length > 4 && rest) cards.at(-1).style.gridColumn = 'span ' + (cols - rest + 1);
  }
  /* count up dashboard figures, always ending on the exact original text */
  if (!still) document.querySelectorAll('#dCards .stat-value').forEach(el => {
    const text = el.textContent, m = text.match(/\d[\d,]*(\.\d+)?/); if (!m || el.children.length) return;
    const end = +m[0].replace(/,/g, ''), t0 = performance.now();
    const step = t => { const p = Math.min((t - t0) / 700, 1); el.textContent = p < 1 ? text.replace(m[0], Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US')) : text; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
});

/* Keyboard-first entry: Enter moves to the next field (like Tab) in every form.
   Skips textareas, buttons and search boxes. Choosing from a list with Enter also moves on. */
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (!t || !t.matches || !t.matches('input, select') || t.matches('[type=search],[type=submit],[type=button],[type=checkbox],[type=radio],[type=file],[type=hidden]')) return;
  if (t.closest('#cmdk, .dropdown-menu, .global-search, .table-toolbar, .search-box')) return;
  const picked = e.defaultPrevented;                       // a list item was just chosen with Enter
  if (picked && t.getAttribute('role') !== 'combobox') return;
  const scope = t.closest('form, .modal-content, main') || document;
  const ok = el => !el.disabled && !el.readOnly && el.tabIndex >= 0 && el.offsetParent !== null && el.matches('input:not([type=hidden]):not([type=search]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]), select, textarea');
  const fields = [...scope.querySelectorAll('input, select, textarea')].filter(el => ok(el) || el === t);
  const go = () => {
    /* last box of a product row: start the next product row */
    const row = t.closest('.items-table tr');
    const add = scope.querySelector('[data-add]');
    if (row && add && !row.nextElementSibling && [...row.querySelectorAll('input')].filter(ok).pop() === t && row.querySelector('input[data-value]:not([data-value=""])')) { add.click(); return; }
    const next = fields[fields.indexOf(t) + 1];
    if (next) { next.focus(); if (next.select && next.type !== 'date' && next.tagName !== 'SELECT') try { next.select(); } catch (x) {} }
    else if (t.form && t.form.id === 'invForm') document.getElementById('submitBtn')?.focus();
    else return false;
  };
  if (picked) { setTimeout(() => { if (document.activeElement === t) go(); }, 0); return; }
  if (go() !== false) e.preventDefault();
}, false);
