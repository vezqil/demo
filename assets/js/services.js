/* =====================================================================
   DATA & BUSINESS-LOGIC LAYER  (Svc)
   ---------------------------------------------------------------------
   *** DEMO ONLY ***  Data lives in the browser's localStorage so the UI
   can be demonstrated. It is NOT secure and NOT a database.

   Rules for page scripts:
   - Pages never touch localStorage directly; they call Svc.* only.
   - All business rules (stock, approval, ledgers) live HERE, not in HTML.
   - When the PHP/MySQL backend exists, replace the bodies of these
     functions with Api.* calls (see api.js). Page code stays the same
     except for adding async/await.
   ===================================================================== */
(function () {
  'use strict';
  const KEY = APP_CONFIG.DEMO_STORAGE_KEY;
  const DB = { data: null };

  /* ---------------- storage (DEMO ONLY) ---------------- */
  function load() {
    if (DB.data) return DB.data;
    try { const raw = localStorage.getItem(KEY); if (raw) { DB.data = JSON.parse(raw); migrateInvoices(); return DB.data; } } catch (e) { console.warn('Demo storage unavailable', e); }
    DB.data = {};
    DemoData.build(DB);               // fills DB.data (see data.js)
    save();
    return DB.data;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(DB.data)); } catch (e) { console.warn('Could not save demo data', e); } }
  function resetDemo() { try { localStorage.removeItem(KEY); } catch (e) {} DB.data = null; load(); }
  const D = () => load();

  /* ---------------- tiny helpers ---------------- */
  const pad = (n, w) => String(n).padStart(w, '0');
  const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  const todayStr = () => dstr(new Date());
  const nowIso = () => new Date().toISOString();
  function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); }
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const round2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
  function nextId(prefix, width) {
    const c = D().counters, taken = new Set();
    Object.values(D()).forEach(v => { if (Array.isArray(v)) v.forEach(x => { if (x && typeof x.id === 'string') taken.add(x.id); }); });
    let id; do { c[prefix] = (c[prefix] || 0) + 1; id = prefix + '-' + pad(c[prefix], width); } while (taken.has(id));   // an id is never used twice
    return id;
  }
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

  /* ---------------- users ---------------- */
  function currentUser() {
    const users = D().users; let id = null;
    try { id = localStorage.getItem(APP_CONFIG.DEMO_USER_KEY); } catch (e) {}
    return users.find(u => u.id === id) || users[0];
  }
  function setCurrentUser(id) { try { localStorage.setItem(APP_CONFIG.DEMO_USER_KEY, id); } catch (e) {} }
  const userName = id => { const u = D().users.find(x => x.id === id || x.name === id); return u ? u.name : (id || 'System'); };

  /* ---------------- activity log ---------------- */
  function log(action, module, recordId, prev, next, o) {
    o = o || {};
    D().logs.unshift({ id: nextId('LOG', 5), at: o.at || nowIso(), user: o.by || currentUser().name, action, module, recordId: recordId || '', prev: prev == null ? '' : String(prev), next: next == null ? '' : String(next) });
    if (D().logs.length > 800) D().logs.length = 800;
  }

  /* ---------------- lookups ---------------- */
  const getProduct = id => D().products.find(p => p.id === id);
  const getCustomer = id => D().customers.find(c => c.id === id);
  const getSupplier = id => D().suppliers.find(s => s.id === id);
  const getParty = (type, id) => type === 'customer' ? getCustomer(id) : getSupplier(id);
  const getInvoice = id => D().invoices.find(i => i.id === id);
  const getAccount = id => D().accounts.find(a => a.id === id);
  const productName = id => (getProduct(id) || {}).name || id;
  const partyName = (type, id) => (getParty(type, id) || {}).name || '—';
  const invoicePartyType = inv => inv.type === 'sales' ? 'customer' : 'supplier';
  const invoiceParty = inv => getParty(invoicePartyType(inv), inv.partyId);

  /* ---------------- numbering ---------------- */
  const numberUsed = id => [D().invoices, D().orders, D().returns, D().production].some(list => list.some(x => x.id === id));
  function peekNumber(key) {
    const n = D().settings.numbering[key], make = () => n.prefix + '-' + (n.useYear === false ? '' : new Date().getFullYear() + '-') + pad(n.next, n.pad || 4);
    while (numberUsed(make())) n.next++;   // never hand out a number twice, even if "next number" was lowered in Settings
    return make();
  }
  function takeNumber(key) { const n = peekNumber(key); D().settings.numbering[key].next++; return n; }

  /* ---------------- invoice maths ---------------- */
  function calcItem(it) {
    const gross = num(it.qty) * num(it.price);
    const disc = gross * Math.min(100, Math.max(0, num(it.disc))) / 100;
    const taxable = gross - disc;
    const tax = taxable * Math.min(100, Math.max(0, num(it.tax))) / 100;
    return { gross, disc, tax, total: taxable + tax, taxable };
  }
  function calcInvoice(inv) {
    const lines = (inv.items || []).map(calcItem);
    const subtotal = sum(lines, l => l.gross), discount = sum(lines, l => l.disc), tax = sum(lines, l => l.tax);
    return { lines, subtotal: round2(subtotal), discount: round2(discount), tax: round2(tax), grand: round2(subtotal - discount + tax), net: round2(subtotal - discount) };
  }
  const invoicePayments = id => D().payments.filter(p => p.invoiceId === id && !p.reversed);
  const signed = p => p.refund ? -p.amount : p.amount;   // a refund takes money back off what was paid
  const invoiceCredited = id => sum(D().returns.filter(r => r.invoiceId === id && r.status === 'Approved'), r => r.amount);
  function invoicePaid(inv) {
    if (inv.status === 'Submitted') return round2(sum(invoicePayments(inv.id), signed));
    if (inv.status === 'Cancelled') return 0;
    return round2(num(inv.paidInitial));
  }
  function invoiceBalance(inv) { return round2(Math.max(0, calcInvoice(inv).grand - invoicePaid(inv) - invoiceCredited(inv.id))); }
  /* money to give back: paid + returned goods are worth more than the invoice */
  function invoiceRefundDue(inv) { const over = round2(invoicePaid(inv) + invoiceCredited(inv.id) - calcInvoice(inv).grand); return inv.status === 'Submitted' && over > 0.5 ? over : 0; }
  function paymentStatus(inv) {
    const grand = calcInvoice(inv).grand, paid = invoicePaid(inv) + invoiceCredited(inv.id);
    if (grand > 0 && paid >= grand - 0.5) return 'Paid';
    if (paid > 0) return 'Partial';
    return 'Unpaid';
  }
  const invoices = (f) => {
    f = f || {};
    return D().invoices.filter(i => (!f.type || i.type === f.type) && (!f.status || (Array.isArray(f.status) ? f.status.includes(i.status) : i.status === f.status)) &&
      (!f.from || i.date >= f.from) && (!f.to || i.date <= f.to) && (!f.partyId || i.partyId === f.partyId) && (!f.createdBy || i.createdBy === f.createdBy));
  };

  /* ---------------- stock ---------------- */
  const posted = () => D().movements;
  const stockInOf = (pid) => sum(posted().filter(m => m.productId === pid && m.dir === 'in'), m => m.qty);
  const stockOutOf = (pid) => sum(posted().filter(m => m.productId === pid && m.dir === 'out'), m => m.qty);
  const stockOf = pid => { const p = getProduct(pid); return p ? round2(num(p.openingStock) + stockInOf(pid) - stockOutOf(pid)) : 0; };
  const reservedOf = pid => sum(D().invoices.filter(i => i.type === 'sales' && i.status === 'Pending Approval'), i => sum(i.items.filter(x => x.productId === pid), x => num(x.qty)));
  const availableOf = pid => round2(stockOf(pid) - reservedOf(pid));
  const damagedOf = pid => sum(posted().filter(m => m.productId === pid && m.damaged), m => m.qty);
  function stockStatus(p) { const s = stockOf(p.id); return s <= 0 ? 'Out of Stock' : (s <= num(p.minStock) ? 'Low Stock' : 'In Stock'); }
  const lowStockProducts = () => D().products.filter(p => p.status === 'Active' && stockStatus(p) !== 'In Stock');
  function addMovement(m) {
    const rec = Object.assign({ id: nextId('SM', 6), date: todayStr(), at: nowIso(), by: currentUser().name, note: '', ref: '' }, m);
    D().movements.push(rec); return rec;
  }

  /* ---------------- accounts & payments ---------------- */
  function accountForMethod(method, preferred) {
    const accs = D().accounts.filter(a => a.status !== 'Inactive');
    if (preferred && accs.find(a => a.id === preferred)) return preferred;
    if (method === 'Cash') return (accs.find(a => a.kind === 'Cash') || accs[0]).id;
    return (accs.find(a => a.kind === 'Bank') || accs[0]).id;
  }
  /* Accounts that can be picked on an invoice for a payment method: Cash -> cash accounts, anything else -> bank accounts.
     Inactive accounts are hidden (unless it is the one already saved on the document). */
  function accountsForMethod(method, keepId) {
    const act = D().accounts.filter(a => a.status !== 'Inactive' || a.id === keepId);
    const kind = method === 'Cash' ? 'Cash' : 'Bank', list = act.filter(a => a.kind === kind);
    return list.length ? list : act;
  }
  const accountName = id => (getAccount(id) || {}).name || '';
  /* Extra details the business wants on record for non-cash payments (cheque no., bank, transaction ID). */
  const payNeeds = m => !m || m === 'Cash' ? null : m === 'Cheque' ? { ref: 'Cheque number', bank: true, date: true } : m === 'Bank Transfer' ? { ref: 'Transaction / reference no.', bank: true, date: false } : { ref: 'Transaction ID', bank: false, date: false };
  function payDetails(o) {
    const ref = o.ref || o.payRef || '', bank = o.bank || o.payBank || '', cd = o.chequeDate || o.payChequeDate || '', parts = [];
    if (ref) parts.push((o.method === 'Cheque' ? 'Cheque #' : o.method === 'Bank Transfer' ? 'Ref ' : 'Txn ') + ref);
    if (bank) parts.push(bank); if (cd) parts.push('dated ' + cd);
    return parts.join(' · ');
  }
  function addPayment(p) {
    const rec = Object.assign({ id: nextId('TXN', 6), date: todayStr(), at: nowIso(), createdBy: currentUser().name, reversed: false, ref: '', note: '' }, p);
    rec.accountId = accountForMethod(rec.method, rec.accountId);
    rec.kind = rec.partyType === 'customer' ? 'Customer Payment' : 'Supplier Payment';
    rec.type = rec.partyType === 'customer' ? 'Received' : 'Made';
    D().payments.push(rec); return rec;
  }
  function recordPayment(o, opts) {
    opts = opts || {};
    const amount = round2(num(o.amount));
    if (!(amount > 0)) throw new Error('Please enter an amount greater than zero.');
    let inv = null;
    if (o.invoiceId) {
      inv = getInvoice(o.invoiceId);
      if (!inv || inv.status !== 'Submitted') throw new Error('Payments can only be recorded against submitted invoices.');
      if (amount > invoiceBalance(inv) + 0.5) throw new Error('This amount is more than the remaining balance (' + invoiceBalance(inv).toLocaleString() + ').');
    }
    const rec = addPayment({ partyType: o.partyType, partyId: o.partyId, invoiceId: o.invoiceId || '', amount, method: o.method || 'Cash', accountId: o.accountId, date: o.date || todayStr(), ref: o.ref || '', bank: o.bank || '', chequeDate: o.chequeDate || '', note: o.note || '', createdBy: opts.by });
    log('Payment Recorded', 'Accounts', rec.id, inv ? inv.number + ' balance ' + (invoiceBalance(inv) + amount) : '', 'Paid ' + amount, { by: opts.by });
    save();   // persist before the caller reports success (GS-001)
    return rec;
  }
  /* Money going back: to a customer (out of an account) or from a supplier (into it). */
  function recordRefund(o, opts) {
    const inv = getInvoice(o.invoiceId), by = (opts && opts.by) || currentUser().name;
    const due = inv ? invoiceRefundDue(inv) : 0, amount = round2(num(o.amount));
    if (!due) throw new Error('No refund is due on this invoice.');
    if (!(amount > 0)) throw new Error('Please enter an amount greater than zero.');
    if (amount > due + 0.005) throw new Error('This is more than the refund due (' + due.toLocaleString() + ').');
    const sales = inv.type === 'sales';
    const rec = addPayment({ partyType: sales ? 'customer' : 'supplier', partyId: inv.partyId, invoiceId: inv.id, amount, method: o.method || 'Cash', accountId: o.accountId, date: o.date || todayStr(), ref: o.ref || '', bank: o.bank || '', chequeDate: o.chequeDate || '', note: 'Refund', createdBy: by });
    rec.refund = true; rec.type = sales ? 'Made' : 'Received'; rec.kind = sales ? 'Customer Refund' : 'Supplier Refund';
    inv.history.push({ at: nowIso(), by, action: 'Refund recorded', comment: rec.id + ': ' + amount });
    log('Refund Recorded', 'Accounts', rec.id, inv.number + ' refund due ' + due, 'Refunded ' + amount, { by });
    save(); return rec;
  }
  /* Undo a refund that was recorded by mistake: the money goes back and the refund is due again. */
  function reverseRefund(id, reason, by) {
    const p = D().payments.find(x => x.id === id), inv = p && getInvoice(p.invoiceId);
    if (!p || !p.refund) throw new Error('This is not a refund.');
    if (p.reversed) throw new Error('This refund is already reversed.');
    if (!String(reason || '').trim()) throw new Error('Please write a reason.');
    by = by || currentUser().name; p.reversed = true; p.reversedBy = by; p.reversedAt = nowIso(); p.reverseReason = reason;
    if (inv) inv.history.push({ at: nowIso(), by, action: 'Refund reversed', comment: p.id + ': ' + p.amount + ' — ' + reason });
    log('Refund Reversed', 'Accounts', p.id, 'Refund ' + p.amount, 'Reversed: ' + reason, { by });
    save(); return p;
  }
  function partyOutstanding(type, id) {
    const p = getParty(type, id); if (!p) return 0;
    const inv = D().invoices.filter(i => i.partyId === id && i.status === 'Submitted' && i.type === (type === 'customer' ? 'sales' : 'purchase'));
    const pay = D().payments.filter(x => x.partyId === id && x.partyType === type && !x.reversed);
    const rets = D().returns.filter(r => r.partyId === id && r.status === 'Approved' && r.kind === (type === 'customer' ? 'sales' : 'purchase'));
    return round2(num(p.opening) + sum(inv, i => calcInvoice(i).grand) - sum(pay, signed) - sum(rets, r => r.amount));
  }
  function partyLedger(type, id) {
    const p = getParty(type, id); if (!p) return [];
    const rows = [];
    const it = type === 'customer' ? 'sales' : 'purchase';
    rows.push({ date: '0000-00-00', label: 'Opening balance', ref: '', charge: num(p.opening), settle: 0 });
    D().invoices.filter(i => i.partyId === id && i.status === 'Submitted' && i.type === it).forEach(i => rows.push({ date: i.date, label: (it === 'sales' ? 'Sales invoice' : 'Purchase invoice'), ref: i.number, charge: calcInvoice(i).grand, settle: 0, link: i.id }));
    D().payments.filter(x => x.partyId === id && x.partyType === type && !x.reversed).forEach(x => rows.push({ date: x.date, label: x.refund ? (type === 'customer' ? 'Refund paid to customer' : 'Refund received from supplier') : type === 'customer' ? 'Payment received' : 'Payment made', ref: x.id + (x.invoiceId ? ' (' + x.invoiceId + ')' : ''), charge: 0, settle: signed(x), method: x.method + (payDetails(x) ? ' — ' + payDetails(x) : '') }));
    D().returns.filter(r => r.partyId === id && r.status === 'Approved' && r.kind === it).forEach(r => rows.push({ date: r.date, label: it === 'sales' ? 'Sales return (credit)' : 'Purchase return (credit)', ref: r.id, charge: 0, settle: r.amount }));
    rows.sort((a, b) => a.date.localeCompare(b.date));
    let bal = 0; rows.forEach(r => { bal = round2(bal + r.charge - r.settle); r.balance = bal; if (r.date === '0000-00-00') r.date = ''; });
    return rows;
  }
  function updateExpense(id, e, by) {
    const rec = D().expenses.find(x => x.id === id); if (!rec) throw new Error('Expense not found.');
    if (!(num(e.amount) > 0)) throw new Error('Enter an amount greater than zero.');
    const before = rec.description + ' — ' + rec.amount;
    Object.assign(rec, { date: e.date || rec.date, category: e.category || rec.category, description: e.description, amount: round2(num(e.amount)), method: e.method || rec.method, accountId: accountForMethod(e.method || rec.method, e.accountId), ref: e.ref || '', notes: e.notes || '' });
    log('Expense Updated', 'Expenses', id, before, rec.description + ' — ' + rec.amount, { by }); save(); return rec;
  }
  function deleteExpense(id, reason, by) {
    const i = D().expenses.findIndex(x => x.id === id); if (i < 0) throw new Error('Expense not found.');
    if (!String(reason || '').trim()) throw new Error('Please write a reason.');
    const rec = D().expenses[i]; D().expenses.splice(i, 1);   // the money returns to the account; the activity log keeps what was deleted
    log('Expense Deleted', 'Expenses', id, rec.category + ': ' + rec.description + ' — ' + rec.amount + ' (' + rec.date + ')', 'Deleted: ' + reason, { by }); save(); return rec;
  }
  const expensesOf = accId => D().expenses.filter(e => e.accountId === accId);
  function accountLedger(accId) {
    const a = getAccount(accId); if (!a) return [];
    const rows = [{ date: '', ref: '', desc: 'Opening balance', in: num(a.opening), out: 0 }];
    D().payments.filter(p => p.accountId === accId && !p.reversed).forEach(p => rows.push({ date: p.date, ref: p.id, desc: p.kind + ' — ' + partyName(p.partyType, p.partyId) + (p.invoiceId ? ' (' + p.invoiceId + ')' : ''), in: p.type === 'Received' ? p.amount : 0, out: p.type === 'Made' ? p.amount : 0, method: p.method + (payDetails(p) ? ' — ' + payDetails(p) : '') }));
    expensesOf(accId).forEach(e => rows.push({ date: e.date, ref: e.id, desc: 'Expense — ' + e.category + ': ' + e.description, in: 0, out: e.amount, method: e.method }));
    rows.sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    let bal = 0; rows.forEach(r => { bal = round2(bal + r.in - r.out); r.balance = bal; });
    return rows;
  }
  const accountBalance = id => { const l = accountLedger(id); return l.length ? l[l.length - 1].balance : 0; };
  const totalReceivables = () => round2(sum(D().customers, c => Math.max(0, partyOutstanding('customer', c.id))));
  const totalPayables = () => round2(sum(D().suppliers, s => Math.max(0, partyOutstanding('supplier', s.id))));

  /* ---------------- invoice workflow ---------------- */
  const EDITABLE = ['Draft', 'Changes Requested'];
  /* Reject values the calculation would otherwise silently change (GS-003 / GS-004). */
  function validateItemValues(items) {
    if (items.some(x => x.price < 0)) throw new Error('A price cannot be negative.');
    if (items.some(x => x.disc < 0 || x.disc > 100)) throw new Error('Discount must be between 0% and 100%.');
    if (items.some(x => x.tax < 0 || x.tax > 100)) throw new Error('Tax must be between 0% and 100%.');
  }
  function sanitizeItems(items) {
    return (items || []).filter(x => x.productId).map(x => Object.assign({ productId: x.productId, qty: num(x.qty), price: num(x.price), disc: num(x.disc), tax: num(x.tax) }, x.description == null ? {} : { description: String(x.description).trim() }));
  }
  function saveInvoice(data, opts) {
    opts = opts || {};
    const by = opts.by || currentUser().name;
    let inv = data.id ? getInvoice(data.id) : null;
    if (inv && !EDITABLE.includes(inv.status)) throw new Error('This invoice is "' + inv.status + '" and cannot be edited directly. Use "Cancel / Reverse" or create a revised copy instead.');
    if (!data.partyId) throw new Error(data.type === 'sales' ? 'Please choose a customer.' : 'Please choose a supplier.');
    const items = sanitizeItems(data.items);
    if (!items.length) throw new Error('Please add at least one product.');
    if (items.some(x => !(x.qty > 0))) throw new Error('Every product needs a quantity greater than zero.');
    validateItemValues(items);
    if (!data.date) throw new Error('Please choose the invoice date.');
    const draft = Object.assign({}, data, { items });
    const grand = calcInvoice(draft).grand;
    if (num(data.paidInitial) < 0) throw new Error('Paid amount cannot be negative.');
    if (num(data.paidInitial) > grand + 0.5) throw new Error('Paid amount cannot be more than the Grand Total.');
    if (opts.submit && data.type === 'sales') { const bad = stockProblems({ items }); if (bad.length) throw new Error('Not enough stock: ' + bad.map(b => b.name + ' (need ' + b.need + ', have ' + b.have + ')').join('; ') + '.'); }
    const orderId = data.orderId || (inv && inv.orderId);
    if (orderId) { // one order can only become one invoice
      const o = D().orders.find(x => x.id === orderId);
      if (o && o.status === 'Cancelled') throw new Error('Order ' + o.id + ' is cancelled.');
      if (o && o.status === 'Invoiced' && !(inv && o.invoiceId === inv.id)) throw new Error('Order ' + o.id + ' already has an invoice' + (o.invoiceId ? ' (' + o.invoiceId + ')' : '') + '.');
    }
    const isNew = !inv;
    if (isNew) {
      const number = takeNumber(data.type);
      inv = { id: number, number, type: data.type, status: 'Draft', createdBy: by, createdAt: nowIso(), history: [] };
      D().invoices.push(inv);
    }
    Object.assign(inv, { partyId: data.partyId, date: data.date, saleType: data.saleType || '', supplierRef: data.supplierRef || '', items, paidInitial: round2(num(data.paidInitial)), method: data.method || 'Cash', payRef: data.payRef || '', payBank: data.payBank || '', payChequeDate: data.payChequeDate || '', accountId: data.accountId || '', notes: data.notes || '', orderId: data.orderId || inv.orderId || '', revisionOf: data.revisionOf || inv.revisionOf || '' });
    const label = inv.type === 'sales' ? 'Sales' : 'Purchase';
    if (opts.submit) {
      finalizeInvoice(inv, by, opts.at, isNew ? '' : inv.status);
    } else {
      inv.history.push({ at: nowIso(), by, action: isNew ? 'Saved as draft' : 'Draft updated', comment: '' });
      log(isNew ? label + ' Invoice Draft Created' : label + ' Invoice Draft Updated', 'Invoices', inv.id, '', inv.status, { by });
    }
    if (inv.orderId) { const o = D().orders.find(x => x.id === inv.orderId); if (o) { if (o.status !== 'Invoiced') o.prevStatus = o.status; o.status = 'Invoiced'; o.invoiceId = inv.id; } }
    save(); return inv;
  }
  function stockProblems(inv) {
    const need = {}; inv.items.forEach(x => { need[x.productId] = (need[x.productId] || 0) + num(x.qty); });
    return Object.keys(need).filter(pid => stockOf(pid) < need[pid]).map(pid => ({ productId: pid, name: productName(pid), need: need[pid], have: stockOf(pid) }));
  }
  /* Posts stock + payment exactly once. Safe to call twice: the status and the existing postings are checked first. */
  function finalizeInvoice(inv, by, atIso, from) {
    if (inv.status === 'Submitted') return inv;
    const at = atIso || nowIso(), date = atIso ? dstr(new Date(atIso)) : todayStr(), sales = inv.type === 'sales';
    const had = D().movements.some(m => m.ref === inv.number && (m.type === 'Sales' || m.type === 'Purchase Received'));
    if (!had) inv.items.forEach(x => addMovement({ productId: x.productId, dir: sales ? 'out' : 'in', type: sales ? 'Sales' : 'Purchase Received', qty: num(x.qty), date, at, ref: inv.number, by, status: 'Posted' }));
    inv.status = 'Submitted'; inv.submittedAt = at; inv.submittedBy = by;
    inv.history.push({ at, by, action: 'Submitted', comment: '' });
    if (num(inv.paidInitial) > 0 && !D().payments.some(p => p.invoiceId === inv.id && p.note === 'Paid at invoice time')) addPayment({ partyType: sales ? 'customer' : 'supplier', partyId: inv.partyId, invoiceId: inv.id, amount: num(inv.paidInitial), method: inv.method, ref: inv.payRef || '', bank: inv.payBank || '', chequeDate: inv.payChequeDate || '', accountId: inv.accountId, date, at, createdBy: inv.createdBy, note: 'Paid at invoice time' });
    log((sales ? 'Sales' : 'Purchase') + ' Invoice Submitted', 'Invoices', inv.id, from || '', 'Submitted', { by, at });
    return inv;
  }
  /* One-time, repeatable-safe migration of invoices saved under the old approval workflow. */
  function migrateInvoices() {
    const db = DB.data; if (!db || !db.invoices) return;
    let changed = false;
    db.invoices.forEach(inv => {
      if (inv.status === 'Approved') { inv.status = 'Submitted'; inv.submittedAt = inv.submittedAt || inv.approvedAt; changed = true; }
      else if (inv.status === 'Pending Approval') {
        try {
          if (inv.type === 'sales') { const bad = stockProblems(inv); if (bad.length) throw new Error('stock'); }
          finalizeInvoice(inv, 'System (approval removed)', null, 'Pending Approval');
        } catch (e) { inv.status = 'Draft'; inv.history.push({ at: nowIso(), by: 'System', action: 'Returned to draft: approval was removed and stock was not enough to submit it', comment: '' }); }
        changed = true;
      }
    });
    if (changed) save();
  }
  function cancelInvoice(id, by, reason) {
    const inv = getInvoice(id);
    if (!inv || inv.status !== 'Submitted') throw new Error('Only submitted invoices can be cancelled (reversed).');
    if (!reason || !reason.trim()) throw new Error('Please write the reason for cancelling.');
    const sales = inv.type === 'sales';
    if (!sales) { // reversing a purchase removes stock: make sure it is still there
      const need = {}; inv.items.forEach(x => { need[x.productId] = (need[x.productId] || 0) + num(x.qty); });
      const bad = Object.keys(need).filter(pid => stockOf(pid) < need[pid]);
      if (bad.length) throw new Error('Cannot reverse: stock of ' + bad.map(productName).join(', ') + ' has already been sold or used.');
    }
    if (D().returns.some(r => r.invoiceId === id && r.status !== 'Rejected')) throw new Error('This invoice has returns. Reject or complete them before cancelling.');
    inv.items.forEach(x => addMovement({ productId: x.productId, dir: sales ? 'in' : 'out', type: 'Invoice Reversal', qty: num(x.qty), ref: inv.number, by, status: 'Posted', note: 'Cancelled: ' + reason }));
    D().payments.filter(p => p.invoiceId === id).forEach(p => { p.reversed = true; });
    D().orders.filter(o => o.invoiceId === inv.id).forEach(o => { o.status = o.prevStatus || (o.kind === 'sales' ? 'Confirmed' : 'Received'); o.invoiceId = ''; });   // order can be invoiced again
    inv.status = 'Cancelled'; inv.cancelledBy = by; inv.cancelledAt = nowIso();
    inv.history.push({ at: nowIso(), by, action: 'Cancelled (reversed)', comment: reason });
    log('Invoice Cancelled', 'Invoices', inv.id, 'Submitted', 'Cancelled', { by }); save(); return inv;
  }
  function createRevision(id, by) {
    const src = getInvoice(id); if (!src) throw new Error('Invoice not found.');
    const inv = saveInvoice({ type: src.type, partyId: src.partyId, date: todayStr(), saleType: src.saleType, supplierRef: src.supplierRef, items: src.items, paidInitial: 0, method: src.method, notes: 'Revised copy of ' + src.number + '. ' + (src.notes || ''), revisionOf: src.id }, { by });
    src.history.push({ at: nowIso(), by: by || currentUser().name, action: 'Revised copy created', comment: inv.number });
    save(); return inv;
  }
  const pendingCount = () => D().returns.filter(r => r.status === 'Pending Approval').length + D().adjustments.filter(a => a.status === 'Pending Approval').length;

  /* ---------------- returns ---------------- */
  function returnedQty(invoiceId, productId) {
    return sum(D().returns.filter(r => r.invoiceId === invoiceId && r.status !== 'Rejected'), r => sum(r.items.filter(x => x.productId === productId), x => x.qty));
  }
  function createReturn(o, by) {
    const inv = getInvoice(o.invoiceId);
    if (!inv || inv.status !== 'Submitted') throw new Error('Please pick a submitted invoice.');
    const items = (o.items || []).filter(x => num(x.qty) > 0).map(x => ({ productId: x.productId, qty: num(x.qty) }));
    if (!items.length) throw new Error('Enter a return quantity for at least one product.');
    let amount = 0, net = 0;
    items.forEach(x => {
      const lines = inv.items.filter(l => l.productId === x.productId); if (!lines.length) throw new Error('Product is not on this invoice.');
      const sold = sum(lines, l => num(l.qty));   // the same product may be on more than one line
      const left = round2(sold - returnedQty(inv.id, x.productId));
      if (x.qty > left + 1e-9) throw new Error(productName(x.productId) + ': you can return at most ' + left + '.');
      x.price = sum(lines, l => calcItem(l).total) / sold; x.netPrice = sum(lines, l => calcItem(l).taxable) / sold;
      amount += x.qty * x.price; net += x.qty * x.netPrice;
    });
    if (!o.reason || !o.reason.trim()) throw new Error('Please write the reason for the return.');
    const kind = inv.type;
    const r = { id: takeNumber(kind === 'sales' ? 'sreturn' : 'preturn'), kind, invoiceId: inv.id, partyId: inv.partyId, date: o.date || todayStr(), items, reason: o.reason, amount: round2(amount), netAmount: round2(net), status: 'Pending Approval', createdBy: by || currentUser().name, history: [{ at: nowIso(), by: by || currentUser().name, action: 'Return submitted', comment: o.reason }] };
    D().returns.push(r); log((kind === 'sales' ? 'Sales' : 'Purchase') + ' Return Submitted', kind === 'sales' ? 'Sales' : 'Purchases', r.id, '', r.amount, { by }); save(); return r;
  }
  function approveReturn(id, by, atIso) {
    const r = D().returns.find(x => x.id === id);
    if (!r || r.status !== 'Pending Approval') throw new Error('This return was already processed.');
    const sales = r.kind === 'sales';
    if (!sales) { const bad = r.items.filter(x => stockOf(x.productId) < x.qty); if (bad.length) throw new Error('Not enough stock to send back: ' + bad.map(b => productName(b.productId)).join(', ')); }
    r.items.forEach(x => addMovement({ productId: x.productId, dir: sales ? 'in' : 'out', type: sales ? 'Sales Return' : 'Purchase Return', qty: x.qty, ref: r.invoiceId, by, status: 'Posted', date: atIso ? dstr(new Date(atIso)) : todayStr(), at: atIso || nowIso() }));
    r.status = 'Approved'; r.approvedBy = by; r.approvedAt = atIso || nowIso(); r.history.push({ at: r.approvedAt, by, action: 'Approved', comment: '' });
    log('Return Approved', sales ? 'Sales' : 'Purchases', r.id, 'Pending Approval', 'Approved', { by }); save(); return r;
  }
  function rejectReturn(id, by, comment) {
    const r = D().returns.find(x => x.id === id);
    if (!r || r.status !== 'Pending Approval') throw new Error('This return was already processed.');
    if (!comment || !comment.trim()) throw new Error('Please write a reason.');
    r.status = 'Rejected'; r.history.push({ at: nowIso(), by, action: 'Rejected', comment });
    log('Return Rejected', r.kind === 'sales' ? 'Sales' : 'Purchases', r.id, 'Pending Approval', 'Rejected', { by }); save(); return r;
  }

  /* ---------------- stock adjustments ---------------- */
  function createAdjustment(o, by, isAdmin) {
    const p = getProduct(o.productId); if (!p) throw new Error('Please choose a product.');
    const qty = num(o.qty); if (!(qty > 0)) throw new Error('Quantity must be greater than zero.');
    if (!o.reason) throw new Error('Please choose a reason.');
    if (o.dir === 'out' && stockOf(p.id) < qty) throw new Error('Only ' + stockOf(p.id) + ' ' + p.unit + ' in stock. You cannot remove more than that.');
    const a = { id: nextId('ADJ', 4), productId: p.id, dir: o.dir, qty, reason: o.reason, note: o.note || '', date: todayStr(), status: 'Pending Approval', createdBy: by || currentUser().name };
    D().adjustments.push(a);
    log('Stock Adjustment Requested', 'Inventory', a.id, stockOf(p.id), (o.dir === 'in' ? '+' : '-') + qty, { by: a.createdBy });
    if (isAdmin) approveAdjustment(a.id, a.createdBy);
    save(); return a;
  }
  function approveAdjustment(id, by) {
    const a = D().adjustments.find(x => x.id === id);
    if (!a || a.status !== 'Pending Approval') throw new Error('This adjustment was already processed.');
    if (a.dir === 'out' && stockOf(a.productId) < a.qty) throw new Error('Not enough stock to remove.');
    const before = stockOf(a.productId);
    addMovement({ productId: a.productId, dir: a.dir, type: a.dir === 'in' ? 'Adjustment In' : 'Adjustment Out', qty: a.qty, ref: a.id, by, status: 'Posted', damaged: a.reason === 'Damaged' && a.dir === 'out', note: a.reason + (a.note ? ': ' + a.note : '') });
    a.status = 'Approved'; a.approvedBy = by; a.approvedAt = nowIso();
    log('Stock Adjustment Approved', 'Inventory', a.id, before, stockOf(a.productId), { by }); save(); return a;
  }
  function rejectAdjustment(id, by) {
    const a = D().adjustments.find(x => x.id === id);
    if (!a || a.status !== 'Pending Approval') throw new Error('This adjustment was already processed.');
    a.status = 'Rejected'; a.approvedBy = by; log('Stock Adjustment Rejected', 'Inventory', a.id, 'Pending Approval', 'Rejected', { by }); save(); return a;
  }

  /* ---------------- orders (purchase / sales) ---------------- */
  function saveOrder(o, by) {
    if (!o.partyId) throw new Error(o.kind === 'sales' ? 'Please choose a customer.' : 'Please choose a supplier.');
    const items = sanitizeItems(o.items); if (!items.length) throw new Error('Please add at least one product.');
    if (items.some(x => !(x.qty > 0))) throw new Error('Every product needs a quantity greater than zero.');
    validateItemValues(items);
    let ord = o.id ? D().orders.find(x => x.id === o.id) : null;
    if (!ord) { ord = { id: takeNumber(o.kind === 'sales' ? 'so' : 'po'), kind: o.kind, createdBy: by || currentUser().name, status: 'Draft' }; D().orders.push(ord); log((o.kind === 'sales' ? 'Sales' : 'Purchase') + ' Order Created', o.kind === 'sales' ? 'Sales' : 'Purchases', ord.id, '', 'Draft', { by }); }
    Object.assign(ord, { partyId: o.partyId, date: o.date || todayStr(), expectedDate: o.expectedDate || '', items, notes: o.notes || '', saleType: o.saleType || '' });
    if (o.status) ord.status = o.status;
    save(); return ord;
  }
  const orderTotal = o => calcInvoice(o).grand;
  /* Pending order = still open (Draft, Sent or Confirmed). dueIn = whole days until its expected date (0 today, 1 tomorrow, below 0 late).
     urgency: 'overdue' | 'today' | 'tomorrow' | '' (no date, or more than 1 day away). */
  const PENDING_ORDER = ['Draft', 'Sent', 'Confirmed'];
  function daysUntil(s) { return s ? Math.round((new Date(s + 'T12:00:00') - new Date(todayStr() + 'T12:00:00')) / 86400000) : null; }
  function pendingOrders(kinds) {
    return D().orders.filter(o => PENDING_ORDER.includes(o.status) && (!kinds || kinds.includes(o.kind))).map(o => {
      const d = daysUntil(o.expectedDate);
      return { order: o, dueIn: d, urgency: d == null ? '' : d < 0 ? 'overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : '' };
    });
  }

  /* ---------------- manufacturing ---------------- */
  function saveBom(b) {
    const comps = (b.components || []).filter(c => c.productId && num(c.qty) > 0).map(c => ({ productId: c.productId, qty: num(c.qty) }));
    if (!b.productId) throw new Error('Please choose the finished product.');
    if (!comps.length) throw new Error('Add at least one material or component.');
    if (new Set(comps.map(c => c.productId)).size !== comps.length) throw new Error('The same material is added twice. Please combine the quantities in one row.');
    let bom = b.id ? D().boms.find(x => x.id === b.id) : null;
    if (!bom) { bom = { id: nextId('BOM', 3) }; D().boms.push(bom); }
    Object.assign(bom, { productId: b.productId, name: b.name || (productName(b.productId) + ' — standard'), components: comps, notes: b.notes || '' });
    log('BOM Saved', 'Manufacturing', bom.id, '', bom.name); save(); return bom;
  }
  function materialRequirements(components, qty) { return components.map(c => ({ productId: c.productId, perUnit: num(c.qty != null ? c.qty : c.perUnit), estQty: round2(num(c.qty != null ? c.qty : c.perUnit) * num(qty)) })); }
  function saveProduction(o, by) {
    if (!o.productId) throw new Error('Please choose the product to make.');
    if (!(num(o.qty) > 0)) throw new Error('Enter how many units to produce.');
    const mats = (o.materials || []).filter(m => m.productId).map(m => ({ productId: m.productId, perUnit: num(m.perUnit), estQty: round2(num(m.perUnit) * num(o.qty)), usedQty: 0, wasteQty: 0 }));
    if (!mats.length) throw new Error('Add at least one material or component.');
    if (new Set(mats.map(m => m.productId)).size !== mats.length) throw new Error('The same material is added twice. Please combine the quantities in one row.');
    let po = o.id ? D().production.find(x => x.id === o.id) : null;
    if (!po) { po = { id: takeNumber('production'), status: 'Planned', createdBy: by || currentUser().name, createdAt: nowIso() }; D().production.push(po); log('Production Order Created', 'Manufacturing', po.id, '', 'Planned', { by }); }
    if (po.status === 'Completed') throw new Error('Completed production orders cannot be edited.');
    Object.assign(po, { productId: o.productId, qty: num(o.qty), bomId: o.bomId || '', startDate: o.startDate || todayStr(), dueDate: o.dueDate || '', materials: mats, labour: num(o.labour), overhead: num(o.overhead), notes: o.notes || '' });
    save(); return po;
  }
  function startProduction(id, by) {
    const po = D().production.find(x => x.id === id); if (!po || po.status !== 'Planned') throw new Error('Only planned orders can be started.');
    po.status = 'In Progress'; po.startedAt = nowIso(); log('Production Started', 'Manufacturing', po.id, 'Planned', 'In Progress', { by }); save(); return po;
  }
  function completeProduction(id, o, by, atIso) {
    const po = D().production.find(x => x.id === id);
    if (!po || !['Planned', 'In Progress'].includes(po.status)) throw new Error('This production order is already ' + (po ? po.status.toLowerCase() : 'missing') + '.');
    const out = num(o.actualOutput); if (!(out > 0)) throw new Error('Enter the quantity actually produced.');
    const mats = o.materials.map(m => ({ productId: m.productId, usedQty: num(m.usedQty), wasteQty: num(m.wasteQty) }));
    const need = {}; mats.forEach(m => { need[m.productId] = (need[m.productId] || 0) + m.usedQty + m.wasteQty; });
    const bad = Object.keys(need).filter(pid => stockOf(pid) < need[pid]);
    if (bad.length) throw new Error('Not enough stock of: ' + bad.map(pid => productName(pid) + ' (need ' + need[pid] + ', have ' + stockOf(pid) + ')').join('; ') + '.');
    const at = atIso || nowIso(), date = atIso ? dstr(new Date(atIso)) : todayStr();
    let matCost = 0;
    mats.forEach(m => {
      const row = po.materials.find(x => x.productId === m.productId); if (row) { row.usedQty = m.usedQty; row.wasteQty = m.wasteQty; }
      const cost = num((getProduct(m.productId) || {}).purchasePrice); matCost += (m.usedQty + m.wasteQty) * cost;
      if (m.usedQty + m.wasteQty > 0) addMovement({ productId: m.productId, dir: 'out', type: 'Raw Material Consumption', qty: m.usedQty + m.wasteQty, ref: po.id, by, status: 'Posted', date, at, note: m.wasteQty ? 'Includes ' + m.wasteQty + ' wastage' : '' });
    });
    po.labour = o.labour != null ? num(o.labour) : po.labour; po.overhead = o.overhead != null ? num(o.overhead) : po.overhead;
    po.materialCost = round2(matCost); po.totalCost = round2(matCost + po.labour + po.overhead); po.actualOutput = out; po.unitCost = round2(po.totalCost / out);
    addMovement({ productId: po.productId, dir: 'in', type: 'Manufacturing Completed', qty: out, ref: po.id, by, status: 'Posted', date, at });
    po.status = 'Completed'; po.completedAt = at; po.completedBy = by;
    log('Production Completed', 'Manufacturing', po.id, 'In Progress', 'Completed (' + out + ' made)', { by, at }); save(); return po;
  }
  function cancelProduction(id, by) {
    const po = D().production.find(x => x.id === id); if (!po || po.status === 'Completed') throw new Error('Completed orders cannot be cancelled.');
    po.status = 'Cancelled'; log('Production Cancelled', 'Manufacturing', po.id, '', 'Cancelled', { by }); save(); return po;
  }

  /* ---------------- master data ---------------- */
  function cleanSuppliers(list) {
    const seen = {};
    return list.filter(s => s.supplierId).map(s => {
      if (seen[s.supplierId]) throw new Error('The same supplier is added twice. Keep one row for each supplier.');
      seen[s.supplierId] = true;
      if (!(num(s.price) > 0)) throw new Error('Enter a price greater than zero for every supplier.');
      return { supplierId: s.supplierId, price: round2(num(s.price)), code: (s.code || '').trim(), leadDays: num(s.leadDays), minQty: num(s.minQty), note: (s.note || '').trim() };
    });
  }
  function saveProduct(p, by) {
    const db = D(); let rec = p.id ? getProduct(p.id) : null;
    const suppliers = p.suppliers === undefined ? undefined : cleanSuppliers(p.suppliers);
    if (db.products.some(x => x.sku.toLowerCase() === (p.sku || '').toLowerCase() && x.id !== p.id)) throw new Error('This Product Code is already used by another product.');
    if (!rec) { rec = { id: nextId('P', 4), openingStock: num(p.openingStock) }; db.products.push(rec); log('Product Created', 'Products', rec.id, '', p.name, { by }); }
    else log('Product Updated', 'Products', rec.id, rec.name + ' / ' + rec.sellingPrice, p.name + ' / ' + p.sellingPrice, { by });
    ['name', 'sku', 'category', 'subcategory', 'description', 'unit', 'type', 'status', 'image'].forEach(k => { if (p[k] !== undefined) rec[k] = p[k]; });
    ['purchasePrice', 'sellingPrice', 'minStock'].forEach(k => { rec[k] = num(p[k]); });
    if (suppliers) rec.suppliers = suppliers;
    save(); return rec;
  }
  function productInUse(id) { return D().movements.some(m => m.productId === id) || D().invoices.some(i => i.items.some(x => x.productId === id))
    || D().orders.some(o => o.items.some(x => x.productId === id))
    || D().boms.some(b => b.productId === id || b.components.some(c => c.productId === id))
    || D().production.some(p => p.productId === id || p.materials.some(m => m.productId === id))
    || D().adjustments.some(a => a.productId === id); }
  function deleteProduct(id, by) {
    if (productInUse(id)) throw new Error('This product is used in stock records, invoices, orders or manufacturing, so it cannot be deleted. Set it to Inactive instead.');
    const p = getProduct(id); D().products = D().products.filter(x => x.id !== id); log('Product Deleted', 'Products', id, p && p.name, '', { by }); save();
  }
  function saveParty(type, p, by) {
    const list = type === 'customer' ? D().customers : D().suppliers;
    let rec = p.id ? list.find(x => x.id === p.id) : null;
    if (!rec) { rec = { id: nextId(type === 'customer' ? 'C' : 'S', 3), status: 'Active' }; list.push(rec); log((type === 'customer' ? 'Customer' : 'Supplier') + ' Created', type === 'customer' ? 'Customers' : 'Suppliers', rec.id, '', p.name, { by }); }
    else log((type === 'customer' ? 'Customer' : 'Supplier') + ' Updated', type === 'customer' ? 'Customers' : 'Suppliers', rec.id, rec.name, p.name, { by });
    Object.assign(rec, { name: p.name, business: p.business || '', type: p.type || rec.type, phone: p.phone || '', email: p.email || '', address: p.address || '', city: p.city || '', opening: num(p.opening), creditLimit: num(p.creditLimit), status: p.status || rec.status });
    save(); return rec;
  }
  function addExpense(e, by) {
    if (!(num(e.amount) > 0)) throw new Error('Enter an amount greater than zero.');
    const rec = { id: nextId('EXP', 4), date: e.date || todayStr(), category: e.category, description: e.description, amount: round2(num(e.amount)), method: e.method || 'Cash', accountId: accountForMethod(e.method || 'Cash', e.accountId), ref: e.ref || '', notes: e.notes || '', createdBy: by || currentUser().name };
    D().expenses.push(rec); log('Expense Recorded', 'Expenses', rec.id, '', rec.amount, { by }); save(); return rec;
  }
  function saveUser(u, by) {
    const db = D(); let rec = u.id ? db.users.find(x => x.id === u.id) : null;
    if (db.users.some(x => x.email.toLowerCase() === u.email.toLowerCase() && x.id !== u.id)) throw new Error('This email is already used by another user.');
    if (!rec) { rec = { id: nextId('U', 3), status: 'Active', lastLogin: '', perms: u.role === 'admin' ? Perm.full() : Perm.operatorDefaults() }; db.users.push(rec); log('User Created', 'Users', rec.id, '', u.name, { by }); }
    else {
      log('User Updated', 'Users', rec.id, rec.name + ' / ' + rec.role, u.name + ' / ' + u.role, { by });
      if (rec.role !== u.role) { rec.perms = u.role === 'admin' ? Perm.full() : Perm.operatorDefaults(); log('Permissions Reset', 'Users', rec.id, rec.role, u.role + ' defaults', { by }); }   // role change = new default permissions (GS-002)
    }
    Object.assign(rec, { name: u.name, email: u.email, phone: u.phone || '', role: u.role, title: u.title || (u.role === 'admin' ? 'Administrator' : 'Data Entry Operator') });
    save(); return rec;
  }

  /* ---------------- analytics for dashboard / reports ---------------- */
  const approved = (type, from, to) => invoices({ type, status: 'Submitted', from, to });
  const sumGrand = list => round2(sum(list, i => calcInvoice(i).grand));
  const sumNet = list => round2(sum(list, i => calcInvoice(i).net));
  function monthKey(d) { return d.slice(0, 7); }
  function monthlySeries(n) {
    const out = []; const now = new Date();
    for (let k = n - 1; k >= 0; k--) {
      const d = new Date(now.getFullYear(), now.getMonth() - k, 1); const key = d.getFullYear() + '-' + pad(d.getMonth() + 1, 2);
      out.push({ key, label: d.toLocaleString('en-GB', { month: 'short' }) + (k >= 11 ? ' ' + String(d.getFullYear()).slice(2) : ''), sales: 0, purchases: 0, revenue: 0 });
    }
    approved('sales').forEach(i => { const r = out.find(x => x.key === monthKey(i.date)); if (r) { r.sales += calcInvoice(i).grand; r.revenue += calcInvoice(i).net; } });
    approved('purchase').forEach(i => { const r = out.find(x => x.key === monthKey(i.date)); if (r) r.purchases += calcInvoice(i).grand; });
    D().returns.filter(x => x.status === 'Approved' && x.kind === 'sales').forEach(x => { const r = out.find(o => o.key === monthKey(x.date)); if (r) r.revenue -= num(x.netAmount); });   // same as the Profit & Loss report
    out.forEach(r => { r.sales = round2(r.sales); r.purchases = round2(r.purchases); r.revenue = round2(r.revenue); });
    return out;
  }
  function dailyMovement(days) {
    const out = []; const t = todayStr();
    for (let k = days - 1; k >= 0; k--) { const d = addDays(t, -k); out.push({ date: d, label: d.slice(8, 10) + '/' + d.slice(5, 7), in: 0, out: 0 }); }
    D().movements.forEach(m => { const r = out.find(x => x.date === m.date); if (r) r[m.dir] += m.qty; });
    return out;
  }
  function categoryStockValue() {
    const m = {}; D().products.forEach(p => { m[p.category] = (m[p.category] || 0) + Math.max(0, stockOf(p.id)) * num(p.purchasePrice); });
    return Object.keys(m).map(k => ({ category: k, value: round2(m[k]) })).sort((a, b) => b.value - a.value);
  }
  function topSelling(days, limit) {
    const from = addDays(todayStr(), -days), m = {};
    approved('sales', from).forEach(i => i.items.forEach(x => { const r = m[x.productId] || (m[x.productId] = { productId: x.productId, qty: 0, amount: 0 }); r.qty += num(x.qty); r.amount += calcItem(x).total; }));
    return Object.values(m).sort((a, b) => b.amount - a.amount).slice(0, limit || 5);
  }
  function profitLoss(from, to) {
    const sales = approved('sales', from, to), purchases = approved('purchase', from, to);
    const rets = D().returns.filter(r => r.status === 'Approved' && r.kind === 'sales' && (!from || r.date >= from) && (!to || r.date <= to));
    const revenue = round2(sumNet(sales) - sum(rets, r => r.netAmount));
    let cogs = 0; sales.forEach(i => i.items.forEach(x => { cogs += num(x.qty) * num((getProduct(x.productId) || {}).purchasePrice); }));
    rets.forEach(r => r.items.forEach(x => { cogs -= x.qty * num((getProduct(x.productId) || {}).purchasePrice); }));
    cogs = round2(cogs);
    const exp = D().expenses.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
    const byCat = {}; exp.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    const expTotal = round2(sum(exp, e => e.amount));
    /* Stock removed as 'Damaged' or 'Expired' is a real loss: its purchase cost is charged to profit. */
    const damageLoss = round2(sum(posted().filter(m => (m.damaged || (m.type === 'Adjustment Out' && /^Expired/.test(m.note || ''))) && (!from || m.date >= from) && (!to || m.date <= to)), m => num(m.qty) * num((getProduct(m.productId) || {}).purchasePrice)));
    return { revenue, cogs, grossProfit: round2(revenue - cogs), expenses: expTotal, damageLoss, expenseByCategory: byCat, netProfit: round2(revenue - cogs - expTotal - damageLoss), purchases: sumNet(purchases), salesCount: sales.length };
  }
  function notifications() {
    const out = [], u = currentUser();
    D().invoices.filter(i => i.status === 'Changes Requested' && (Perm.isAdmin() || i.createdBy === u.name)).forEach(i => out.push({ icon: 'bi-pencil-square', tone: 'amber', text: i.number + ': changes were requested', href: 'pages/invoice-create.html?type=' + i.type + '&id=' + i.id }));
    if (Perm.can('inventory', 'view')) { const l = lowStockProducts(); if (l.length) out.push({ icon: 'bi-exclamation-triangle', tone: 'red', text: l.length + ' product' + (l.length > 1 ? 's are' : ' is') + ' low or out of stock', href: 'pages/inventory.html?filter=low' }); }
    return out;
  }
  function search(q) {
    q = (q || '').trim().toLowerCase(); if (q.length < 2) return [];
    const res = [];
    if (Perm.can('products')) D().products.filter(p => (p.name + ' ' + p.sku).toLowerCase().includes(q)).slice(0, 4).forEach(p => res.push({ group: 'Products', label: p.name, sub: p.sku, icon: 'bi-box-seam', href: 'pages/products.html?view=' + p.id }));
    if (Perm.can('invoices')) D().invoices.filter(i => i.number.toLowerCase().includes(q)).slice(0, 4).forEach(i => res.push({ group: 'Invoices', label: i.number, sub: i.status + ' · ' + (invoiceParty(i) || {}).name, icon: 'bi-receipt', href: 'pages/invoice-details.html?id=' + i.id }));
    if (Perm.can('customers')) D().customers.filter(c => (c.name + ' ' + (c.business || '') + ' ' + c.phone).toLowerCase().includes(q)).slice(0, 3).forEach(c => res.push({ group: 'Customers', label: c.name, sub: c.type + ' · ' + c.city, icon: 'bi-people', href: 'pages/customer-details.html?id=' + c.id }));
    if (Perm.can('suppliers')) D().suppliers.filter(s => (s.name + ' ' + (s.business || '') + ' ' + s.phone).toLowerCase().includes(q)).slice(0, 3).forEach(s => res.push({ group: 'Suppliers', label: s.name, sub: s.city, icon: 'bi-truck', href: 'pages/supplier-details.html?id=' + s.id }));
    return res;
  }

  /* ---------------- admin: settings, users, accounts ---------------- */
  function saveSettings(patch, by) {
    const s = D().settings, t = patch.tax;
    if (t) {
      const bad = v => !(v >= 0 && v <= 100);
      if ((t.defaultRate !== undefined && bad(t.defaultRate)) || (t.rates || []).some(r => bad(r.rate))) throw new Error('Tax rates must be between 0% and 100%.');
    }
    Object.keys(patch).forEach(k => {
      const v = patch[k], cur = s[k];
      s[k] = (v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object' && !Array.isArray(cur)) ? Object.assign({}, cur, v) : v;
    });
    log('Settings Updated', 'Settings', '', '', Object.keys(patch).join(', '), { by }); save(); return s;
  }
  function saveUserPerms(id, perms, by) {
    const u = D().users.find(x => x.id === id); if (!u) throw new Error('User not found.');
    if (u.role === 'admin') throw new Error('The Admin always has full access. Permissions can only be changed for Data Entry Operators.');
    u.perms = perms; log('Permissions Changed', 'Users', id, '', u.name, { by }); save(); return u;
  }
  function setUserStatus(id, status, by) {
    const db = D(), u = db.users.find(x => x.id === id); if (!u) throw new Error('User not found.');
    if (status === 'Inactive') {
      if (u.id === currentUser().id) throw new Error('You cannot deactivate the account you are using right now.');
      if (u.role === 'admin' && db.users.filter(x => x.role === 'admin' && x.status === 'Active' && x.id !== id).length === 0) throw new Error('At least one active Admin is required.');
    }
    const prev = u.status; u.status = status; log(status === 'Active' ? 'User Activated' : 'User Deactivated', 'Users', id, prev, status, { by }); save(); return u;
  }
  function saveAccount(a, by) {
    const db = D(); db.counters.ACC = Math.max(db.counters.ACC || 0, db.accounts.length);
    if (!a.name || !a.name.trim()) throw new Error('Please enter the account name.');
    let rec = a.id ? getAccount(a.id) : null;
    if (!rec) { rec = { id: nextId('ACC', 1), status: 'Active' }; db.accounts.push(rec); log('Account Created', 'Accounts', rec.id, '', a.name, { by }); }
    const kind = a.kind || rec.kind || 'Bank';
    if (db.accounts.some(x => x.id !== rec.id && x.name.trim().toLowerCase() === a.name.trim().toLowerCase())) throw new Error('An account named "' + a.name.trim() + '" already exists.');
    Object.assign(rec, { name: a.name.trim(), kind, number: a.number || '', opening: num(a.opening), status: a.status || rec.status });
    if (kind === 'Bank') Object.assign(rec, { bankName: (a.bankName || '').trim(), title: (a.title || '').trim(), branch: (a.branch || '').trim(), iban: (a.iban || '').trim() });
    save(); return rec;
  }

  window.Svc = {
    saveSettings, saveUserPerms, setUserStatus, saveAccount,
    db: D, save, resetDemo, todayStr, nowIso, addDays, dstr, num, round2, sum, nextId,
    currentUser, setCurrentUser, userName, log,
    getProduct, getCustomer, getSupplier, getParty, getInvoice, getAccount, productName, partyName, invoicePartyType, invoiceParty,
    peekNumber, takeNumber, calcItem, calcInvoice, invoicePayments, invoiceCredited, invoicePaid, invoiceBalance, invoiceRefundDue, paymentStatus, invoices,
    stockInOf, stockOutOf, stockOf, reservedOf, availableOf, damagedOf, stockStatus, lowStockProducts, addMovement,
    accountForMethod, accountsForMethod, accountName, addPayment, recordPayment, recordRefund, reverseRefund, signed, partyOutstanding, partyLedger, accountLedger, accountBalance, totalReceivables, totalPayables,
    saveInvoice, payNeeds, payDetails, stockProblems, finalizeInvoice, cancelInvoice, createRevision, pendingCount, EDITABLE,
    createReturn, approveReturn, rejectReturn, returnedQty, createAdjustment, approveAdjustment, rejectAdjustment, saveOrder, orderTotal, pendingOrders, daysUntil,
    saveBom, materialRequirements, saveProduction, startProduction, completeProduction, cancelProduction,
    saveProduct, productInUse, deleteProduct, saveParty, addExpense, updateExpense, deleteExpense, saveUser,
    approved, sumGrand, sumNet, monthlySeries, dailyMovement, categoryStockValue, topSelling, profitLoss, notifications, search
  };
})();
