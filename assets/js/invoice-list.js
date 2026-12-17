/* =====================================================================
   InvoiceList — searchable, filterable invoice table.
   Used by Invoices (all types) and by the Purchases / Sales tabs.
   InvoiceList.mount(host, { type: 'sales' | 'purchase' | null })
   ===================================================================== */
window.InvoiceList = (function () {
  'use strict';
  const E = App.esc;
  const link = (id) => App.url('pages/invoice-details.html?id=' + encodeURIComponent(id));
  const editLink = (i) => App.url('pages/invoice-create.html?type=' + i.type + '&id=' + encodeURIComponent(i.id));
  const canEdit = (i) => Svc.EDITABLE.includes(i.status) && Perm.can(i.type === 'sales' ? 'sales' : 'purchases', 'edit');

  function rows(type) {
    return Svc.invoices(type ? { type } : {}).slice().sort((x, y) => y.number.slice(-4).localeCompare(x.number.slice(-4)) || y.number.localeCompare(x.number)).map(i => {
      const c = Svc.calcInvoice(i), party = Svc.invoiceParty(i) || {};
      return { id: i.id, number: i.number, type: i.type, date: i.date, partyId: i.partyId, party: party.name || '—', business: party.business || '', total: c.grand, paid: Svc.invoicePaid(i), balance: Svc.invoiceBalance(i), pstatus: i.status === 'Submitted' ? Svc.paymentStatus(i) : '—', refundDue: Svc.invoiceRefundDue(i), refundDone: Svc.round2(Svc.sum(Svc.invoicePayments(i.id).filter(p => p.refund), p => p.amount)), status: i.status, by: i.createdBy, inv: i };
    });
  }

  function mount(host, o) {
    o = o || {}; const type = o.type || null, uid = 'il' + Math.random().toString(36).slice(2, 6);
    const partyOpts = (type === 'purchase' ? '' : '<optgroup label="Customers">' + Svc.db().customers.map(c => '<option value="' + c.id + '">' + E(c.name) + (c.business ? ' — ' + E(c.business) : '') + '</option>').join('') + '</optgroup>') +
      (type === 'sales' ? '' : '<optgroup label="Suppliers">' + Svc.db().suppliers.map(s => '<option value="' + s.id + '">' + E(s.name) + (s.business ? ' — ' + E(s.business) : '') + '</option>').join('') + '</optgroup>');
    host.innerHTML = '<div class="table-toolbar">' +
      '<div class="search-box"><i class="bi bi-search" aria-hidden="true"></i><input id="' + uid + 'q" class="form-control" type="search" placeholder="Search invoice number or name…" aria-label="Search invoices"></div>' +
      (type ? '' : '<select id="' + uid + 't" class="form-select" aria-label="Invoice type"><option value="">All types</option><option value="sales">Sales invoices</option><option value="purchase">Purchase invoices</option></select>') +
      '<select id="' + uid + 's" class="form-select" aria-label="Invoice status"><option value="">Any status</option>' + ['Draft', 'Submitted', 'Cancelled', 'Changes Requested', 'Rejected'].map(s => '<option>' + s + '</option>').join('') + '</select>' +
      '<select id="' + uid + 'p" class="form-select" aria-label="Payment status"><option value="">Any payment status</option><option>Paid</option><option>Partial</option><option>Unpaid</option></select>' +
      '<select id="' + uid + 'r" class="form-select" aria-label="Refund"><option value="">Any refund status</option><option value="due">Refund due</option><option value="done">Refunded</option></select>' +
      '<select id="' + uid + 'c" class="form-select" aria-label="' + (type === 'sales' ? 'Customer' : type === 'purchase' ? 'Supplier' : 'Customer or supplier') + '"><option value="">' + (type === 'sales' ? 'All customers' : type === 'purchase' ? 'All suppliers' : 'All customers & suppliers') + '</option>' + partyOpts + '</select>' +
      '<label class="d-flex align-items-center gap-1 small text-muted mb-0" for="' + uid + 'f">From</label><input id="' + uid + 'f" type="date" class="form-control" style="min-width:140px">' +
      '<label class="d-flex align-items-center gap-1 small text-muted mb-0" for="' + uid + 'to">To</label><input id="' + uid + 'to" type="date" class="form-control" style="min-width:140px">' +
      '<button type="button" class="btn btn-outline-secondary" id="' + uid + 'x"><i class="bi bi-x-circle me-1"></i>Clear</button>' +
      '<button type="button" class="btn btn-outline-secondary ms-auto" id="' + uid + 'e"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Export to Excel</button></div><div id="' + uid + 'tb"></div>';
    const g = (s) => host.querySelector('#' + uid + s);
    const filters = [
      { el: g('s'), test: (r, v) => r.status === v }, { el: g('p'), test: (r, v) => r.pstatus === v }, { el: g('c'), test: (r, v) => r.partyId === v }, { el: g('r'), test: (r, v) => v === 'due' ? r.refundDue > 0 : r.refundDone > 0 && !r.refundDue },
      { el: g('f'), test: (r, v) => r.date >= v }, { el: g('to'), test: (r, v) => r.date <= v }
    ];
    if (!type) filters.push({ el: g('t'), test: (r, v) => r.type === v });
    const T = new App.DataTable({
      el: g('tb'), data: () => rows(type), idKey: 'id', search: g('q'), filters, defaultSort: { key: 'date', dir: 'desc' },
      searchText: r => r.number + ' ' + r.party + ' ' + r.business + ' ' + r.status + ' ' + r.by,
      emptyIcon: 'bi-receipt', emptyTitle: 'No invoices yet', emptyText: 'Create your first invoice with the buttons at the top of the page.',
      onRowClick: r => { location.href = link(r.id); }, rowClass: r => r.status === 'Changes Requested' ? 'table-warning' : '',
      columns: [
        { key: 'number', label: 'Invoice No.', render: r => '<a class="link-strong" href="' + link(r.id) + '">' + E(r.number) + '</a>' + (r.inv.revisionOf ? '<div class="cell-sub">Revision of ' + E(r.inv.revisionOf) + '</div>' : '') },
        type ? null : { key: 'type', label: 'Type', render: r => r.type === 'sales' ? '<i class="bi bi-arrow-up-right-circle text-primary"></i> Sales' : '<i class="bi bi-arrow-down-left-circle text-success"></i> Purchase', value: r => r.type },
        { key: 'date', label: 'Date', render: r => App.date(r.date), nowrap: true },
        { key: 'party', label: type === 'sales' ? 'Customer' : type === 'purchase' ? 'Supplier' : 'Customer / Supplier', render: r => '<div class="cell-main">' + E(r.party) + '</div>' + (r.business ? '<div class="cell-sub">' + E(r.business) + '</div>' : '') },
        { key: 'total', label: 'Grand Total', align: 'end', render: r => '<span class="text-money">' + App.money(r.total) + '</span>' },
        { key: 'balance', label: type === 'purchase' ? 'Remaining Payable' : 'Remaining', align: 'end', render: r => '<span class="text-money ' + (r.balance > 0.5 && r.status === 'Submitted' ? 'text-danger fw-semibold' : '') + '">' + App.money(r.balance) + '</span>' },
        { key: 'pstatus', label: 'Payment', render: r => r.pstatus === '—' ? '<span class="text-muted">—</span>' : App.badge(r.pstatus) },
        { key: 'refundDue', label: 'Refund', align: 'end', nowrap: true, value: r => r.refundDue ? 'Refund due ' + r.refundDue : r.refundDone ? 'Refunded ' + r.refundDone : '',
          render: r => r.refundDue ? '<span class="badge text-bg-danger">Refund due ' + App.money(r.refundDue) + '</span>' : r.refundDone ? '<span class="badge text-bg-success">Refunded ' + App.money(r.refundDone) + '</span>' : '<span class="text-muted">—</span>' },
        { key: 'status', label: 'Status', render: r => App.badge(r.status) },
        { key: 'by', label: 'Created by', cls: 'text-muted' },
        { label: 'Actions', noSort: true, noExport: true, align: 'end', nowrap: true, render: r => App.iconBtn('view', r.id, 'bi-eye', 'View invoice') + ' ' + App.iconBtn('print', r.id, 'bi-printer', 'Print A4 invoice') + (canEdit(r.inv) ? ' <a class="btn btn-sm btn-icon btn-soft" href="' + editLink(r.inv) + '" title="Edit this invoice" aria-label="Edit this invoice"><i class="bi bi-pencil"></i></a>' : '') }
      ].filter(Boolean),
      onAction: (act, r) => { if (act === 'view') location.href = link(r.id); if (act === 'print') InvoiceRender.print(r.inv, 'a4'); }
    });
    g('x').onclick = () => { host.querySelectorAll('.table-toolbar select, .table-toolbar input').forEach(el => { el.value = ''; }); T.q = ''; T.page = 1; T.render(); };
    g('e').onclick = () => T.exportCSV(type ? type + '-invoices' : 'invoices');
    return T;
  }
  return { mount, rows, link, editLink };
})();
