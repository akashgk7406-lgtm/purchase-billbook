// Pure helper functions: money formatting, calculations, validation, exports.
// IMPORTANT: this file has no static imports so the calculations can be unit-tested
// with plain Node (npm test). Heavy libraries are loaded only when needed.

export const COMMISSION_PERCENT = 2;
export const MAX_ROWS = 500; // tables draw at most this many rows (totals always use all rows)

/* ------------------------------ formatting ------------------------------ */
const moneyFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('en-IN');

export const formatNumber = (v) => moneyFmt.format(Number(v) || 0);
export const formatINR = (v) => '\u20B9' + moneyFmt.format(Number(v) || 0);
export const formatKg = (v) => moneyFmt.format(Number(v) || 0) + ' kg';
export const formatInt = (v) => intFmt.format(Number(v) || 0);

export function formatDate(iso) {
  if (!iso) return '-';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  if (!y || !m || !d) return String(iso);
  return `${d}/${m}/${y}`;
}

export function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function errMsg(e) {
  if (!e) return 'Something went wrong. Please try again.';
  if (e.code === '23505') return 'This record already exists (duplicate).';
  if (e.code === '23503') return 'This record is linked to other records and cannot be deleted.';
  if (e.code === '42501') return 'You do not have permission. Please log in again.';
  if (typeof e.message === 'string' && e.message.toLowerCase().includes('failed to fetch')) {
    return 'Cannot reach the server. Please check your internet connection.';
  }
  return e.message || String(e);
}

export const escapeHtml = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------ calculations ------------------------------ */
// All maths is done on whole numbers (weights/amounts x 100) so there are no
// floating point errors. Rounding is "half up" to 2 decimals, identical to the
// database (PostgreSQL round()).
const toUnits = (v) => Math.round((Number(v) || 0) * 100);

export function calcPurchase({ totalWeight, deduction, rate, commissionPercent = COMMISSION_PERCENT }) {
  const tw = toUnits(totalWeight); // hundredths of kg
  const dw = toUnits(deduction);
  const r = toUnits(rate); // paise per kg
  const net = tw - dw;
  const gross = Math.round((net * r) / 100); // paise
  const commission = Math.round((gross * Math.round(Number(commissionPercent) * 100)) / 10000);
  const finalAmt = gross - commission;
  return {
    netWeight: net / 100,
    grossAmount: gross / 100,
    commissionAmount: commission / 100,
    finalAmount: finalAmt / 100,
    negativeNet: net < 0,
  };
}

const DEC2 = /^\d+(\.\d{1,2})?$/;
const INTEGER = /^\d+$/;

// form values are strings. Returns an object of error messages (empty = valid).
export function validatePurchase(f) {
  const e = {};
  if (!f.purchase_date) e.purchase_date = 'Select the purchase date.';

  const bags = String(f.total_bags ?? '').trim();
  if (!INTEGER.test(bags) || Number(bags) <= 0 || Number(bags) > 2000000000) {
    e.total_bags = 'Enter a whole number of bags (1 or more).';
  }

  const tw = String(f.total_weight ?? '').trim();
  if (!DEC2.test(tw) || Number(tw) <= 0) e.total_weight = 'Enter total weight in KG (more than 0, up to 2 decimals).';

  let dd = String(f.deduction_weight ?? '').trim();
  if (dd === '') dd = '0';
  if (!DEC2.test(dd)) e.deduction_weight = 'Enter deduction in KG (0 or more, up to 2 decimals).';

  const rate = String(f.paddy_rate ?? '').trim();
  if (!DEC2.test(rate) || Number(rate) <= 0) e.paddy_rate = 'Enter the rate per KG (more than 0, up to 2 decimals).';

  if (!e.total_weight && !e.deduction_weight && Number(dd) > Number(tw)) {
    e.deduction_weight = 'Net weight cannot be negative: deduction is more than total weight.';
  }
  return e;
}

/* ------------------------------ data helpers ------------------------------ */
export function enrichPurchases(purchases, farmers) {
  const map = new Map(farmers.map((f) => [f.id, f]));
  return purchases
    .map((p) => {
      const f = map.get(p.farmer_id);
      return { ...p, farmer_name: f ? f.name : '(deleted farmer)', farmer_code: f ? f.farmer_code : '-' };
    })
    .sort(
      (a, b) =>
        String(b.purchase_date || '').localeCompare(String(a.purchase_date || '')) ||
        String(b.created_at || '').localeCompare(String(a.created_at || ''))
    );
}

