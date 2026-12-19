import React, { useMemo, useState } from 'react';
import { Field } from './ui.jsx';
import { addPurchase, updatePurchase } from './api.js';
import { COMMISSION_PERCENT, calcPurchase, errMsg, formatINR, formatInt, formatNumber, todayISO, validatePurchase } from './utils.js';

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function ResultRow({ label, value, strong }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-2 ${strong ? 'border-t-2 border-green-700 pt-3 text-lg font-bold text-green-900' : 'border-b border-green-100 text-sm'}`}>
      <span>{label}</span>
      <span className={strong ? '' : 'font-semibold'}>{value}</span>
    </div>
  );
}

// Used for a NEW purchase (no `purchase` prop) or to EDIT an existing pending purchase.
export default function PurchaseForm({ farmer, purchase, onSaved, onCancel, notify }) {
  const editing = Boolean(purchase);
  const blank = { purchase_date: todayISO(), total_bags: '', total_weight: '', deduction_weight: '', paddy_rate: '' };
  const [form, setForm] = useState(
    editing
      ? {
          purchase_date: purchase.purchase_date,
          total_bags: String(purchase.total_bags),
          total_weight: String(purchase.total_weight),
          deduction_weight: String(purchase.deduction_weight),
          paddy_rate: String(purchase.paddy_rate),
        }
      : blank
  );
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const calc = useMemo(
    () =>
      calcPurchase({
        totalWeight: num(form.total_weight),
        deduction: num(form.deduction_weight),
        rate: num(form.paddy_rate),
        commissionPercent: editing ? purchase.commission_percent : COMMISSION_PERCENT,
      }),
    [form, editing, purchase]
  );
  const pct = editing ? Number(purchase.commission_percent) : COMMISSION_PERCENT;

  const clear = () => {
    setForm({ ...blank, purchase_date: form.purchase_date });
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validatePurchase(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      notify('error', 'Please correct the highlighted fields.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        purchase_date: form.purchase_date,
        total_bags: Number(form.total_bags),
        total_weight: Number(form.total_weight),
        deduction_weight: String(form.deduction_weight).trim() === '' ? 0 : Number(form.deduction_weight),
        paddy_rate: Number(form.paddy_rate),
      };
      let row;
      if (editing) {
        row = await updatePurchase(purchase.id, payload);
      } else {
        row = await addPurchase({ ...payload, farmer_id: farmer.id, commission_percent: COMMISSION_PERCENT });
        setForm({ ...blank, purchase_date: form.purchase_date });
      }
      setErrors({});
      await onSaved(row);
    } catch (err) {
      notify('error', errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const cls = (k) => `input ${errors[k] ? 'input-error' : ''}`;

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <Field label="Purchase Date" error={errors.purchase_date}>
          <input type="date" className={cls('purchase_date')} value={form.purchase_date} onChange={set('purchase_date')} />
        </Field>
        <Field label="Farmer Name">
          <input className="input" value={`${farmer.name} (${farmer.farmer_code})`} readOnly disabled />
        </Field>
        <Field label="Total Paddy Bags" error={errors.total_bags}>
          <input type="number" inputMode="numeric" min="0" step="1" className={cls('total_bags')} value={form.total_bags} onChange={set('total_bags')} placeholder="e.g. 120" />
        </Field>
        <Field label="Total Paddy Weight (KG)" error={errors.total_weight}>
          <input type="number" inputMode="decimal" min="0" step="0.01" className={cls('total_weight')} value={form.total_weight} onChange={set('total_weight')} placeholder="e.g. 7500" />
        </Field>
        <Field label="Weight Deduction (KG)" error={errors.deduction_weight} hint="Enter 0 if there is no deduction.">
          <input type="number" inputMode="decimal" min="0" step="0.01" className={cls('deduction_weight')} value={form.deduction_weight} onChange={set('deduction_weight')} placeholder="e.g. 50" />
        </Field>
        <Field label="Paddy Rate (₹ per KG)" error={errors.paddy_rate}>
          <input type="number" inputMode="decimal" min="0" step="0.01" className={cls('paddy_rate')} value={form.paddy_rate} onChange={set('paddy_rate')} placeholder="e.g. 22.50" />
        </Field>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border-2 border-green-200 bg-green-50 p-4">
          <h3 className="mb-2 font-bold text-green-900">Automatic calculation</h3>
          <ResultRow label="Total Bags" value={formatInt(num(form.total_bags))} />
          <ResultRow label="Total Weight" value={`${formatNumber(num(form.total_weight))} kg`} />
          <ResultRow label="Deduction Weight" value={`${formatNumber(num(form.deduction_weight))} kg`} />
          <ResultRow label="Net Weight" value={`${formatNumber(calc.netWeight)} kg`} />
          <ResultRow label="Paddy Rate" value={`${formatINR(num(form.paddy_rate))} / kg`} />
          <ResultRow label="Gross Paddy Amount" value={formatINR(calc.grossAmount)} />
          <ResultRow label={`${pct}% Commission`} value={`- ${formatINR(calc.commissionAmount)}`} />
          <ResultRow label="Final Payable Amount" value={formatINR(calc.finalAmount)} strong />
          {calc.negativeNet && (
            <p className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-700">
              Net weight is negative. The deduction cannot be more than the total weight.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn btn-primary btn-lg flex-1" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Save Purchase'}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={clear} disabled={busy}>Clear</button>
          {onCancel && (
            <button type="button" className="btn btn-secondary btn-lg" onClick={onCancel} disabled={busy}>Cancel</button>
          )}
        </div>
        {!editing && <p className="text-xs text-gray-500">After saving, the bill is created automatically and the payment is marked PENDING.</p>}
      </div>
    </form>
  );
}
