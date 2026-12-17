/* Invoices page: full invoice history with filters. */
App.ready(function () {
  const u = Svc.currentUser(), banner = App.$('#invBanner');
  let html = '';
  const mine = Svc.db().invoices.filter(i => i.status === 'Changes Requested' && (Perm.isAdmin() || i.createdBy === u.name));
  if (mine.length) html += '<div class="help-strip warn mb-3"><i class="bi bi-arrow-counterclockwise"></i><div><strong>' + mine.length + ' invoice' + (mine.length > 1 ? 's need' : ' needs') + ' changes:</strong> ' + mine.map(i => '<a class="fw-semibold" href="' + InvoiceList.editLink(i) + '">' + App.esc(i.number) + '</a>').join(', ') + '. Open it, make the changes and submit it again.</div></div>';
  banner.innerHTML = html;
  InvoiceList.mount(App.$('#invList'), {});
});
