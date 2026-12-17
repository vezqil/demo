/* =====================================================================
   DEMO DATA GENERATOR  — *** MOCK DATA ONLY ***
   All names, phone numbers, prices and invoices below are invented for
   demonstration. This file is NOT a database and will be removed when
   the real PHP/MySQL backend is connected.
   Dates are generated relative to "today" so the dashboard always looks live.
   Every invoice is pushed through the real workflow (submit -> approve) so
   stock, payments and ledgers are always consistent.
   ===================================================================== */
window.DemoData = {
  build(DB) {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dstr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const dayStr = (ago) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago, 12); return dstr(d); };
    const stamp = (ds, h, m) => new Date(ds + 'T' + pad(h) + ':' + pad(m) + ':00').toISOString();

    // deterministic random numbers so every browser sees the same demo
    let seed = 20261122;
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

    const ADMIN = 'Muhammad Usman', OP = 'Hamza Ali';
    const db = DB.data = {
      version: 1, seededOn: new Date().toISOString(), counters: {},
      settings: {
        company: { name: 'Crescent Surgical & Medical Industries', tagline: 'Manufacturers & Traders of Surgical, Hospital & Medical Equipment', address: 'Plot 14, Small Industrial Estate, Sialkot 51310, Punjab, Pakistan', phone: '+92 52 4567890', mobile: '+92 300 1234567', email: 'info@crescent-surgical.example', website: 'www.crescent-surgical.example', ntn: '1234567-8', strn: '12-34-5678-901-23', logo: '' },
        currency: { code: 'PKR', symbol: 'PKR', decimals: 0 },
        tax: { label: 'GST', defaultRate: 18, rates: [{ name: 'GST 18%', rate: 18 }, { name: 'Reduced 5%', rate: 5 }, { name: 'Exempt 0%', rate: 0 }] },
        numbering: {
          purchase: { prefix: 'PI', next: 1, pad: 4, useYear: true }, sales: { prefix: 'SI', next: 1, pad: 4, useYear: true },
          po: { prefix: 'PO', next: 1, pad: 4, useYear: true }, so: { prefix: 'SO', next: 1, pad: 4, useYear: true },
          preturn: { prefix: 'PR', next: 1, pad: 4, useYear: true }, sreturn: { prefix: 'SR', next: 1, pad: 4, useYear: true },
          production: { prefix: 'PRD', next: 1, pad: 4, useYear: true }
        },
        units: ['pcs', 'box', 'pack', 'set', 'pair', 'kg', 'meter', 'sheet', 'roll', 'carton'],
        categories: [
          { name: 'Surgical Instruments', subs: ['Scissors', 'Forceps', 'Handles', 'Holders', 'Retractors', 'Curettes'] },
          { name: 'Hospital Beds', subs: ['Manual Beds', 'Electric Beds', 'Paediatric'] },
          { name: 'Medical Furniture', subs: ['Lockers', 'Couches', 'Trolleys', 'Cabinets', 'Seating'] },
          { name: 'Hospital Equipment', subs: ['Monitoring', 'Respiratory', 'Mobility'] },
          { name: 'Raw Materials', subs: ['Steel', 'Foam & Fabric', 'Paint & Finish', 'Fasteners', 'Plastics'] },
          { name: 'Other Medical Supplies', subs: ['Disposables', 'Dressings'] }
        ],
        paymentMethods: ['Cash', 'Bank Transfer', 'Cheque', 'Easypaisa / JazzCash'],
        expenseCategories: ['Rent', 'Salaries', 'Electricity', 'Transportation', 'Maintenance', 'Office Expenses', 'Manufacturing Expenses', 'Other Expenses'],
        prefs: { pageSize: 10, printLayout: 'a4', sidebarCollapsed: false },
        security: { sessionTimeout: 30, strongPasswords: true, twoFactor: false }
      },
      users: [
        { id: 'U-001', name: ADMIN, email: 'usman@crescent-surgical.example', phone: '+92 300 1111111', role: 'admin', title: 'Business Owner', status: 'Active', lastLogin: new Date().toISOString(), perms: Perm.full() },
        { id: 'U-002', name: OP, email: 'hamza@crescent-surgical.example', phone: '+92 301 2222222', role: 'operator', title: 'Data Entry Operator', status: 'Active', lastLogin: stamp(dayStr(1), 9, 12), perms: Perm.operatorDefaults() }
      ],
      accounts: [
        { id: 'ACC-1', name: 'Cash in Hand', kind: 'Cash', opening: 600000, status: 'Active' },
        { id: 'ACC-2', name: 'Meezan Bank — Current A/C', kind: 'Bank', opening: 9000000, status: 'Active', number: '0101-XXXXXX-01', bankName: 'Meezan Bank', title: 'Crescent Surgical', branch: 'Main Branch', iban: '' },
        { id: 'ACC-3', name: 'HBL — Business A/C', kind: 'Bank', opening: 4000000, status: 'Active', number: '1234-XXXXXXX-03', bankName: 'HBL', title: 'Crescent Surgical', branch: 'Main Branch', iban: '' }
      ],
      products: [], customers: [], suppliers: [], invoices: [], movements: [], payments: [], expenses: [],
      orders: [], returns: [], adjustments: [], boms: [], production: [], logs: []
    };

    /* ---------- CLEAN START: no products, customers, invoices... — only what the software needs to run ---------- */
    if (!APP_CONFIG.LOAD_SAMPLE_DATA) {
      db.settings.company = { name: 'Your Company Name', tagline: '', address: '', phone: '', mobile: '', email: '', website: '', ntn: '', strn: '', logo: '' };
      db.users = [
        { id: 'U-001', name: 'Administrator', email: 'admin@yourcompany.example', phone: '', role: 'admin', title: 'Business Owner', status: 'Active', lastLogin: new Date().toISOString(), perms: Perm.full() },
        { id: 'U-002', name: 'Data Entry Operator', email: 'operator@yourcompany.example', phone: '', role: 'operator', title: 'Data Entry Operator', status: 'Active', lastLogin: '', perms: Perm.operatorDefaults() }
      ];
      db.accounts = [
        { id: 'ACC-1', name: 'Cash in Hand', kind: 'Cash', opening: 0, status: 'Active' },
        { id: 'ACC-2', name: 'Bank Account', kind: 'Bank', opening: 0, status: 'Active', number: '', bankName: '', title: '', branch: '', iban: '' }
      ];
      db.counters = { U: 2, ACC: 2 };
      return;
    }

    /* ---------- products ---------- */
    const P = [
      // name, sku, category, sub, unit, buy, sell, min, type, open, description
      ['Mayo Scissors Straight 6"', 'SI-1001', 'Surgical Instruments', 'Scissors', 'pcs', 650, 1150, 40, 'Finished Product', 220, 'German-pattern stainless steel dissecting scissors, 6 inch.'],
      ['Artery Forceps Straight 5"', 'SI-1002', 'Surgical Instruments', 'Forceps', 'pcs', 480, 850, 60, 'Finished Product', 300, 'Haemostatic artery forceps with ratchet lock.'],
      ['Scalpel Handle No.4', 'SI-1003', 'Surgical Instruments', 'Handles', 'pcs', 190, 380, 80, 'Finished Product', 400, 'Reusable scalpel handle for No.20-25 blades.'],
      ['Needle Holder Mayo-Hegar 6"', 'SI-1004', 'Surgical Instruments', 'Holders', 'pcs', 720, 1250, 40, 'Finished Product', 180, 'Tungsten-carbide insert needle holder.'],
      ['Tissue Forceps Adson 4.75"', 'SI-1005', 'Surgical Instruments', 'Forceps', 'pcs', 540, 950, 50, 'Finished Product', 38, 'Fine-tooth tissue forceps.'],
      ['Retractor Langenbeck', 'SI-1006', 'Surgical Instruments', 'Retractors', 'pcs', 1100, 1900, 25, 'Finished Product', 90, 'Single-ended abdominal retractor.'],
      ['Bone Curette Double Ended', 'SI-1007', 'Surgical Instruments', 'Curettes', 'pcs', 780, 1350, 20, 'Finished Product', 60, 'Orthopaedic bone curette, double ended.'],
      ['Dissecting Forceps Toothed 6"', 'SI-1008', 'Surgical Instruments', 'Forceps', 'pcs', 430, 780, 60, 'Finished Product', 250, 'Toothed dissecting forceps.'],
      ['Manual Hospital Bed 2-Crank', 'HB-2001', 'Hospital Beds', 'Manual Beds', 'pcs', 38000, 58500, 5, 'Finished Product', 14, 'Two-function manual bed, powder-coated steel frame with side rails.'],
      ['Electric ICU Bed 5-Function', 'HB-2002', 'Hospital Beds', 'Electric Beds', 'pcs', 165000, 245000, 2, 'Finished Product', 6, 'Five-function electric ICU bed with remote and side rails.'],
      ['Semi-Fowler Bed 3-Crank', 'HB-2003', 'Hospital Beds', 'Manual Beds', 'pcs', 45500, 69000, 4, 'Finished Product', 5, 'Three-function manual semi-Fowler bed.'],
      ['Paediatric Cot with Rails', 'HB-2004', 'Hospital Beds', 'Paediatric', 'pcs', 26000, 39500, 3, 'Finished Product', 7, 'Paediatric cot with drop-down rails.'],
      ['Bedside Locker ABS Top', 'MF-3001', 'Medical Furniture', 'Lockers', 'pcs', 9800, 15500, 10, 'Finished Product', 35, 'Bedside locker with ABS top and lower cabinet.'],
      ['Examination Couch', 'MF-3002', 'Medical Furniture', 'Couches', 'pcs', 21500, 34000, 4, 'Finished Product', 12, 'Padded examination couch with paper-roll holder.'],
      ['Instrument Trolley Stainless', 'MF-3003', 'Medical Furniture', 'Trolleys', 'pcs', 14200, 22500, 6, 'Finished Product', 20, 'Two-shelf stainless steel instrument trolley.'],
      ['Medicine Cabinet Glass Door', 'MF-3004', 'Medical Furniture', 'Cabinets', 'pcs', 17500, 27500, 4, 'Finished Product', 9, 'Lockable steel cabinet with glass doors.'],
      ['Patient Waiting Chair 3-Seater', 'MF-3005', 'Medical Furniture', 'Seating', 'pcs', 11800, 18900, 5, 'Finished Product', 15, 'Three-seater waiting chair, powder-coated.'],
      ['Digital BP Monitor (Arm Type)', 'HE-4001', 'Hospital Equipment', 'Monitoring', 'pcs', 3900, 6200, 15, 'Trading Product', 60, 'Automatic digital blood pressure monitor.'],
      ['Fingertip Pulse Oximeter', 'HE-4002', 'Hospital Equipment', 'Monitoring', 'pcs', 2100, 3600, 20, 'Trading Product', 85, 'SpO2 and pulse rate fingertip oximeter.'],
      ['Compressor Nebulizer Machine', 'HE-4003', 'Hospital Equipment', 'Respiratory', 'pcs', 4600, 7400, 10, 'Trading Product', 7, 'Compressor nebulizer with adult/child masks.'],
      ['Electric Suction Machine', 'HE-4004', 'Hospital Equipment', 'Respiratory', 'pcs', 16500, 25500, 4, 'Trading Product', 10, 'Portable electric suction unit.'],
      ['Oxygen Flow Meter with Humidifier', 'HE-4005', 'Hospital Equipment', 'Respiratory', 'pcs', 2300, 3900, 15, 'Trading Product', 50, 'Wall-type oxygen flow meter with humidifier bottle.'],
      ['Wheelchair Standard Folding', 'HE-4006', 'Hospital Equipment', 'Mobility', 'pcs', 12800, 19800, 6, 'Trading Product', 18, 'Foldable steel wheelchair.'],
      ['Stainless Steel Sheet 304', 'RM-5001', 'Raw Materials', 'Steel', 'kg', 540, 600, 300, 'Raw Material', 2400, 'Grade 304 stainless sheet for furniture and trolleys.'],
      ['Stainless Steel Rod 316L', 'RM-5002', 'Raw Materials', 'Steel', 'kg', 780, 850, 200, 'Raw Material', 1500, 'Surgical-grade 316L rod stock.'],
      ['Mild Steel Tube 1 inch', 'RM-5003', 'Raw Materials', 'Steel', 'meter', 310, 350, 400, 'Raw Material', 3000, 'Mild steel tube for bed frames.'],
      ['Mattress Foam Sheet', 'RM-5004', 'Raw Materials', 'Foam & Fabric', 'sheet', 2200, 2500, 30, 'Raw Material', 120, 'High-density foam sheet for mattresses.'],
      ['Screws & Bolts Assorted', 'RM-5005', 'Raw Materials', 'Fasteners', 'pack', 450, 520, 40, 'Raw Material', 160, 'Assorted fastener pack for assembly.'],
      ['Powder Coating Paint', 'RM-5006', 'Raw Materials', 'Paint & Finish', 'kg', 1350, 1500, 50, 'Raw Material', 22, 'Epoxy powder coating, white/grey.'],
      ['ABS Plastic Board', 'RM-5007', 'Raw Materials', 'Plastics', 'sheet', 3100, 3500, 10, 'Raw Material', 46, 'ABS board for locker tops and panels.'],
      ['Castor Wheel 4" with Brake', 'AC-6001', 'Raw Materials', 'Fasteners', 'pcs', 420, 520, 80, 'Assembly Component', 600, 'Heavy-duty 4 inch braked castor.'],
      ['Bed Mattress PVC Cover', 'AC-6002', 'Hospital Beds', 'Manual Beds', 'pcs', 4800, 6200, 12, 'Assembly Component', 55, 'Waterproof PVC mattress with foam core.'],
      ['Crank Handle Set', 'AC-6003', 'Hospital Beds', 'Manual Beds', 'set', 1150, 1500, 15, 'Assembly Component', 70, 'Folding crank handle set for manual beds.'],
      ['Side Rail Pair Foldable', 'AC-6004', 'Hospital Beds', 'Manual Beds', 'pair', 3600, 4800, 10, 'Assembly Component', 40, 'Foldable stainless side rails (pair).'],
      ['Linear Actuator 24V', 'AC-6005', 'Hospital Beds', 'Electric Beds', 'pcs', 14500, 18000, 4, 'Assembly Component', 9, '24V linear actuator for electric beds.'],
      ['IV Pole Attachment', 'AC-6006', 'Hospital Beds', 'Manual Beds', 'pcs', 1250, 1800, 8, 'Assembly Component', 0, 'Stainless IV pole that clips onto the bed frame.'],
      ['Surgical Gloves Sterile (Box of 50 pairs)', 'OS-7001', 'Other Medical Supplies', 'Disposables', 'box', 1450, 2100, 40, 'Trading Product', 300, 'Sterile latex surgical gloves, size 7.5.'],
      ['Face Mask 3-Ply (Box of 50)', 'OS-7002', 'Other Medical Supplies', 'Disposables', 'box', 160, 260, 100, 'Trading Product', 900, '3-ply disposable face masks.'],
      ['Disposable Syringe 5ml (Box of 100)', 'OS-7003', 'Other Medical Supplies', 'Disposables', 'box', 520, 780, 80, 'Trading Product', 450, 'Sterile disposable syringes with needle.'],
      ['Cotton Bandage Roll 4" (Pack of 12)', 'OS-7004', 'Other Medical Supplies', 'Dressings', 'pack', 360, 560, 50, 'Trading Product', 220, 'Cotton crepe bandage rolls.']
    ];
    const keepLow = ['SI-1005', 'HE-4003', 'HB-2003']; // deliberately low so the dashboard shows alerts
    P.forEach(r => { if (['Finished Product', 'Trading Product'].includes(r[8]) && r[2] !== 'Other Medical Supplies' && !keepLow.includes(r[1])) r[9] = r[9] * 3; });
    P.forEach((r, i) => db.products.push({ id: 'P-' + pad(i + 1).padStart(4, '0'), name: r[0], sku: r[1], category: r[2], subcategory: r[3], unit: r[4], purchasePrice: r[5], sellingPrice: r[6], minStock: r[7], type: r[8], openingStock: r[9], description: r[10], status: 'Active', image: '' }));
    db.counters.P = P.length;
    const pid = (sku) => db.products.find(p => p.sku === sku).id;

    /* ---------- customers & suppliers ---------- */
    const C = [
      ['Dr. Faisal Rehman', 'City General Hospital', 'Hospital', '+92 42 3511 2200', 'purchase@citygeneral.example', 'Jail Road', 'Lahore', 250000, 3000000],
      ['Mr. Aslam Pervez', 'Rehmat Teaching Hospital', 'Hospital', '+92 41 2600 345', 'stores@rehmat.example', 'Canal Road', 'Faisalabad', 0, 2500000],
      ['Ms. Nadia Hussain', 'Green Valley Hospital', 'Hospital', '+92 51 2290 880', 'admin@greenvalley.example', 'F-8 Markaz', 'Islamabad', 120000, 2000000],
      ['Dr. Imran Qureshi', "Mercy Children's Hospital", 'Hospital', '+92 61 4580 120', 'imran@mercychildren.example', 'Nishtar Road', 'Multan', 0, 1500000],
      ['Mr. Bilal Chaudhry', 'Karachi Medical Traders', 'Medical Dealer', '+92 21 3241 5566', 'bilal@kmtraders.example', 'Saddar', 'Karachi', 480000, 2500000],
      ['Mr. Zahid Mehmood', 'Punjab Surgical Dealers', 'Medical Dealer', '+92 42 3763 9090', 'zahid@pbsurgical.example', 'McLeod Road', 'Lahore', 0, 2000000],
      ['Mr. Hassan Raza', 'Hassan Surgical Wholesale', 'Medical Dealer', '+92 91 2570 777', 'hassan@hsw.example', 'Khyber Bazaar', 'Peshawar', 90000, 1200000],
      ['Mr. Shahid Ali', 'Bilal Medical Store', 'Retail Customer', '+92 300 8761234', '', 'Satellite Town', 'Rawalpindi', 0, 300000],
      ['Ms. Sana Iqbal', 'Health Plus Pharmacy', 'Retail Customer', '+92 321 4455667', 'sana@healthplus.example', 'Model Town', 'Gujranwala', 0, 400000],
      ['Dr. Rabia Anwar', 'Care & Cure Clinic', 'Retail Customer', '+92 333 1122334', '', 'Gulberg', 'Lahore', 0, 250000],
      ['Mr. Tariq Mehmood', '', 'Individual Customer', '+92 345 6677889', '', 'Street 5, Sector G-10', 'Islamabad', 0, 100000],
      ['Mrs. Ayesha Khan', '', 'Individual Customer', '+92 302 9988776', 'ayesha.k@example.com', 'Block B, Gulshan-e-Iqbal', 'Karachi', 0, 100000]
    ];
    C.forEach((r, i) => db.customers.push({ id: 'C-' + pad(i + 1).padStart(3, '0'), name: r[0], business: r[1], type: r[2], phone: r[3], email: r[4], address: r[5], city: r[6], opening: r[7], creditLimit: r[8], status: 'Active' }));
    db.counters.C = C.length;
    const S = [
      ['Mr. Rashid Butt', 'Sialkot Steel Traders', '+92 52 3250 111', 'sales@sialkotsteel.example', 'Paris Road', 'Sialkot', 200000],
      ['Mr. Kamran Sheikh', 'Gujranwala Foam & Fabrics', '+92 55 3820 450', 'kamran@gjfoam.example', 'GT Road', 'Gujranwala', 0],
      ['Mr. Naveed Akhtar', 'Lahore Wheels & Castors', '+92 42 3768 4400', 'naveed@lwc.example', 'Bund Road', 'Lahore', 85000],
      ['Mr. Adeel Farooq', 'Pak Hardware Fasteners', '+92 42 3767 1212', 'adeel@pakhardware.example', 'Brandreth Road', 'Lahore', 0],
      ['Mr. Salman Qadir', 'Karachi MedEquip Imports', '+92 21 3567 8800', 'imports@kmedequip.example', 'Korangi Industrial Area', 'Karachi', 350000],
      ['Ms. Hina Javed', 'Rawalpindi Disposable Supplies', '+92 51 5550 321', 'hina@rwpdisposables.example', 'Murree Road', 'Rawalpindi', 0],
      ['Mr. Faisal Mirza', 'Faisal Paint House', '+92 52 3555 678', 'faisal@fphouse.example', 'Daska Road', 'Sialkot', 0],
      ['Mr. Usama Gill', 'Daska Surgical Parts', '+92 52 6610 909', 'usama@daskaparts.example', 'Main Bazaar', 'Daska', 40000]
    ];
    S.forEach((r, i) => db.suppliers.push({ id: 'S-' + pad(i + 1).padStart(3, '0'), name: r[0], business: r[1], phone: r[2], email: r[3], address: r[4], city: r[5], opening: r[6], status: 'Active' }));
    db.counters.S = S.length;
    const supplies = { 'S-001': ['RM-5001', 'RM-5002', 'RM-5003'], 'S-002': ['RM-5004', 'AC-6002'], 'S-003': ['AC-6001', 'AC-6003', 'AC-6004'], 'S-004': ['RM-5005', 'RM-5007'], 'S-005': ['HE-4001', 'HE-4002', 'HE-4003', 'HE-4004', 'HE-4005', 'HE-4006', 'AC-6005'], 'S-006': ['OS-7001', 'OS-7002', 'OS-7003', 'OS-7004'], 'S-007': ['RM-5006'], 'S-008': ['AC-6006', 'AC-6003'] };
    const bulk = { 'RM-5001': [300, 900], 'RM-5002': [200, 600], 'RM-5003': [500, 1500], 'RM-5004': [20, 60], 'AC-6002': [15, 40], 'AC-6001': [100, 300], 'AC-6003': [20, 60], 'AC-6004': [15, 40], 'RM-5005': [30, 80], 'RM-5007': [10, 30], 'RM-5006': [40, 100], 'AC-6006': [10, 30], 'AC-6005': [4, 10] };

    /* ---------- BOMs (examples only — editable in the Manufacturing page) ---------- */
    const comp = (sku, q) => ({ productId: pid(sku), qty: q });
    Svc.saveBom({ productId: pid('HB-2001'), name: 'Manual Hospital Bed 2-Crank — standard', components: [comp('RM-5003', 18), comp('AC-6001', 4), comp('AC-6002', 1), comp('AC-6003', 2), comp('AC-6004', 1), comp('RM-5005', 2), comp('RM-5006', 1.5)] });
    Svc.saveBom({ productId: pid('HB-2002'), name: 'Electric ICU Bed — standard', components: [comp('RM-5003', 24), comp('AC-6001', 4), comp('AC-6002', 1), comp('AC-6005', 3), comp('AC-6004', 1), comp('RM-5005', 3), comp('RM-5006', 2)] });
    Svc.saveBom({ productId: pid('MF-3001'), name: 'Bedside Locker — standard', components: [comp('RM-5001', 6), comp('RM-5007', 0.5), comp('AC-6001', 4), comp('RM-5005', 1)] });
    Svc.saveBom({ productId: pid('SI-1001'), name: 'Mayo Scissors — per piece', components: [comp('RM-5002', 0.15)] });

    /* ---------- timeline of events ---------- */
    const events = [];
    for (let i = 0; i < 34; i++) events.push({ ago: Math.floor(Math.pow(rnd(), 1.25) * 176) + 2, kind: 'purchase' });
    for (let i = 0; i < 135; i++) events.push({ ago: Math.floor(Math.pow(rnd(), 1.45) * 176) + 2, kind: 'sales' });
    [0, 0, 0, 1, 1].forEach(a => events.push({ ago: a, kind: 'sales' }));
    [0, 1].forEach(a => events.push({ ago: a, kind: 'purchase' }));
    events.push({ ago: 82, kind: 'prod', sku: 'HB-2001', qty: 6, labour: 42000, overhead: 18000, waste: { 'RM-5003': 4, 'RM-5006': 0.5 } });
    events.push({ ago: 47, kind: 'prod', sku: 'MF-3001', qty: 15, labour: 30000, overhead: 12000, waste: { 'RM-5001': 3 } });
    events.push({ ago: 21, kind: 'prod', sku: 'SI-1001', qty: 120, labour: 36000, overhead: 9000, waste: { 'RM-5002': 0.6 } });
    events.sort((a, b) => b.ago - a.ago);

    const lineFor = (sku, qty, kind) => { const p = db.products.find(x => x.sku === sku); return { productId: p.id, qty, price: Math.round((kind === 'sales' ? p.sellingPrice : p.purchasePrice) * (0.97 + rnd() * 0.08)), disc: kind === 'sales' ? pick([0, 0, 0, 2, 5]) : pick([0, 0, 2]), tax: rnd() < 0.9 ? 18 : 0 }; };
    const patchTimes = (inv, ds, logCountBefore) => {
      inv.createdAt = stamp(ds, 9, ri(0, 59)); inv.submittedAt = stamp(ds, 10, ri(0, 59));
      if (inv.history[0]) inv.history[0].at = inv.submittedAt;
      const n = db.logs.length - logCountBefore;
      for (let i = 0; i < n; i++) if (/Submitted$/.test(db.logs[i].action)) db.logs[i].at = inv.submittedAt;
    };
    const money = (g, frac) => frac >= 1 ? g : Math.min(g, Math.round(g * frac / 500) * 500);

    events.forEach(ev => {
      const ds = dayStr(ev.ago);
      if (ev.kind === 'prod') {
        const bom = db.boms.find(b => b.productId === pid(ev.sku));
        const po = Svc.saveProduction({ productId: pid(ev.sku), qty: ev.qty, bomId: bom.id, startDate: dayStr(ev.ago + 4), materials: bom.components.map(c => ({ productId: c.productId, perUnit: c.qty })), labour: ev.labour, overhead: ev.overhead }, OP);
        po.createdAt = stamp(dayStr(ev.ago + 5), 9, 30);
        const before = db.logs.length;
        try {
          Svc.completeProduction(po.id, { actualOutput: ev.qty, labour: ev.labour, overhead: ev.overhead, materials: po.materials.map(m => ({ productId: m.productId, usedQty: m.estQty, wasteQty: (ev.waste && ev.waste[db.products.find(p => p.id === m.productId).sku]) || 0 })) }, ADMIN, stamp(ds, 16, 5));
        } catch (e) { po.status = 'Cancelled'; }
        for (let i = 0; i < db.logs.length - before; i++) db.logs[i].at = stamp(ds, 16, 5);
        return;
      }
      if (ev.kind === 'purchase') {
        const sid = pick(Object.keys(supplies)); const skus = supplies[sid].slice().sort(() => rnd() - .5).slice(0, ri(1, Math.min(3, supplies[sid].length)));
        const items = skus.map(sku => { const b = bulk[sku] || [30, 120]; return lineFor(sku, ri(b[0], b[1]), 'purchase'); });
        const g = Svc.calcInvoice({ items }).grand; const frac = pick([1, 1, 0.5, 0.6, 0]);
        const before = db.logs.length;
        const inv = Svc.saveInvoice({ type: 'purchase', partyId: sid, date: ds, supplierRef: 'BILL-' + ri(1000, 9999), items, paidInitial: money(g, frac), method: pick(['Bank Transfer', 'Bank Transfer', 'Cash', 'Cheque']), notes: '' }, { submit: true, by: OP, at: stamp(ds, ri(11, 16), ri(0, 59)) });
        patchTimes(inv, ds, before); return;
      }
      // sales
      const cust = pick(db.customers); const isBig = cust.type === 'Hospital' || cust.type === 'Medical Dealer';
      const pool = db.products.filter(p => ['Finished Product', 'Trading Product'].includes(p.type) && Svc.stockOf(p.id) > p.minStock * 1.3).sort(() => rnd() - .5);
      const items = [];
      for (const p of pool) {
        if (items.length >= (isBig ? ri(1, 4) : ri(1, 2))) break;
        const stock = Svc.stockOf(p.id); let q;
        if (p.category === 'Hospital Beds') q = ri(1, isBig ? 3 : 1); else if (p.category === 'Medical Furniture') q = ri(1, isBig ? 5 : 2);
        else if (p.category === 'Hospital Equipment') q = ri(1, isBig ? 8 : 2); else q = ri(isBig ? 10 : 1, isBig ? 60 : 10);
        q = Math.min(q, Math.floor(stock * 0.3) || 1); if (q > stock || q < 1) continue;
        items.push(lineFor(p.sku, q, 'sales'));
      }
      if (!items.length) return;
      const g = Svc.calcInvoice({ items }).grand; const frac = cust.type === 'Hospital' ? pick([0, 0.4, 0.5, 1]) : cust.type === 'Medical Dealer' ? pick([0.5, 0.7, 1, 1]) : 1;
      const saleType = cust.type === 'Hospital' ? 'Hospital' : cust.type === 'Medical Dealer' ? pick(['Wholesale', 'Dealer']) : cust.type === 'Retail Customer' ? 'Retail' : 'Individual';
      const before = db.logs.length;
      let inv; try { inv = Svc.saveInvoice({ type: 'sales', partyId: cust.id, date: ds, saleType, items, paidInitial: money(g, frac), method: frac >= 1 && !isBig ? pick(['Cash', 'Easypaisa / JazzCash']) : pick(['Bank Transfer', 'Cheque']), notes: '' }, { submit: true, by: OP, at: stamp(ds, ri(11, 16), ri(0, 59)) }); } catch (e) { return; }
      patchTimes(inv, ds, before);
    });

    /* ---------- later payments on older invoices (partial payments) ---------- */
    db.invoices.filter(i => i.status === 'Submitted').forEach(inv => {
      const bal = Svc.invoiceBalance(inv); const age = Math.round((today - new Date(inv.date + 'T12:00:00')) / 864e5);
      if (bal > 1000 && age > 15 && rnd() < 0.55) {
        const gap = ri(8, Math.min(40, age - 1)); const ds = Svc.addDays(inv.date, gap);
        const amt = rnd() < 0.5 ? bal : Math.max(500, Math.round(bal * (0.4 + rnd() * 0.4) / 500) * 500);
        const before = db.logs.length;
        try {
          const pay = Svc.recordPayment({ partyType: Svc.invoicePartyType(inv), partyId: inv.partyId, invoiceId: inv.id, amount: Math.min(amt, bal), method: pick(['Bank Transfer', 'Cheque', 'Cash']), date: ds, note: 'Part payment' }, { by: ADMIN });
          pay.at = stamp(ds, 12, 20);
          for (let i = 0; i < db.logs.length - before; i++) db.logs[i].at = stamp(ds, 12, 20);
        } catch (e) { /* ignore */ }
      }
    });

    /* ---------- expenses ---------- */
    const addExp = (ago, cat, desc, amount, method, ref) => {
      const ds = dayStr(ago); const before = db.logs.length;
      const e = Svc.addExpense({ date: ds, category: cat, description: desc, amount, method, ref: ref || '' }, ADMIN);
      for (let i = 0; i < db.logs.length - before; i++) db.logs[i].at = stamp(ds, 15, 10);
      return e;
    };
    for (let m = 0; m < 6; m++) {
      const base = m * 30 + 3;
      if (base > 175) continue;
      addExp(base + 1, 'Rent', 'Factory & showroom rent', 60000, 'Bank Transfer', 'RENT-' + pad(6 - m));
      addExp(base + 2, 'Salaries', 'Monthly staff salaries', 135000 + ri(0, 3) * 5000, 'Bank Transfer', 'SAL-' + pad(6 - m));
      addExp(base + 8, 'Electricity', 'Electricity bill (factory)', 32000 + ri(0, 20) * 1000, 'Cash', 'LESCO-' + ri(1000, 9999));
      addExp(base + 12, 'Transportation', 'Freight & delivery charges', ri(8, 25) * 1000, 'Cash', '');
      if (m % 2 === 0) addExp(base + 15, 'Maintenance', 'Machine servicing & repairs', ri(6, 20) * 1000, 'Cash', '');
      if (m % 2 === 1) addExp(base + 17, 'Manufacturing Expenses', 'Welding rods, grinding discs & consumables', ri(10, 25) * 1000, 'Cash', '');
      addExp(base + 20, 'Office Expenses', 'Stationery, internet & phone', ri(4, 10) * 1000, 'Cash', '');
    }
    addExp(9, 'Other Expenses', 'Staff tea & refreshments', 6500, 'Cash', '');
    addExp(0, 'Transportation', 'Delivery van fuel', 14500, 'Cash', '');

    /* ---------- orders ---------- */
    const ordLine = (sku, q, kind) => { const p = db.products.find(x => x.sku === sku); return { productId: p.id, qty: q, price: kind === 'sales' ? p.sellingPrice : p.purchasePrice, disc: 0, tax: 18 }; };
    const o1 = Svc.saveOrder({ kind: 'purchase', partyId: 'S-005', date: dayStr(6), expectedDate: Svc.addDays(dayStr(0), 1), items: [ordLine('HE-4003', 12, 'purchase'), ordLine('HE-4002', 30, 'purchase')], notes: 'Urgent — nebulizer stock is low.' }, ADMIN); o1.status = 'Sent';
    Svc.saveOrder({ kind: 'purchase', partyId: 'S-007', date: dayStr(1), expectedDate: Svc.addDays(dayStr(0), 10), items: [ordLine('RM-5006', 80, 'purchase')], notes: 'Paint for next bed production batch.' }, OP);
    const o3 = Svc.saveOrder({ kind: 'purchase', partyId: 'S-003', date: dayStr(20), items: [ordLine('AC-6001', 200, 'purchase')] }, ADMIN); o3.status = 'Received';
    const s1 = Svc.saveOrder({ kind: 'sales', partyId: 'C-002', date: dayStr(3), expectedDate: Svc.addDays(dayStr(0), 0), saleType: 'Hospital', items: [ordLine('HB-2001', 3, 'sales'), ordLine('MF-3001', 6, 'sales')], notes: 'Delivery to hospital store, Faisalabad.' }, OP); s1.status = 'Confirmed';
    Svc.saveOrder({ kind: 'sales', partyId: 'C-005', date: dayStr(0), saleType: 'Dealer', items: [ordLine('SI-1002', 100, 'sales'), ordLine('SI-1008', 80, 'sales')] }, OP);
    const s3 = Svc.saveOrder({ kind: 'sales', partyId: 'C-009', date: dayStr(12), saleType: 'Retail', items: [ordLine('OS-7001', 10, 'sales')] }, OP); s3.status = 'Cancelled';

    /* ---------- approvals queue (what the Admin sees today) ---------- */
    const mk = (type, partyId, skus, extra, submit, ago) => {
      const items = skus.map(s => lineFor(s[0], s[1], type));
      const g = Svc.calcInvoice({ items }).grand; const ds = dayStr(ago || 0); const before = db.logs.length;
      const inv = Svc.saveInvoice(Object.assign({ type, partyId, date: ds, items, paidInitial: 0, method: 'Cash', notes: '' }, extra || {}, { paidInitial: money(g, (extra && extra.paidFrac) || 0) }), { submit, by: OP });
      patchTimes(inv, ds, before); if (!submit) inv.history[0].at = stamp(ds, 11, 5); return inv;
    };
    mk('sales', 'C-001', [['HB-2001', 2], ['MF-3001', 4]], { saleType: 'Hospital', paidFrac: 0.5, method: 'Bank Transfer', notes: 'Delivery within 5 working days.' }, true, 0);
    mk('sales', 'C-006', [['SI-1002', 60], ['SI-1004', 40], ['SI-1008', 50]], { saleType: 'Dealer', paidFrac: 1, method: 'Bank Transfer' }, true, 0);
    mk('sales', 'C-009', [['HE-4001', 5], ['HE-4002', 8]], { saleType: 'Retail', paidFrac: 1, method: 'Cash' }, true, 1);
    mk('purchase', 'S-006', [['OS-7001', 150], ['OS-7002', 300]], { supplierRef: 'RDS-4471', paidFrac: 0.5, method: 'Bank Transfer' }, true, 0);
    mk('purchase', 'S-001', [['RM-5001', 600], ['RM-5003', 900]], { supplierRef: 'STL-2290', paidFrac: 0, method: 'Cheque' }, true, 1);
    const cr = mk('sales', 'C-003', [['HB-2002', 1], ['MF-3003', 2]], { saleType: 'Hospital', paidFrac: 0 }, true, 2);
    const rj = mk('sales', 'C-011', [['HE-4004', 1]], { saleType: 'Individual', paidFrac: 1 }, true, 4);
    mk('sales', 'C-010', [['OS-7001', 12], ['OS-7003', 20]], { saleType: 'Retail', paidFrac: 0.5 }, false, 0);
    mk('purchase', 'S-005', [['HE-4003', 12]], { supplierRef: 'KME-0912', paidFrac: 0 }, false, 0);

    /* ---------- returns & adjustments ---------- */
    const oldSale = db.invoices.find(i => i.type === 'sales' && i.status === 'Submitted' && i.date <= dayStr(30) && i.items.some(x => x.qty >= 2));
    if (oldSale) { const it = oldSale.items.find(x => x.qty >= 2); const r = Svc.createReturn({ invoiceId: oldSale.id, items: [{ productId: it.productId, qty: 1 }], reason: 'Item arrived with a damaged finish', date: Svc.addDays(oldSale.date, 6) }, OP); Svc.approveReturn(r.id, ADMIN, stamp(Svc.addDays(oldSale.date, 7), 13, 0)); r.approvedAt = stamp(Svc.addDays(oldSale.date, 7), 13, 0); }
    const recentSale = db.invoices.find(i => i.type === 'sales' && i.status === 'Submitted' && i.date <= dayStr(3) && i.date >= dayStr(15) && i.items.some(x => x.qty >= 2));
    if (recentSale) { const it = recentSale.items.find(x => x.qty >= 2); try { Svc.createReturn({ invoiceId: recentSale.id, items: [{ productId: it.productId, qty: 1 }], reason: 'Customer ordered the wrong size' }, OP); } catch (e) {} }
    const aCount = db.products.find(p => p.sku === 'SI-1005');
    try { Svc.createAdjustment({ productId: aCount.id, dir: 'out', qty: 3, reason: 'Damaged', note: 'Dropped during polishing' }, ADMIN, true); } catch (e) {}
    try { Svc.createAdjustment({ productId: pid('SI-1003'), dir: 'in', qty: 12, reason: 'Count correction', note: 'Found 12 pieces in the finishing section during stock count' }, OP, false); } catch (e) {}

    // physical-count corrections so a few products show low-stock alerts on the dashboard
    [['HE-4003', 6], ['RM-5006', 30], ['AC-6005', 3], ['OS-7004', 35], ['SI-1006', 15]].forEach(t => {
      const p = db.products.find(x => x.sku === t[0]); const st = Svc.stockOf(p.id);
      if (st > t[1]) Svc.createAdjustment({ productId: p.id, dir: 'out', qty: Math.round((st - t[1]) * 100) / 100, reason: 'Count correction', note: 'Physical count was lower than the system quantity' }, ADMIN, true);
    });

    /* ---------- production queue ---------- */
    const bomHB = db.boms.find(b => b.productId === pid('HB-2001'));
    const inProg = Svc.saveProduction({ productId: pid('HB-2001'), qty: 4, bomId: bomHB.id, startDate: dayStr(3), dueDate: Svc.addDays(dayStr(0), 4), materials: bomHB.components.map(c => ({ productId: c.productId, perUnit: c.qty })), labour: 30000, overhead: 12000 }, OP); Svc.startProduction(inProg.id, ADMIN);
    const bomICU = db.boms.find(b => b.productId === pid('HB-2002'));
    Svc.saveProduction({ productId: pid('HB-2002'), qty: 2, bomId: bomICU.id, startDate: Svc.addDays(dayStr(0), 2), dueDate: Svc.addDays(dayStr(0), 12), materials: bomICU.components.map(c => ({ productId: c.productId, perUnit: c.qty })), labour: 40000, overhead: 20000 }, ADMIN);
    // flexible example: no BOM, materials chosen by hand
    Svc.saveProduction({ productId: pid('MF-3003'), qty: 10, startDate: Svc.addDays(dayStr(0), 1), dueDate: Svc.addDays(dayStr(0), 9), materials: [{ productId: pid('RM-5001'), perUnit: 12 }, { productId: pid('AC-6001'), perUnit: 4 }, { productId: pid('RM-5005'), perUnit: 1 }], labour: 25000, overhead: 8000, notes: 'Planned without a BOM — materials entered by hand.' }, OP);

    /* ---------- a few older log lines for realism ---------- */
    const oldLog = (ago, user, action, module, rid, prev, next) => db.logs.push({ id: 'LOG-' + pad(900 + db.logs.length).padStart(5, '0'), at: stamp(dayStr(ago), 10, ri(0, 59)), user, action, module, recordId: rid, prev, next });
    oldLog(150, ADMIN, 'Product Created', 'Products', 'P-0009', '', 'Manual Hospital Bed 2-Crank');
    oldLog(120, ADMIN, 'Product Updated', 'Products', 'P-0010', 'Selling price 235,000', 'Selling price 245,000');
    oldLog(95, ADMIN, 'Product Updated', 'Products', 'P-0001', 'Selling price 1,100', 'Selling price 1,150');
    oldLog(60, ADMIN, 'User Created', 'Users', 'U-002', '', OP);
    db.logs.sort((a, b) => b.at.localeCompare(a.at));

    /* ---------- make sure no account ever goes negative in the demo ---------- */
    db.accounts.forEach(a => { const l = Svc.accountLedger(a.id); const min = Math.min.apply(null, l.map(r => r.balance)); if (min < 100000) a.opening += (100000 - min); });
  }
};
