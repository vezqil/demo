/* Sidebar menu definition. `module` links an item to a permission module;
   items the user may not view are hidden automatically. */
window.NAV_ITEMS = [
  { key: 'dashboard',     label: 'Dashboard',          icon: 'bi-speedometer2',  href: 'index.html',               module: null },
  { group: 'Daily Work' },
  { key: 'sales',         label: 'Sales',              icon: 'bi-cart-check',    href: 'pages/sales.html',         module: 'sales' },
  { key: 'purchases',     label: 'Purchases',          icon: 'bi-bag-plus',      href: 'pages/purchases.html',     module: 'purchases' },
  { key: 'pending-orders', label: 'Pending Orders',    icon: 'bi-hourglass-split', href: 'pages/pending-orders.html', module: 'sales', alt: ['purchases', 'view'] },
  { key: 'invoices',      label: 'Invoices',           icon: 'bi-receipt',       href: 'pages/invoices.html',      module: 'invoices' },
  { key: 'approvals',     label: 'Returns & Adjustments',  icon: 'bi-patch-check',   href: 'pages/approvals.html',     module: 'invoices', action: 'approve', alt: ['inventory', 'approve'], child: true },
  { key: 'inventory',     label: 'Inventory',          icon: 'bi-boxes',         href: 'pages/inventory.html',     module: 'inventory' },
  { key: 'products',      label: 'Products',           icon: 'bi-box-seam',      href: 'pages/products.html',      module: 'products' },
  { key: 'manufacturing', label: 'Manufacturing',      icon: 'bi-gear-wide-connected', href: 'pages/manufacturing.html', module: 'manufacturing' },
  { group: 'People' },
  { key: 'customers',     label: 'Customers',          icon: 'bi-people',        href: 'pages/customers.html',     module: 'customers' },
  { key: 'suppliers',     label: 'Suppliers',          icon: 'bi-truck',         href: 'pages/suppliers.html',     module: 'suppliers' },
  { group: 'Money' },
  { key: 'accounts',      label: 'Accounts & Finance', icon: 'bi-bank',          href: 'pages/accounts.html',      module: 'accounts' },
  { key: 'expenses',      label: 'Expenses',           icon: 'bi-wallet2',       href: 'pages/expenses.html',      module: 'expenses' },
  { key: 'reports',       label: 'Reports',            icon: 'bi-graph-up-arrow',href: 'pages/reports.html',       module: 'reports' },
  { group: 'Administration' },
  { key: 'users',         label: 'User Management',    icon: 'bi-person-gear',   href: 'pages/users.html',         module: 'users' },
  { key: 'settings',      label: 'Settings',           icon: 'bi-gear',          href: 'pages/settings.html',      module: 'settings' }
];
