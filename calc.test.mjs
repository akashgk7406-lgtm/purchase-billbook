// Run with:  npm test
// Verifies every calculation, validation rule and the paid/pending separation logic.
import assert from 'node:assert/strict';
import {
  calcPurchase, validatePurchase, sumPurchases, computeTotals, buildFarmerStats,
  enrichPurchases, filterPurchases, formatINR, formatDate, buildBillHtml,
} from './utils.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ok  -', name); };

test('formulas: 1000 kg, 20 kg deduction, Rs 22.50', () => {
  const r = calcPurchase({ totalWeight: 1000, deduction: 20, rate: 22.5 });
  assert.deepEqual([r.netWeight, r.grossAmount, r.commissionAmount, r.finalAmount], [980, 22050, 441, 21609]);
});
test('formulas: rounding half-up (1234.56 / 12.34 / 21.75)', () => {
  const r = calcPurchase({ totalWeight: 1234.56, deduction: 12.34, rate: 21.75 });
  assert.deepEqual([r.netWeight, r.grossAmount, r.commissionAmount, r.finalAmount], [1222.22, 26583.29, 531.67, 26051.62]);
});
test('formulas: zero deduction and decimal rate', () => {
  const r = calcPurchase({ totalWeight: 7500, deduction: 0, rate: 21.8 });
  assert.deepEqual([r.netWeight, r.grossAmount, r.commissionAmount, r.finalAmount], [7500, 163500, 3270, 160230]);
});
test('formulas: no floating point drift (0.1 + 0.2 style inputs)', () => {
  const r = calcPurchase({ totalWeight: 0.3, deduction: 0.1, rate: 0.1 });
  assert.equal(r.netWeight, 0.2);
  assert.equal(r.grossAmount, 0.02);
});
test('negative net weight is flagged', () => {
  assert.equal(calcPurchase({ totalWeight: 10, deduction: 20, rate: 5 }).negativeNet, true);
});
test('formatINR uses Indian grouping and 2 decimals', () => {
  assert.equal(formatINR(123456), '\u20B91,23,456.00');
  assert.equal(formatINR(21609), '\u20B921,609.00');
  assert.equal(formatDate('2026-12-19'), '19/12/2026');
});

const good = { purchase_date: '2026-12-19', total_bags: '100', total_weight: '5000', deduction_weight: '25', paddy_rate: '22' };
test('validation accepts good input', () => assert.deepEqual(validatePurchase(good), {}));
test('validation accepts empty deduction as 0', () => assert.deepEqual(validatePurchase({ ...good, deduction_weight: '' }), {}));
test('validation rejects negatives, text, zero, 3 decimals, 1e3', () => {
  for (const [k, v] of [['total_bags', '-5'], ['total_bags', '2.5'], ['total_bags', '0'], ['total_weight', '-1'], ['total_weight', 'abc'],
    ['total_weight', '0'], ['paddy_rate', '0'], ['paddy_rate', '22.555'], ['deduction_weight', '-3'], ['total_weight', '1e3'], ['purchase_date', '']]) {
    assert.ok(validatePurchase({ ...good, [k]: v })[k], `${k}=${v} should be rejected`);
  }
});
test('validation rejects deduction greater than total weight', () => {
  assert.ok(validatePurchase({ ...good, total_weight: '100', deduction_weight: '100.01' }).deduction_weight);
  assert.deepEqual(validatePurchase({ ...good, total_weight: '100', deduction_weight: '100' }), {});
});

// ---- paid / pending separation ----
const farmers = [
  { id: 'f1', farmer_code: 'F-00001', name: 'Ravi', village: 'A' },
  { id: 'f2', farmer_code: 'F-00002', name: 'Suma', village: 'B' },
  { id: 'f3', farmer_code: 'F-00003', name: 'Nobody', village: 'C' },
];
const mk = (id, farmer_id, tw, dw, rate, bags, status, pdate, date) => {
  const c = calcPurchase({ totalWeight: tw, deduction: dw, rate });
  return { id, bill_no: 'PB-' + id, farmer_id, purchase_date: date, created_at: date, total_bags: bags, total_weight: tw, deduction_weight: dw,
    net_weight: c.netWeight, paddy_rate: rate, commission_percent: 2, gross_amount: c.grossAmount, commission_amount: c.commissionAmount,
    final_amount: c.finalAmount, payment_status: status, payment_date: pdate };
};
const purchases = [
  mk('1', 'f1', 1000, 20, 22.5, 10, 'PAID', '2026-12-10', '2026-12-01'),
  mk('2', 'f1', 1234.56, 12.34, 21.75, 12, 'PENDING', null, '2026-12-05'),
  mk('3', 'f2', 500, 0, 20, 5, 'PENDING', null, '2026-12-07'),
];
const rows = enrichPurchases(purchases, farmers);

test('totals split correctly between paid and pending', () => {
  const t = computeTotals(rows, farmers.length);
  assert.equal(t.farmers, 3);
  assert.equal(t.bags, 27);
  assert.equal(t.paidAmount, 21609);
  assert.equal(t.pendingAmount, 35851.62);
  assert.equal(t.totalAmount, 57460.62);
  assert.equal(t.paidCount, 1);
  assert.equal(t.pendingCount, 2);
});
test('no transaction is in both lists', () => {
  const paid = rows.filter((r) => r.payment_status === 'PAID').map((r) => r.id);
  const pend = rows.filter((r) => r.payment_status === 'PENDING').map((r) => r.id);
  assert.equal(paid.filter((i) => pend.includes(i)).length, 0);
  assert.equal(paid.length + pend.length, rows.length);
});
test('pending footer totals', () => {
  const s = sumPurchases(rows.filter((r) => r.payment_status === 'PENDING'));
  assert.deepEqual([s.count, s.bags, s.netWeight, s.final], [2, 17, 1722.22, 35851.62]);
});
test('farmer stats and payment status', () => {
  const st = Object.fromEntries(buildFarmerStats(farmers, rows).map((f) => [f.id, f.stats]));
  assert.deepEqual([st.f1.count, st.f1.bags, st.f1.paid, st.f1.pending, st.f1.status], [2, 22, 21609, 26051.62, 'PENDING']);
  assert.equal(st.f2.status, 'PENDING');
  assert.equal(st.f3.status, 'NONE');
});
test('filters: search, dates, status', () => {
  assert.equal(filterPurchases(rows, { q: 'suma' }).length, 1);
  assert.equal(filterPurchases(rows, { q: 'PB-2' }).length, 1);
  assert.equal(filterPurchases(rows, { from: '2026-12-05', to: '2026-12-07' }).length, 2);
  assert.equal(filterPurchases(rows, { status: 'PAID' }).length, 1);
  assert.equal(filterPurchases(rows, { dateField: 'payment_date', from: '2026-12-10' }).length, 1);
});
test('bill html contains every required field and escapes names', () => {
  const html = buildBillHtml({ ...rows[0], farmer_name: '<b>X</b>' }, { business_name: 'Sri Traders' });
  for (const t of ['Sri Traders', 'Total Bags', 'Total Weight', 'Deduction Weight', 'Net Weight', 'Paddy Rate', 'Gross Paddy Amount', 'Commission', 'Final Payable Amount']) {
    assert.ok(html.includes(t), t);
  }
  assert.ok(!html.includes('<b>X</b>') && html.includes('&lt;b&gt;X&lt;/b&gt;'));
});

console.log(`\nAll ${passed} tests passed.`);
