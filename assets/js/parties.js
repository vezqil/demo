/* Shared Add/Edit dialog for Customers and Suppliers (used by customers.html, suppliers.html and the invoice form).
   PartyModal.open('customer'|'supplier', recordOrNull, onSaved(record)) */
window.PartyModal = (function () {
  const modals = {};
  const TYPES = ['Hospital', 'Medical Dealer', 'Retail Customer', 'Individual Customer', 'Other'];
  function build(type) {
    if (modals[type]) return modals[type];
    const c = type === 'customer', id = 'partyModal-' + type;
    const el = App.html('<div class="modal fade" id="' + id + '" tabindex="-1"><div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"><form class="modal-content" novalidate>' +
      '<div class="modal-header"><h2 class="modal-title"></h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body"><input type="hidden" name="id"><div class="row g-3">' +
      '<div class="col-md-6"><label class="form-label req" for="' + id + '-name">' + (c ? 'Customer Name' : 'Supplier Name') + '</label><input class="form-control" id="' + id + '-name" name="name" required placeholder="e.g. Dr. Ahmed Raza" data-msg="Please enter the name."></div>' +
      '<div class="col-md-6"><label class="form-label" for="' + id + '-biz">' + (c ? 'Business / Hospital Name' : 'Company Name') + '</label><input class="form-control" id="' + id + '-biz" name="business" placeholder="e.g. City General Hospital"></div>' +
      (c ? '<div class="col-md-6"><label class="form-label req" for="' + id + '-type">Customer Type</label><select class="form-select" id="' + id + '-type" name="type" required data-msg="Please choose the customer type."><option value="">Choose…</option>' + TYPES.map(t => '<option>' + t + '</option>').join('') + '</select></div>' : '') +
      '<div class="col-md-6"><label class="form-label req" for="' + id + '-phone">Phone</label><input class="form-control" id="' + id + '-phone" name="phone" required pattern="[0-9+\\-\\s()]{7,20}" data-patmsg="Enter a valid phone number, e.g. +92 300 1234567" placeholder="e.g. +92 300 1234567" data-msg="Please enter a phone number."></div>' +
      '<div class="col-md-6"><label class="form-label" for="' + id + '-email">Email</label><input type="email" class="form-control" id="' + id + '-email" name="email" placeholder="name@company.com"></div>' +
      '<div class="col-md-6"><label class="form-label" for="' + id + '-city">City</label><input class="form-control" id="' + id + '-city" name="city" placeholder="e.g. Lahore"></div>' +
      '<div class="col-12"><label class="form-label" for="' + id + '-addr">Address</label><input class="form-control" id="' + id + '-addr" name="address" placeholder="Street, area"></div>' +
      '<div class="col-md-6"><label class="form-label" for="' + id + '-status">Status</label><select class="form-select" id="' + id + '-status" name="status"><option>Active</option><option>Inactive</option></select><div class="form-text">Inactive ' + (c ? 'customers' : 'suppliers') + ' cannot be chosen on new invoices or orders. Their old records stay.</div></div>' +
      '<div class="col-md-6" data-admin-only><label class="form-label" for="' + id + '-open">Opening Balance (PKR)</label><input type="number" step="0.01" class="form-control" id="' + id + '-open" name="opening" placeholder="0"><div class="form-text">' + (c ? 'Amount this customer already owed you before using this system.' : 'Amount you already owed this supplier before using this system.') + '</div></div>' +
      (c ? '<div class="col-md-6" data-admin-only><label class="form-label" for="' + id + '-limit">Credit Limit (PKR)</label><input type="number" min="0" class="form-control" id="' + id + '-limit" name="creditLimit" placeholder="0"><div class="form-text">The most this customer may owe you at one time.</div></div>' : '') +
      '</div></div><div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary"><i class="bi bi-check2-circle me-1"></i>Save</button></div></form></div></div>');
    document.body.appendChild(el); modals[type] = { el, form: el.querySelector('form') }; return modals[type];
  }
  function open(type, rec, onSaved) {
    const m = build(type), c = type === 'customer';
    m.el.querySelector('.modal-title').textContent = rec ? (c ? 'Edit Customer' : 'Edit Supplier') : (c ? 'Add New Customer' : 'Add New Supplier');
    App.fillForm(m.form, rec || { status: 'Active' }); App.applyPerms(m.el);
    m.form.onsubmit = (e) => {
      e.preventDefault(); if (!App.validate(m.form)) return;
      const btn = m.form.querySelector('[type=submit]'); App.busy(btn, true);
      try {
        const d = App.formData(m.form);
        if (!Perm.isAdmin() && rec) { d.opening = rec.opening; d.creditLimit = rec.creditLimit; }
        const saved = Svc.saveParty(type, d, Svc.currentUser().name);
        App.closeModal(m.el); App.toast((c ? 'Customer' : 'Supplier') + ' "' + saved.name + '" saved.', 'success');
        if (onSaved) onSaved(saved);
      } catch (err) { App.toast(err.message, 'error'); } finally { App.busy(btn, false); }
    };
    App.openModal(m.el); m.el.addEventListener('shown.bs.modal', () => m.form.querySelector('[name=name]').focus(), { once: true });
  }
  return { open, TYPES };
})();
