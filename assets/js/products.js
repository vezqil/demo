/* Products: list, add / edit, view details. Business rules live in Svc.saveProduct / Svc.deleteProduct. */
window.ProductUI = (function () {
  const ICONS = { 'Surgical Instruments': 'bi-scissors', 'Hospital Beds': 'bi-hospital', 'Medical Furniture': 'bi-door-closed', 'Hospital Equipment': 'bi-heart-pulse', 'Raw Materials': 'bi-layers', 'Other Medical Supplies': 'bi-bandaid' };
  const thumb = p => '<div class="product-thumb">' + (p.image ? '<img src="' + App.esc(p.image) + '" alt="">' : '<i class="bi ' + (ICONS[p.category] || 'bi-box-seam') + '"></i>') + '</div>';
  return { ICONS, thumb };
})();

App.ready(function () {
  const E = App.esc, $ = App.$, S = Svc.db().settings;
  const form = $('#productForm'), modalEl = $('#productModal');
  let table;

  /* ---------- dropdown fill ---------- */
  App.fillSelect($('#pCat'), S.categories.map(c => c.name), { placeholder: 'All categories' });
  App.fillSelect($('#pfCat'), S.categories.map(c => c.name), { placeholder: 'Choose…' });
  App.fillSelect($('#pfUnit'), S.units, { placeholder: 'Choose…' });
  const fillSubs = (cat, keep) => { const c = S.categories.find(x => x.name === cat); App.fillSelect($('#pfSub'), (c ? c.subs : []), { placeholder: '— none —' }); if (keep) $('#pfSub').value = keep; };
  $('#pfCat').addEventListener('change', () => { fillSubs($('#pfCat').value); suggestCode(); });
  const PREFIX = { 'Surgical Instruments': 'SI', 'Hospital Beds': 'HB', 'Medical Furniture': 'MF', 'Hospital Equipment': 'HE', 'Raw Materials': 'RM', 'Other Medical Supplies': 'OS' };
  function suggestCode() {
    if (form.elements.id.value || form.elements.sku.value.trim()) return; const pre = PREFIX[$('#pfCat').value]; if (!pre) return;
    const nums = Svc.db().products.filter(p => p.sku.startsWith(pre + '-')).map(p => parseInt(p.sku.split('-')[1], 10) || 0); form.elements.sku.value = pre + '-' + ((nums.length ? Math.max.apply(null, nums) : pre.length * 0 + 1000) + 1);
  }

  /* ---------- table ---------- */
  const rows = () => Svc.db().products.map(p => ({ id: p.id, p, stock: Svc.stockOf(p.id), state: Svc.stockStatus(p) }));
  table = new App.DataTable({
    el: '#pTable', data: rows, idKey: 'id', search: '#pSearch', defaultSort: { key: 'name', dir: 'asc' },
    searchText: r => r.p.name + ' ' + r.p.sku + ' ' + r.p.category + ' ' + r.p.subcategory + ' ' + r.p.type,
    filters: [{ el: '#pCat', test: (r, v) => r.p.category === v }, { el: '#pType', test: (r, v) => r.p.type === v }, { el: '#pStock', test: (r, v) => r.state === v }, { el: '#pStatus', test: (r, v) => r.p.status === v }],
    emptyIcon: 'bi-box-seam', emptyTitle: 'No products yet', emptyText: 'Press “Add New Product” to add your first product.',
    onRowClick: r => viewProduct(r.id),
    columns: [
      { key: 'name', label: 'Product', value: r => r.p.name, render: r => '<div class="cell-flex">' + ProductUI.thumb(r.p) + '<div><div class="cell-main">' + E(r.p.name) + '</div><div class="cell-sub">' + E(r.p.sku) + ' · ' + E(r.id) + '</div></div></div>' },
      { key: 'category', label: 'Category', value: r => r.p.category, render: r => E(r.p.category) + '<div class="cell-sub">' + E(r.p.subcategory || '') + '</div>' },
      { key: 'type', label: 'Type', value: r => r.p.type, render: r => E(r.p.type) },
      { key: 'unit', label: 'Unit', value: r => r.p.unit, render: r => E(r.p.unit) },
      { key: 'buy', label: 'Buying price', value: r => r.p.purchasePrice, align: 'end', render: r => '<span class="text-money">' + App.money(r.p.purchasePrice) + '</span>' },
      { key: 'sell', label: 'Selling price', value: r => r.p.sellingPrice, align: 'end', render: r => '<span class="text-money">' + App.money(r.p.sellingPrice) + '</span>' },
      { key: 'stock', label: 'In stock', value: r => r.stock, align: 'end', render: r => '<div class="fw-semibold">' + App.num(r.stock) + ' ' + E(r.p.unit) + '</div>' + App.badge(r.state) },
      { key: 'status', label: 'Status', value: r => r.p.status, render: r => App.badge(r.p.status) },
      { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'View details') + (Perm.can('products', 'edit') ? ' ' + App.iconBtn('edit', r.id, 'bi-pencil', 'Edit product', 'btn-soft') : '') + (Perm.can('products', 'delete') ? ' ' + App.iconBtn('delete', r.id, 'bi-trash3', 'Delete product', 'btn-outline-danger') : '') }
    ],
    onAction: (act, r) => { if (act === 'view') viewProduct(r.id); if (act === 'edit') openForm(r.id); if (act === 'delete') del(r.p); }
  });
  $('#pExport').onclick = () => table.exportCSV('products');
  $('#pAdd').onclick = () => openForm();

  /* ---------- suppliers of one product ---------- */
  const supHost = $('#pfSuppliers');
  const allSuppliers = () => Svc.db().suppliers;
  const supLabel = s => s.name + (s.business ? ' — ' + s.business : '');
  const supOptions = sel => '<option value="">Choose a saved supplier…</option>' + allSuppliers().filter(s => s.status !== 'Inactive' || s.id === sel).map(s => '<option value="' + E(s.id) + '"' + (s.id === sel ? ' selected' : '') + '>' + E(supLabel(s)) + '</option>').join('');
  const supContact = s => s ? [s.phone, s.email, s.address, s.city].filter(Boolean).join(' · ') : '';
  function showContact(row) { row.querySelector('.s-info').textContent = supContact(allSuppliers().find(s => s.id === row.querySelector('.s-id').value)); }
  function addSupplierRow(d) {
    d = d || {};
    const field = (cls, label, col, type, val, ph) => '<div class="' + col + '"><label class="form-label small">' + label + '<input type="' + type + '"' + (type === 'number' ? ' min="0" step="any"' : ' maxlength="120"') + ' class="form-control mt-1 ' + cls + '" value="' + E(val || '') + '" placeholder="' + ph + '"></label></div>';
    const row = App.html('<div class="supplier-row"><div class="row g-2">' +
      '<div class="col-md-7"><label class="form-label small w-100">Supplier<select class="form-select mt-1 s-id">' + supOptions(d.supplierId) + '</select></label><div class="form-text s-info"></div></div>' +
      field('s-price', 'Their price (PKR)', 'col-9 col-md-4', 'number', d.price, '0') +
      '<div class="col-3 col-md-1 text-end pt-4"><button type="button" class="btn btn-icon btn-outline-secondary s-remove" aria-label="Remove supplier" title="Remove supplier"><i class="bi bi-trash3"></i></button></div>' +
      field('s-code', 'Their product code', 'col-sm-4', 'text', d.code, 'Optional') + field('s-lead', 'Delivery time (days)', 'col-sm-4', 'number', d.leadDays, 'Optional') + field('s-min', 'Minimum order', 'col-sm-4', 'number', d.minQty, 'Optional') +
      field('s-note', 'Details', 'col-12', 'text', d.note, 'e.g. brand, quality, warranty, payment terms') + '</div></div>');
    row.querySelectorAll('label.form-label').forEach(l => l.classList.add('w-100'));
    row.querySelector('.s-id').addEventListener('change', () => showContact(row));
    row.querySelector('.s-remove').addEventListener('click', () => row.remove());
    supHost.appendChild(row); showContact(row); return row;
  }
  const readSuppliers = () => Array.from(supHost.children).map(row => { const v = c => row.querySelector(c).value; return { row, supplierId: v('.s-id'), price: v('.s-price'), code: v('.s-code'), leadDays: v('.s-lead'), minQty: v('.s-min'), note: v('.s-note') }; });
  $('#pfAddSupplier').onclick = () => addSupplierRow().querySelector('.s-id').focus();
  $('#pfNewSupplier').hidden = !Perm.can('suppliers', 'create');
  /* One dialog at a time: hide the product form, add the supplier, then come back with everything still filled in. */
  $('#pfNewSupplier').onclick = () => {
    modalEl.addEventListener('hidden.bs.modal', () => {
      PartyModal.open('supplier', null, rec => {
        supHost.querySelectorAll('.s-id').forEach(s => { s.innerHTML = supOptions(s.value); });
        const empty = Array.from(supHost.children).find(r => !r.querySelector('.s-id').value) || addSupplierRow();
        empty.querySelector('.s-id').value = rec.id; showContact(empty);
      });
      document.getElementById('partyModal-supplier').addEventListener('hidden.bs.modal', () => App.openModal(modalEl), { once: true });
    }, { once: true });
    App.closeModal(modalEl);
  };

  /* ---------- add / edit ---------- */
  function openForm(id) {
    const p = id ? Svc.getProduct(id) : null;
    $('#productModalTitle').textContent = p ? 'Edit Product' : 'Add New Product';
    App.fillForm(form, p || { status: 'Active', openingStock: 0 }); fillSubs(p ? p.category : '', p ? p.subcategory : '');
    supHost.innerHTML = ''; ((p && p.suppliers) || []).forEach(addSupplierRow);
    $('#pfOpenWrap').hidden = !!p; $('#pfImg').value = ''; $('#pfImgNote').textContent = p && p.image ? 'A picture is saved. Choose a new file to replace it.' : 'Optional. Small pictures work best.';
    App.openModal(modalEl);
  }
  $('#pfImg').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return; if (!/^image\//.test(f.type)) { App.toast('Please choose a picture file (JPG or PNG).', 'warning'); e.target.value = ''; return; }
    const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 160 / Math.max(im.width, im.height)); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); form.elements.image.value = c.toDataURL('image/jpeg', .8); $('#pfImgNote').textContent = 'Picture ready: ' + f.name; }; im.src = r.result; }; r.readAsDataURL(f);
  });
  form.addEventListener('submit', e => {
    e.preventDefault(); if (!App.validate(form)) return;
    const sups = readSuppliers(), used = {};
    for (const s of sups) {
      const filled = s.supplierId || s.price || s.code || s.note || s.leadDays || s.minQty;
      if (!filled) continue;
      const bad = !s.supplierId ? ['.s-id', 'Choose the supplier.'] : used[s.supplierId] ? ['.s-id', 'This supplier is already added.'] : !(Svc.num(s.price) > 0) ? ['.s-price', 'Enter their price.'] : null;
      if (bad) { const el = s.row.querySelector(bad[0]); App.setInvalid(el, bad[1]); el.focus(); return; }
      used[s.supplierId] = true;
    }
    const btn = form.querySelector('[type=submit]'); App.busy(btn, true);
    try { const rec = Svc.saveProduct(Object.assign(App.formData(form), { suppliers: sups }), Svc.currentUser().name); App.closeModal(modalEl); App.toast('“' + rec.name + '” was saved.', 'success', 'Product saved'); table.refresh(); }
    catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
  });
  async function del(p) {
    const ok = await App.confirm({ title: 'Delete “' + p.name + '”?', message: 'This removes the product from your list. Products that already appear in invoices or stock records cannot be deleted — set them to Inactive instead.', confirmText: 'Delete product', tone: 'danger' });
    if (!ok) return; try { Svc.deleteProduct(p.id, Svc.currentUser().name); App.toast('Product deleted.', 'success'); table.refresh(); } catch (e) { App.toast(e.message, 'error'); }
  }

  /* ---------- view ---------- */
  function supplierTable(p) {
    const list = (p.suppliers || []).slice().sort((a, b) => a.price - b.price);
    if (!list.length) return '<h3 class="h6">Suppliers</h3><p class="text-muted">No suppliers added yet.</p>';
    return '<h3 class="h6">Suppliers</h3><div class="table-responsive"><table class="table erp-table"><thead><tr><th>Supplier</th><th class="text-end">Price</th><th>Details</th></tr></thead><tbody>' + list.map((q, i) => {
      const s = allSuppliers().find(x => x.id === q.supplierId) || { name: q.supplierId };
      const extra = [q.code && 'Code ' + q.code, q.leadDays && 'Delivery ' + q.leadDays + ' days', q.minQty && 'Min. order ' + q.minQty, q.note].filter(Boolean).join(' · ');
      return '<tr><td><div class="cell-main">' + E(supLabel(s)) + '</div><div class="cell-sub">' + E(supContact(s)) + '</div></td><td class="text-end">' + App.money(q.price) + (i === 0 && list.length > 1 ? '<div class="cell-sub text-success">Lowest price</div>' : '') + '</td><td>' + E(extra || '—') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  let viewId = null;
  function viewProduct(id) {
    const p = Svc.getProduct(id); if (!p) return; viewId = id;
    const st = Svc.stockOf(id), mv = Svc.db().movements.filter(m => m.productId === id).sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 8);
    $('#productViewTitle').textContent = p.name;
    $('#productViewBody').innerHTML = '<div class="d-flex gap-3 mb-3"><div class="thumb-lg">' + (p.image ? '<img src="' + E(p.image) + '" alt="">' : '<i class="bi ' + (ProductUI.ICONS[p.category] || 'bi-box-seam') + '"></i>') + '</div><div><div class="mb-1">' + App.badge(p.status) + ' ' + App.badge(Svc.stockStatus(p)) + '</div><p class="mb-1 text-muted">' + E(p.description || 'No description.') + '</p><div class="small text-muted">' + E(p.id) + ' · Code ' + E(p.sku) + '</div></div></div>' +
      '<dl class="kv mb-3"><dt>Category</dt><dd>' + E(p.category) + (p.subcategory ? ' › ' + E(p.subcategory) : '') + '</dd><dt>Product type</dt><dd>' + E(p.type) + '</dd><dt>Unit</dt><dd>' + E(p.unit) + '</dd><dt>Buying price</dt><dd>' + App.money(p.purchasePrice) + '</dd><dt>Selling price</dt><dd>' + App.money(p.sellingPrice) + '</dd><dt>Low-stock warning</dt><dd>at ' + App.num(p.minStock) + ' ' + E(p.unit) + '</dd></dl>' +
      '<div class="row g-2 mb-3">' + [['Opening', p.openingStock], ['Stock in', Svc.stockInOf(id)], ['Stock out', Svc.stockOutOf(id)], ['In stock now', st], ['Reserved', Svc.reservedOf(id)], ['Available', Svc.availableOf(id)]].map(x => '<div class="col-4 col-md-2"><div class="mini-stat"><div class="l">' + x[0] + '</div><div class="v">' + App.num(x[1]) + '</div></div></div>').join('') + '</div>' +
      supplierTable(p) +
      '<h3 class="h6">Latest stock movements</h3>' + (mv.length ? '<div class="table-responsive"><table class="table erp-table"><thead><tr><th>Date</th><th>Type</th><th class="text-end">Qty</th><th>Reference</th></tr></thead><tbody>' + mv.map(m => '<tr><td>' + App.date(m.date) + '</td><td>' + E(m.type) + '</td><td class="text-end fw-semibold ' + (m.dir === 'in' ? 'text-success' : 'text-danger') + '">' + (m.dir === 'in' ? '+' : '−') + App.num(m.qty) + '</td><td>' + E(m.ref || '—') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="text-muted">No stock movements yet.</p>');
    App.openModal('productView');
  }
  $('#pvEdit').onclick = () => { App.closeModal('productView'); setTimeout(() => openForm(viewId), 250); };

  /* deep links: ?view=P-0001  ?action=add */
  if (App.param('view')) viewProduct(App.param('view'));
  if (App.param('action') === 'add' && Perm.can('products', 'create')) openForm();
});
