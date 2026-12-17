/* Role & permission helpers.
   DEMO ONLY: permissions are enforced in the browser purely to demonstrate the UI.
   Real authorization MUST be enforced by the PHP backend. */
window.Perm = (function () {
  const MODULES = [
    { key: 'products', label: 'Products' }, { key: 'inventory', label: 'Inventory' },
    { key: 'purchases', label: 'Purchases' }, { key: 'manufacturing', label: 'Manufacturing' },
    { key: 'sales', label: 'Sales' }, { key: 'invoices', label: 'Invoices' },
    { key: 'customers', label: 'Customers' }, { key: 'suppliers', label: 'Suppliers' },
    { key: 'accounts', label: 'Accounts' }, { key: 'expenses', label: 'Expenses' },
    { key: 'reports', label: 'Reports' }
  ];
  const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve'];
  const ADMIN_ONLY = ['users', 'settings', 'activity'];

  function blank() { const o = {}; MODULES.forEach(m => { o[m.key] = { view: false, create: false, edit: false, delete: false, approve: false }; }); return o; }
  function full() { const o = {}; MODULES.forEach(m => { o[m.key] = { view: true, create: true, edit: true, delete: true, approve: true }; }); return o; }
  function operatorDefaults() {
    const o = blank();
    const set = (k, v, c, e) => { o[k].view = v; o[k].create = c; o[k].edit = e; };
    set('products', 1, 1, 1); set('inventory', 1, 1, 0); set('purchases', 1, 1, 1); set('sales', 1, 1, 1);
    set('invoices', 1, 1, 1); set('customers', 1, 1, 1); set('suppliers', 1, 1, 1); set('manufacturing', 1, 1, 0);
    return o; // accounts, expenses, reports: no access. No delete or approve anywhere.
  }
  function can(module, action) {
    action = action || 'view';
    const u = Svc.currentUser();
    if (!u || u.status !== 'Active') return false;
    if (u.role === 'admin') return true;
    if (!module) return true;                          // dashboard etc.
    if (ADMIN_ONLY.includes(module)) return false;
    const p = u.perms && u.perms[module];
    return !!(p && p[action]);
  }
  const isAdmin = () => { const u = Svc.currentUser(); return !!u && u.role === 'admin'; };
  return { MODULES, ACTIONS, can, isAdmin, blank, full, operatorDefaults };
})();