export function sumPurchases(rows) {
  let bags = 0, w = 0, d = 0, n = 0, g = 0, c = 0, fin = 0;
  for (const p of rows) {
    bags += Number(p.total_bags) || 0;
    w += toUnits(p.total_weight);
    d += toUnits(p.deduction_weight);
    n += toUnits(p.net_weight);
    g += toUnits(p.gross_amount);
    c += toUnits(p.commission_amount);
    fin += toUnits(p.final_amount);
  }
  return {
    count: rows.length,
    bags,
    totalWeight: w / 100,
    deduction: d / 100,
    netWeight: n / 100,
    gross: g / 100,
    commission: c / 100,
    final: fin / 100,
  };
}

export function computeTotals(purchases, farmerCount) {
  const all = sumPurchases(purchases);
  const paid = sumPurchases(purchases.filter((p) => p.payment_status === 'PAID'));
  const pending = sumPurchases(purchases.filter((p) => p.payment_status === 'PENDING'));
  return {
    farmers: farmerCount,
    count: all.count,
    bags: all.bags,
    totalWeight: all.totalWeight,
    netWeight: all.netWeight,
    totalAmount: all.final,
    paidAmount: paid.final,
    pendingAmount: pending.final,
    paidCount: paid.count,
    pendingCount: pending.count,
  };
}

// Adds a `stats` object to every farmer (transactions, bags, weight, payable, status).
export function buildFarmerStats(farmers, purchases) {
  const acc = new Map();
  for (const p of purchases) {
    let s = acc.get(p.farmer_id);
    if (!s) {
      s = { count: 0, bags: 0, w: 0, n: 0, pay: 0, paid: 0, pend: 0 };
      acc.set(p.farmer_id, s);
    }
    const fin = toUnits(p.final_amount);
    s.count += 1;
    s.bags += Number(p.total_bags) || 0;
    s.w += toUnits(p.total_weight);
    s.n += toUnits(p.net_weight);
    s.pay += fin;
    if (p.payment_status === 'PAID') s.paid += fin;
    else s.pend += fin;
  }
  return farmers.map((f) => {
    const s = acc.get(f.id) || { count: 0, bags: 0, w: 0, n: 0, pay: 0, paid: 0, pend: 0 };
    return {
      ...f,
      stats: {
        count: s.count,
        bags: s.bags,
        totalWeight: s.w / 100,
        netWeight: s.n / 100,
        payable: s.pay / 100,
        paid: s.paid / 100,
        pending: s.pend / 100,
        status: s.count === 0 ? 'NONE' : s.pend > 0 ? 'PENDING' : 'PAID',
      },
    };
  });
}

