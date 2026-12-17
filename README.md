# Green Surgical ERP — Medical & Surgical Business Management System (Frontend)

A complete multi-page business management frontend for a medical and surgical equipment
trading and manufacturing business. Plain **HTML5 + CSS3 + vanilla JavaScript + Bootstrap 5 +
Bootstrap Icons + Chart.js**. No Node.js, no npm, no build step.

> **DEMO MODE.** All data you see is sample data kept in your browser's `localStorage`.
> It is **not secure** and **not a database**. The Admin / Data Entry Operator switch is a
> UI demonstration only. Real sign-in, permissions and storage will be done by the PHP + MySQL backend.

## Run it with XAMPP

1. Install and open **XAMPP**, then press **Start** next to **Apache**.
2. Copy this whole `medical-erp` folder into `C:\xampp\htdocs\` (macOS/Linux: `/opt/lampp/htdocs/`).
3. Open **http://localhost/medical-erp/** in Chrome, Edge or Firefox.
4. You land on the dashboard as the Admin (Business Owner).

Everything (Bootstrap, icons, Chart.js) is included in `assets/vendor/`, so it also works **offline**.
Do not open the files by double-clicking them (`file://`) — always use `http://localhost/...`.

### Trying the demo
| To try this… | Do this |
|---|---|
| Switch between users | Top-right profile menu → switch user, or **User Management → Demo role switcher** |
| Purchase → stock up | **New Purchase Invoice** → **Submit Invoice**. It is final at once and stock goes up automatically. |
| Sales → stock down | Same flow with **New Sales Invoice** (insufficient stock is warned about) |
| Partial payment | Open a submitted invoice → **Record Payment** |
| Pending orders | Dashboard → **Pending Orders** banner (or menu → **Pending Orders**). Yellow rows are due today/tomorrow, red are late. Use **Settings → Backup Information → Reset demo data** to load sample orders that show this. |
| Manufacturing | **Manufacturing → New Production Order** → load a material list → **Complete & Add to Stock** |
| Start again from scratch | **Settings → Backup Information → Reset demo data** |

## Folder structure

```
medical-erp/
├── index.html                 Dashboard
├── login.html                 Demo sign-in screen (choose a role)
├── README.md
├── pages/
│   ├── products.html          inventory.html     purchases.html     sales.html
│   ├── pending-orders.html    (open sales + purchase orders, due-soon ones highlighted)
│   ├── manufacturing.html     invoices.html      invoice-create.html
│   ├── invoice-details.html   approvals.html     customers.html     customer-details.html
│   ├── suppliers.html         supplier-details.html
│   ├── accounts.html          expenses.html      reports.html
│   ├── users.html             activity-logs.html settings.html
└── assets/
    ├── css/    style.css  responsive.css  invoice.css
    ├── images/ logo.svg
    ├── vendor/ bootstrap/  bootstrap-icons/  chartjs/      (local copies — no CDN needed)
    └── js/
        ├── config.js          Central configuration (API base URL, demo flag) — no secrets
        ├── api.js             Reusable fetch() wrapper for the future PHP REST API
        ├── data.js            DEMO ONLY: sample data generator
        ├── services.js        Business rules + data access (stock, approvals, ledgers, payments)
        ├── permissions.js     Role/permission helpers (demo; server must enforce later)
        ├── navigation.js      Sidebar menu definition
        ├── app.js             Shared layout (sidebar, top bar), DataTable, modals, toasts, validation
        └── <one file per module>  dashboard, products, inventory, trade (purchases/sales), invoices,
                                   invoice-form, items-editor, invoice-render (A4 + thermal), approvals,
                                   manufacturing, customers, suppliers, parties, party-details,
                                   accounts, payments, expenses, reports, users, activity, settings
```

**One layout, every page.** The sidebar, top bar, breadcrumbs, notifications, search and footer are
built once by `app.js` from `navigation.js`, so all pages stay identical. Each page file only contains
its own content.

## Modules

