/* =====================================================================
   InvoiceRender — builds the printable documents (A4 invoice and 80 mm
   thermal receipt) for BOTH Purchase Invoices and Sales Invoices.
   The same HTML is shown on screen and sent to the printer, so what you
   see is what you get. Styles live in assets/css/invoice.css.
   ===================================================================== */
window.InvoiceRender = (function () {
  'use strict';
  const esc = App.esc;
  const m = (n) => App.money(n, true);

  function data(inv) {
    const sales = inv.type === 'sales', co = Svc.db().settings.company;
    const party = Svc.invoiceParty(inv) || {}, calc = Svc.calcInvoice(inv);
    const paid = Svc.invoicePaid(inv), credited = Svc.invoiceCredited(inv.id);
    const balance = Svc.invoiceBalance(inv), pstatus = Svc.paymentStatus(inv);
    return { sales, co, party, calc, paid, credited, balance, pstatus, lines: inv.items.map((x, i) => { const p = Svc.getProduct(x.productId) || {}, c = Svc.calcItem(x); return { n: i + 1, name: p.name || x.productId, desc: x.description == null ? (p.description || '') : x.description, sku: p.sku || '', unit: p.unit || '', x, c }; }) };
  }
  function watermark(inv) {
    const map = { 'Draft': ['DRAFT', ''], 'Changes Requested': ['DRAFT', 'pending'], 'Rejected': ['REJECTED', ''], 'Cancelled': ['CANCELLED', ''] };
    const w = map[inv.status]; return w ? '<div class="inv-watermark ' + w[1] + '" aria-hidden="true">' + w[0] + '</div>' : '';
  }
  const pclass = s => ({ Paid: 'paid', Partial: 'partial', Unpaid: 'unpaid' }[s] || 'pending');
  const plabel = (s, sales) => ({ Paid: 'PAID', Partial: 'PARTLY PAID', Unpaid: 'UNPAID' }[s] || s);

  function a4(inv) {
    const d = data(inv), co = d.co, sales = d.sales, p = d.party;
    const draftLike = inv.status !== 'Submitted';
    return '<div class="invoice-sheet">' + watermark(inv) +
      '<div class="inv-head"><div class="inv-company"><div class="inv-logo">' + (co.logo ? '<img src="' + esc(co.logo) + '" alt="">' : '<i class="bi bi-heart-pulse-fill"></i>') + '</div>' +
      '<div><h1>' + esc(co.name) + '</h1><p>' + esc(co.address) + '</p><p>Tel: ' + esc(co.phone) + ' · Mobile: ' + esc(co.mobile) + '</p><p>' + esc(co.email) + (co.website ? ' · ' + esc(co.website) : '') + '</p>' + (co.ntn ? '<p>NTN: ' + esc(co.ntn) + (co.strn ? ' · STRN: ' + esc(co.strn) : '') + '</p>' : '') + '</div></div>' +
      '<div class="inv-title"><div class="doc-type">' + (sales ? 'Sales Invoice' : 'Purchase Invoice') + '</div><table><tr><td>' + (sales ? 'Invoice No.' : 'Purchase Invoice No.') + '</td><td>' + esc(inv.number) + '</td></tr><tr><td>Invoice Date</td><td>' + App.date(inv.date) + '</td></tr>' +
      (!sales && inv.supplierRef ? '<tr><td>Supplier Bill No.</td><td>' + esc(inv.supplierRef) + '</td></tr>' : '') + (sales && inv.saleType ? '<tr><td>Sale Type</td><td>' + esc(inv.saleType) + '</td></tr>' : '') +
      '<tr><td>Status</td><td>' + esc(inv.status) + '</td></tr></table></div></div>' +
      '<div class="inv-parties"><div class="inv-box"><h4>' + (sales ? 'Bill To — Customer' : 'Supplier') + '</h4><strong>' + esc(p.name || '—') + '</strong>' + (p.business ? '<p>' + esc(p.business) + '</p>' : '') + '<p>Contact: ' + esc(p.phone || '—') + '</p><p>' + esc([p.address, p.city].filter(Boolean).join(', ') || '—') + '</p></div>' +
      '<div class="inv-box"><h4>Payment</h4><p>Payment method: <strong>' + esc(inv.method || '—') + '</strong></p>' + (Svc.payDetails(inv) && d.paid > 0 ? '<p>' + esc(Svc.payDetails(inv)) + '</p>' : '') + (inv.accountId && d.paid > 0 ? '<p>' + (sales ? 'Received in: ' : 'Paid from: ') + '<strong>' + esc(Svc.accountName(inv.accountId)) + '</strong></p>' : '') + '<p>Payment status: <span class="inv-status ' + pclass(d.pstatus) + '">' + plabel(d.pstatus) + '</span></p>' + (inv.status === 'Submitted' ? '<p>Submitted by ' + esc(inv.submittedBy || inv.approvedBy || '') + ' on ' + App.dateTime(inv.submittedAt || inv.approvedAt) + '</p>' : '<p>Not submitted yet — no stock or account entries have been made.</p>') + '</div></div>' +
      '<table class="inv-table"><thead><tr><th class="c" style="width:34px">Sr.</th><th>Product Name</th><th>Product Code</th><th class="r">Qty</th><th>Unit</th><th class="r">Unit Price</th><th class="r">Discount</th><th class="r">Tax</th><th class="r">Total</th></tr></thead><tbody>' +
      d.lines.map(l => '<tr><td class="c">' + l.n + '</td><td><strong>' + esc(l.name) + '</strong>' + (l.desc ? '<div class="inv-desc">' + esc(l.desc) + '</div>' : '') + '</td><td class="code">' + esc(l.sku) + '</td><td class="r">' + App.num(l.x.qty) + '</td><td>' + esc(l.unit) + '</td><td class="r">' + m(l.x.price) + '</td><td class="r">' + (l.c.disc ? m(l.c.disc) + '<br><small>(' + App.num(l.x.disc) + '%)</small>' : '—') + '</td><td class="r">' + (l.c.tax ? m(l.c.tax) + '<br><small>(' + App.num(l.x.tax) + '%)</small>' : '—') + '</td><td class="r"><strong>' + m(l.c.total) + '</strong></td></tr>').join('') +
      '</tbody></table><div class="inv-spacer"></div>' +
      '<div class="inv-footer"><div class="inv-notes">' + (inv.notes ? '<h4>Notes</h4><p>' + esc(inv.notes) + '</p>' : '') + '<h4>Amounts are in Pakistani Rupees (PKR)</h4>' + (sales ? '<p>Goods once sold will be returned only as per the company return policy.</p>' : '') + '</div>' +
      '<table class="inv-totals"><tr><td>Subtotal</td><td>' + m(d.calc.subtotal) + '</td></tr><tr><td>Discount</td><td>- ' + m(d.calc.discount) + '</td></tr><tr><td>Tax</td><td>' + m(d.calc.tax) + '</td></tr><tr class="grand"><td>Grand Total</td><td>PKR ' + m(d.calc.grand) + '</td></tr>' +
      '<tr><td>Paid Amount</td><td>' + m(d.paid) + '</td></tr>' + (d.credited ? '<tr><td>Returns credited</td><td>' + m(d.credited) + '</td></tr>' : '') + '<tr class="due"><td>' + (sales ? 'Remaining Balance' : 'Remaining Payable') + '</td><td>PKR ' + m(d.balance) + '</td></tr>' +
      (Svc.invoiceRefundDue(inv) ? '<tr class="due"><td>' + (sales ? 'Refund Due to Customer' : 'Refund Due from Supplier') + '</td><td>PKR ' + m(Svc.invoiceRefundDue(inv)) + '</td></tr>' : '') +
      '<tr><td>Payment Status</td><td><span class="inv-status ' + pclass(d.pstatus) + '">' + plabel(d.pstatus) + '</span></td></tr></table></div>' +
      '<div class="inv-sign"><div>' + (sales ? 'Customer Signature' : 'Supplier Signature') + '</div><div>Authorized Signature</div></div>' +
      '<div class="inv-foot-note">' + (sales ? 'Thank you for your business.' : 'Goods received as per the above list.') + ' · ' + esc(co.name) + (inv.status === 'Cancelled' ? ' · This invoice was cancelled (reversed).' : draftLike ? ' · DRAFT: this invoice has not been submitted yet.' : '') + '</div></div>';
  }

  function thermal(inv) {
    const d = data(inv), co = d.co, sales = d.sales, p = d.party;
    const row = (a, b, cls) => '<div class="rc-row ' + (cls || '') + '"><span>' + a + '</span><span>' + b + '</span></div>';
    return '<div class="receipt">' +
      '<div class="rc-center"><h1>' + esc(co.name) + '</h1><div class="rc-small">' + esc(co.address) + '<br>Tel: ' + esc(co.phone) + (co.ntn ? '<br>NTN: ' + esc(co.ntn) : '') + '</div><div class="rc-doc">' + (sales ? 'SALES RECEIPT' : 'PURCHASE RECEIPT') + '</div>' +
      (inv.status !== 'Submitted' ? '<div class="rc-small"><strong>*** ' + esc(inv.status.toUpperCase()) + ' ***</strong></div>' : '') + '</div><hr class="rc-sep">' +
      row('No:', esc(inv.number)) + row('Date:', App.date(inv.date)) + row(sales ? 'Customer:' : 'Supplier:', esc(p.name || '—')) + (p.phone ? row('Phone:', esc(p.phone)) : '') + '<hr class="rc-sep">' +
      d.lines.map(l => '<div class="rc-item"><div class="nm">' + l.n + '. ' + esc(l.name) + '</div>' + (l.desc ? '<div class="rc-desc">' + esc(l.desc) + '</div>' : '') + row(App.num(l.x.qty) + ' ' + esc(l.unit) + ' x ' + m(l.x.price), m(l.c.gross)) + (l.c.disc ? row('&nbsp;&nbsp;Discount ' + App.num(l.x.disc) + '%', '-' + m(l.c.disc)) : '') + (l.c.tax ? row('&nbsp;&nbsp;Tax ' + App.num(l.x.tax) + '%', m(l.c.tax)) : '') + '</div>').join('') + '<hr class="rc-sep">' +
      row('Subtotal', m(d.calc.subtotal)) + row('Discount', '-' + m(d.calc.discount)) + row('Tax', m(d.calc.tax)) + row('GRAND TOTAL', 'PKR ' + m(d.calc.grand), 'rc-total') + '<hr class="rc-sep">' +
      row('Paid (' + esc(inv.method || '') + ')', m(d.paid)) + row(sales ? 'Balance due' : 'Payable', '<strong>' + m(d.balance) + '</strong>') + (d.credited ? row('Returns credited', m(d.credited)) : '') + (Svc.invoiceRefundDue(inv) ? row(sales ? 'Refund due' : 'Refund from supplier', '<strong>' + m(Svc.invoiceRefundDue(inv)) + '</strong>') : '') + row('Status', '<strong>' + plabel(d.pstatus) + '</strong>') + '<hr class="rc-sep">' +
      '<div class="rc-center rc-small">' + (sales ? 'Thank you for your business!' : 'Goods received. Thank you.') + '<br>Authorized sign: ______________</div></div>';
  }

  /* Opens the print window. To save a PDF, choose "Save as PDF" as the printer. */
  function print(inv, layout) {
    const thermalLayout = layout === 'thermal';
    App.printHtml(thermalLayout ? thermal(inv) : a4(inv), { title: (inv.type === 'sales' ? 'Sales Invoice ' : 'Purchase Invoice ') + inv.number, pageSize: thermalLayout ? '80mm 250mm' : 'A4', margin: thermalLayout ? '0' : '6mm' });
  }
  function pdf(inv, layout) {
    App.toast('In the print window, choose "Save as PDF" as the printer, then press Save.', 'info', 'Download as PDF');
    setTimeout(() => print(inv, layout), 400);
  }
  return { a4, thermal, print, pdf, data };
})();
