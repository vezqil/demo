/* =====================================================================
   ItemsEditor — the "list of products" table used by invoices and orders.
   - Search products by name or code (type a few letters).
   - Price, unit and tax are filled in automatically.
   - Totals are calculated by Svc.calcInvoice (single source of truth).
   - For sales it warns when the quantity is more than the stock in hand.
   ItemsEditor.create(host, { kind:'sales'|'purchase', onChange, showStock, showDiscTax })
   ===================================================================== */
window.ItemsEditor = (function () {
  'use strict';
  const $ = App.$;

  function create(host, o) {
    o = Object.assign({ kind: 'sales', showStock: o && o.kind === 'sales', showDiscTax: true, onChange: null }, o);
    const sales = o.kind === 'sales';
    host.innerHTML = '<div class="table-responsive"><table class="table items-table"><thead><tr>' +
      '<th style="width:38px">#</th><th style="min-width:200px">Product <span class="text-muted fw-normal text-lowercase">(type name or code)</span></th><th style="min-width:180px">Description</th><th style="width:120px">Quantity</th><th style="width:110px">' + (sales ? 'Selling price' : 'Buying price') + '</th>' +
      (o.showDiscTax ? '<th style="width:74px">Discount %</th><th style="width:70px">Tax %</th>' : '') + '<th style="width:125px" class="text-end">Line total</th><th style="width:48px"><span class="visually-hidden">Remove</span></th></tr></thead><tbody></tbody></table></div>' +
      '<div class="d-flex flex-wrap gap-2 align-items-center mt-2"><button type="button" class="btn btn-soft" data-add><i class="bi bi-plus-circle me-1"></i>Add another product</button><span class="kbd-hint">Tip: start typing a product name or code, then press Enter.</span></div>';
    const tbody = $('tbody', host);
    const rows = []; let dirty = false;

    const productItems = () => Svc.db().products.filter(p => p.status === 'Active').map(p => {
      const st = Svc.stockOf(p.id);
      return { id: p.id, label: p.name, sub: p.sku + ' · ' + p.category, keywords: p.type, right: '<strong class="' + (st <= 0 ? 'text-danger' : '') + '">' + App.num(st) + '</strong> ' + App.esc(p.unit) + '<br>' + App.money(sales ? p.sellingPrice : p.purchasePrice) };
    });

    /* the chosen supplier's own price for a product (purchases only) */
    function quoteFor(p) {
      const sid = !sales && o.supplierId ? o.supplierId() : '';
      return sid && p ? (p.suppliers || []).find(s => s.supplierId === sid) : null;
    }
    function applySupplierPrices() {
      rows.forEach(r => { const p = r.productId && Svc.getProduct(r.productId); if (!p) return; const q = quoteFor(p); r.price.value = q ? q.price : p.purchasePrice; });
      update();
    }
    function addRow(data) {
      const tr = App.html('<tr class="item-row"><td data-label="No." class="pt-3 text-muted row-no"></td>' +
        '<td data-label="Product"><input class="form-control p-name" placeholder="Type product name or code…" aria-label="Product"><div class="stock-hint" aria-live="polite"></div></td>' +
        '<td data-label="Description"><textarea class="form-control p-desc" rows="2" maxlength="300" aria-label="Description" placeholder="About this product (prints under the name)"></textarea></td>' +
        '<td data-label="Quantity"><div class="input-group"><input type="number" min="0" step="any" class="form-control p-qty" aria-label="Quantity" placeholder="0"><span class="input-group-text p-unit" style="min-width:48px">—</span></div></td>' +
        '<td data-label="Price (PKR)"><input type="number" min="0" step="any" class="form-control p-price" aria-label="Price per unit" placeholder="0"></td>' +
        (o.showDiscTax ? '<td data-label="Discount %"><input type="number" min="0" max="100" step="any" class="form-control p-disc" aria-label="Discount percent" placeholder="0"></td><td data-label="Tax %"><input type="number" min="0" max="100" step="any" class="form-control p-tax" aria-label="Tax percent" placeholder="0"></td>' : '') +
        '<td data-label="Line total" class="line-total">PKR 0</td><td><button type="button" class="btn btn-sm btn-icon btn-outline-secondary" data-remove data-bs-toggle="tooltip" title="Remove this product" aria-label="Remove this product"><i class="bi bi-trash3"></i></button></td></tr>');
      tbody.appendChild(tr);
      const r = { tr, productId: '', nameEl: $('.p-name', tr), desc: $('.p-desc', tr), qty: $('.p-qty', tr), price: $('.p-price', tr), disc: $('.p-disc', tr), tax: $('.p-tax', tr), unit: $('.p-unit', tr), hint: $('.stock-hint', tr), total: $('.line-total', tr) };
      r.combo = App.combo(r.nameEl, { items: productItems, emptyText: 'No product found. Try the product code or a shorter name.', onSelect: it => pick(r, it.id, true), onClear: () => { r.productId = ''; update(); } });
      rows.push(r);
      if (data && data.productId) { r.combo.set(data.productId); fill(r, data); } else { if (r.disc) r.disc.value = 0; }
      numberRows(); return r;
    }
    function fill(r, d) {
      const p = Svc.getProduct(d.productId); r.productId = d.productId; r.unit.textContent = p ? p.unit : '—';
      r.desc.value = d.description == null ? ((p && p.description) || '') : d.description;
      r.qty.value = d.qty == null ? '' : d.qty; r.price.value = d.price == null ? '' : d.price;
      if (r.disc) r.disc.value = d.disc || 0; if (r.tax) r.tax.value = d.tax == null ? 0 : d.tax;
    }
    function pick(r, productId, isNew) {
      const p = Svc.getProduct(productId); if (!p) return;
      r.productId = productId; r.unit.textContent = p.unit;
      if (isNew) {
        const q = quoteFor(p);
        r.desc.value = p.description || '';
        r.price.value = sales ? p.sellingPrice : (q ? q.price : p.purchasePrice); if (!r.qty.value || +r.qty.value <= 0) r.qty.value = 1;
        if (r.tax) r.tax.value = Svc.db().settings.tax.defaultRate; if (r.disc && r.disc.value === '') r.disc.value = 0;
        App.clearInvalid(r.nameEl);
        if (rows[rows.length - 1] === r) addRow();
        r.qty.focus(); r.qty.select();
      }
      update();
    }
    function numberRows() { rows.forEach((r, i) => { $('.row-no', r.tr).textContent = i + 1; }); }
    function lineData(r) { return { productId: r.productId, description: r.desc.value.trim(), qty: Svc.num(r.qty.value), price: Svc.num(r.price.value), disc: r.disc ? Svc.num(r.disc.value) : 0, tax: r.tax ? Svc.num(r.tax.value) : 0 }; }
    function getItems() { return rows.filter(r => r.productId).map(lineData); }

    function stockUsage() { const m = {}; rows.forEach(r => { if (r.productId) m[r.productId] = (m[r.productId] || 0) + Svc.num(r.qty.value); }); return m; }
    function problems() {
      if (!sales) return []; const use = stockUsage();
      return Object.keys(use).filter(id => use[id] > Svc.stockOf(id) + 1e-9).map(id => ({ productId: id, name: Svc.productName(id), need: use[id], have: Svc.stockOf(id) }));
    }
    function update(userChange) {
      if (userChange) dirty = true;
      const use = stockUsage(), seen = {};
      rows.forEach(r => {
        const c = Svc.calcItem(lineData(r)); r.total.textContent = App.money(c.total);
        let h = '', cls = '';
        if (r.productId) {
          const dup = seen[r.productId]; seen[r.productId] = true;
          const have = Svc.stockOf(r.productId), p = Svc.getProduct(r.productId);
          if (sales && o.showStock) {
            if (use[r.productId] > have + 1e-9) { cls = 'bad'; h = '<i class="bi bi-exclamation-triangle-fill"></i>Not enough stock. Only ' + App.num(have) + ' ' + p.unit + ' available.'; }
            else { cls = 'ok'; h = '<i class="bi bi-check-circle"></i>' + App.num(have) + ' ' + p.unit + ' in stock'; }
          } else if (!sales) { const q = quoteFor(p); cls = 'ok'; h = '<i class="bi bi-box-seam"></i>Currently ' + App.num(have) + ' ' + p.unit + ' in stock' + (q ? ' · this supplier’s price ' + App.money(q.price) : ''); }
          if (dup) { cls = 'bad'; h = '<i class="bi bi-exclamation-triangle-fill"></i>This product is already added above. Please combine the quantities.'; }
          if (Svc.num(r.price.value) <= 0 && r.price.value !== '') h += ' <span class="text-warning-emphasis">· price is zero</span>';
        }
        r.hint.className = 'stock-hint ' + cls; r.hint.innerHTML = h;
      });
      if (o.onChange) o.onChange(Svc.calcInvoice({ items: getItems() }));
    }
    host.addEventListener('input', e => { if (e.target.closest('.item-row') && !e.target.classList.contains('p-name')) update(true); });
    host.addEventListener('click', e => {
      if (e.target.closest('[data-add]')) { const r = addRow(); r.nameEl.focus(); return; }
      const rm = e.target.closest('[data-remove]');
      if (rm) {
        const tr = rm.closest('tr'), r = rows.find(x => x.tr === tr);
        document.querySelectorAll('.tooltip').forEach(t => t.remove());
        if (rows.length === 1) { r.combo.clear(); r.productId = ''; r.desc.value = ''; r.qty.value = ''; r.price.value = ''; r.unit.textContent = '—'; }
        else { r.combo.destroy(); rows.splice(rows.indexOf(r), 1); tr.remove(); numberRows(); }
        update(true);
      }
    });
    host.addEventListener('combo-change', () => { dirty = true; });

    function setItems(items) {
      rows.forEach(r => r.combo.destroy()); rows.length = 0; tbody.innerHTML = '';
      (items && items.length ? items : [null]).forEach(it => addRow(it)); if (items && items.length) addRow();
      dirty = false; update();
    }
    /* mark rows that have a quantity but no product (so nothing is silently lost) */
    function validate() {
      let bad = null;
      rows.forEach(r => { if (!r.productId && (r.nameEl.value.trim() || Svc.num(r.qty.value) > 0)) { App.setInvalid(r.nameEl, 'Please pick a product from the list.'); bad = bad || r.nameEl; } });
      rows.forEach(r => { if (r.productId && !(Svc.num(r.qty.value) > 0)) { App.setInvalid(r.qty, 'Enter a quantity.'); bad = bad || r.qty; } });
      rows.forEach(r => { if (!r.productId) return;
        const pv = Svc.num(r.price.value), dv = r.disc ? Svc.num(r.disc.value) : 0, tv = r.tax ? Svc.num(r.tax.value) : 0;
        if (pv < 0) { App.setInvalid(r.price, 'Price cannot be negative.'); bad = bad || r.price; }
        if (dv < 0 || dv > 100) { App.setInvalid(r.disc, 'Enter 0 to 100.'); bad = bad || r.disc; }
        if (tv < 0 || tv > 100) { App.setInvalid(r.tax, 'Enter 0 to 100.'); bad = bad || r.tax; } });
      if (bad) bad.focus();
      return !bad;
    }
    setItems([]);
    return { applySupplierPrices, getItems, setItems, problems, validate, update, isDirty: () => dirty, markClean: () => { dirty = false; }, rows };
  }
  return { create };
})();