Dashboard · Products · Inventory (5 tabs) · Purchases (orders, invoices, returns) · Sales (orders, invoices, returns) ·
Manufacturing (orders, BOM, consumption, finished goods, history) · Invoices (A4 + thermal print, PDF, numbering, filters) ·
Returns & Adjustments (approve / reject returns and stock adjustments) · Customers & Suppliers (profile, history, ledger) ·
Accounts & Finance (cash/bank, receivables, payables, payments, ledger, cashbook, P&L) · Expenses ·
Reports (14 reports) · User Management (granular permissions) · Activity Logs · Settings (12 sections).

## Easy-to-use features (for new staff)

* **Help button** (top bar) → "How do I…?" step-by-step guides: purchase invoice, sales invoice, add stock,
  submit an invoice (Admin also sees: record a payment). Shows only what your role may do.
* Plain-English labels, red `*` on required fields, examples in every box, clear error messages next to the field.
* Invoice numbers, prices, totals, discounts and balances are filled in automatically; products are found by name or code.
* Warnings for not enough stock, confirmation before submitting/cancelling, double-click protection,
  and a warning before leaving a form with unsaved information.
* Status is always shown with an icon **and** a word (never colour alone); visible keyboard focus; skip-to-content link.
* The Data Entry Operator sees a shorter menu and a simpler dashboard than the Admin.

## Business rules (all in `services.js`)

* Pending / rejected / draft invoices **never** change stock or ledgers.
* Submitting a **purchase** invoice adds stock; submitting a **sales** invoice removes stock (blocked if stock is insufficient).
* Invoices need no approval: submitting finalizes them at once, and a submitted invoice cannot be submitted twice. Submitted invoices cannot be edited — use *Cancel / Reverse* or *Create revision*.
* Who submitted an invoice, and when, is recorded in its history.
* Payments (full / partial) update the remaining balance and payment status.
* Manufacturing: completing an order consumes materials (incl. wastage) and adds finished goods; costs are calculated.
  The process is **not hard-coded** — any product can be made from any list of materials/parts.

## Connecting the PHP + MySQL backend later

* Set `USE_MOCK_DATA: false` and `API_BASE_URL` in `assets/js/config.js`. **Never put database credentials in the frontend.**
* Pages call only `Svc.*` (services.js) — they never touch `localStorage`. Replace the bodies of those functions
  with `Api.get/post/put/del()` calls (`api.js`, uses cookie sessions) and add `async/await` in the page scripts.
* The server must enforce authentication, roles and permissions, use database transactions for invoice submission/stock/payments,
  and take the cloud backups. Everything marked **DEMO ONLY** (`data.js`, `localStorage` code, role switcher) is removed/replaced then.

## Notes & known limits

* **PDF**: "Save as PDF" opens the browser print window — choose *Save as PDF* as the printer. A server-side PDF generator can be added with the backend.
* **Excel**: exports are `.csv` files that open directly in Excel.
* Native date pickers show dates in the computer's regional format; the app itself displays dates as DD/MM/YYYY.
* Demo data is generated relative to today's date the first time the app opens in a browser.
* Uploaded company logo (Settings) is stored only in the browser in demo mode (max 300 KB).


## Workflow change: no invoice approval
Submitting an invoice saves it as **Submitted**, updates stock and accounts immediately, and cannot run twice. On first load, old data is migrated once: *Approved* becomes *Submitted* (no new postings); *Pending Approval* is submitted and posted once (or returned to Draft if stock is too low); *Draft*, *Rejected* and *Changes Requested* are left alone. Returns and stock adjustments still use the Admin approval screen.


## Starting with your own data (clean start)

The software now starts **completely empty**: no products, customers, suppliers or invoices.
It only contains what it needs to run: an Admin and a Data Entry Operator user, a "Cash in Hand" account,
a "Bank Account", and default units, categories, tax rates and numbering (all editable in **Settings**).

Suggested first steps: Settings → Company Profile (name, address, logo) → Bank Accounts (rename the bank
account and enter the **opening balance** of cash and bank) → add Products (with opening stock) → Customers
and Suppliers (with opening balances if they owe / are owed money) → start invoicing.

* Data is saved in the browser (localStorage). Use **Settings → Backup → Download** to keep a copy.
* **Settings → Backup → Erase all data** removes everything and starts empty again.
* To load the old sample company again (for training), set `LOAD_SAMPLE_DATA: true` in `assets/js/config.js`
  and use "Erase all data" (or open the app in a new browser profile).