// filters: { q, from, to, status, dateField }
export function filterPurchases(rows, { q = '', from = '', to = '', status = 'ALL', dateField = 'purchase_date' } = {}) {
  const s = q.trim().toLowerCase();
  return rows.filter((p) => {
    if (status !== 'ALL' && p.payment_status !== status) return false;
    if (s) {
      const hay = `${p.bill_no} ${p.farmer_name} ${p.farmer_code}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    const d = p[dateField];
    if (from && (!d || d < from)) return false;
    if (to && (!d || d > to)) return false;
    return true;
  });
}

/* ------------------------------ Excel export ------------------------------ */
export async function exportPurchasesToExcel(rows, fileName = 'paddy-purchases') {
  const mod = await import('xlsx');
  const XLSX = mod.default && mod.default.utils ? mod.default : mod;
  const data = rows.map((p) => ({
    'Bill No': p.bill_no,
    'Purchase Date': formatDate(p.purchase_date),
    'Farmer ID': p.farmer_code,
    'Farmer Name': p.farmer_name,
    'Total Bags': Number(p.total_bags),
    'Total Weight (KG)': Number(p.total_weight),
    'Deduction (KG)': Number(p.deduction_weight),
    'Net Weight (KG)': Number(p.net_weight),
    'Rate per KG (Rs)': Number(p.paddy_rate),
    'Gross Amount (Rs)': Number(p.gross_amount),
    'Commission (Rs)': Number(p.commission_amount),
    'Final Payable (Rs)': Number(p.final_amount),
    'Payment Status': p.payment_status,
    'Payment Date': p.payment_date ? formatDate(p.payment_date) : '',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = Object.keys(data[0] || { a: 1 }).map(() => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Purchases');
  XLSX.writeFile(wb, `${fileName}-${todayISO()}.xlsx`);
}

/* ------------------------------ Bill (screen, print, PDF) ------------------------------ */
export function buildBillHtml(p, settings) {
  const s = settings || {};
  const row = (label, value, cls) =>
    `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="bill-r">${value}</td></tr>`;
  const status =
    p.payment_status === 'PAID'
      ? `PAID on ${escapeHtml(formatDate(p.payment_date))}`
      : 'PAYMENT PENDING';
  return `<style>
.bill{font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#111827;max-width:560px;margin:0 auto;padding:24px;border:2px solid #166534;border-radius:6px;background:#fff;box-sizing:border-box}
.bill h1{margin:0;font-size:24px;color:#166534;text-align:center}
.bill .bill-sub{margin:4px 0 0;text-align:center;color:#4b5563;font-size:13px}
.bill h2{margin:14px 0 10px;text-align:center;font-size:15px;letter-spacing:1px;color:#166534;border-top:1px solid #d1d5db;border-bottom:1px solid #d1d5db;padding:6px 0}
.bill .bill-meta{display:flex;justify-content:space-between;gap:12px;font-size:14px;margin-bottom:6px}
.bill .bill-farmer{font-size:14px;margin:6px 0 12px}
.bill table{width:100%;border-collapse:collapse;font-size:14px}
.bill td{padding:8px 6px;border-bottom:1px solid #e5e7eb}
.bill .bill-r{text-align:right;font-weight:600}
.bill .bill-total td{background:#f0fdf4;color:#14532d;font-size:16px;font-weight:700;border-top:2px solid #166534;border-bottom:2px solid #166534}
.bill .bill-status{margin-top:14px;text-align:center;font-weight:700;font-size:14px;color:${p.payment_status === 'PAID' ? '#166534' : '#c2410c'}}
.bill .bill-foot{margin-top:16px;text-align:center;color:#6b7280;font-size:12px}
@page{margin:12mm}
</style>
<div class="bill">
  <h1>${escapeHtml(s.business_name || 'Paddy Purchase')}</h1>
  ${s.address ? `<p class="bill-sub">${escapeHtml(s.address)}</p>` : ''}
  ${s.phone ? `<p class="bill-sub">Phone: ${escapeHtml(s.phone)}</p>` : ''}
  <h2>PADDY PURCHASE BILL</h2>
  <div class="bill-meta"><div>Bill No: <b>${escapeHtml(p.bill_no)}</b></div><div>Date: <b>${escapeHtml(formatDate(p.purchase_date))}</b></div></div>
  <div class="bill-farmer">Farmer: <b>${escapeHtml(p.farmer_name)}</b> (ID: ${escapeHtml(p.farmer_code)})</div>
  <table>
    ${row('Total Bags', escapeHtml(formatInt(p.total_bags)))}
    ${row('Total Weight', escapeHtml(formatNumber(p.total_weight)) + ' kg')}
    ${row('Deduction Weight', escapeHtml(formatNumber(p.deduction_weight)) + ' kg')}
    ${row('Net Weight', escapeHtml(formatNumber(p.net_weight)) + ' kg')}
    ${row('Paddy Rate (per kg)', escapeHtml(formatINR(p.paddy_rate)))}
    ${row('Gross Paddy Amount', escapeHtml(formatINR(p.gross_amount)))}
    ${row(`Commission (${escapeHtml(Number(p.commission_percent))}%)`, '- ' + escapeHtml(formatINR(p.commission_amount)))}
    ${row('Final Payable Amount', escapeHtml(formatINR(p.final_amount)), 'bill-total')}
  </table>
  <div class="bill-status">${status}</div>
  <div class="bill-foot">Thank you for your business.</div>
</div>`;
}

export function printBill(p, settings) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(p.bill_no)}</title></head><body style="margin:0;padding:12px">${buildBillHtml(p, settings)}</body></html>`;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const w = iframe.contentWindow;
  w.document.open();
  w.document.write(html);
  w.document.close();
  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };
  w.onafterprint = cleanup;
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (err) {
      cleanup();
    }
  }, 350);
  setTimeout(cleanup, 120000);
}

export async function downloadBillPdf(p, settings) {
  const [jspdfMod, h2cMod] = await Promise.all([import('jspdf'), import('html2canvas')]);
  const jsPDF = jspdfMod.jsPDF || (jspdfMod.default && jspdfMod.default.jsPDF) || jspdfMod.default;
  const html2canvas = h2cMod.default || h2cMod;
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;width:600px;background:#fff;padding:8px;box-sizing:border-box;';
  holder.innerHTML = buildBillHtml(p, settings);
  document.body.appendChild(holder);
  try {
    const canvas = await html2canvas(holder, { scale: 2, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 });
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 12;
    let w = pageW - margin * 2;
    let h = (canvas.height * w) / canvas.width;
    const maxH = pageH - margin * 2;
    if (h > maxH) {
      h = maxH;
      w = (canvas.width * h) / canvas.height;
    }
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, margin, w, h);
    pdf.save(`${p.bill_no}.pdf`);
  } finally {
    if (holder.parentNode) holder.parentNode.removeChild(holder);
  }
}
