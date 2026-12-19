import React, { useState } from 'react';
import { StatCard, PageTitle, StatusBadge } from './ui.jsx';
import { exportPurchasesToExcel, formatDate, formatINR, formatInt, formatNumber, errMsg } from './utils.js';

export function SummaryCards({ totals }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <StatCard label="Total Farmers" value={formatInt(totals.farmers)} tone="gray" />
      <StatCard label="Total Paddy Bags" value={formatInt(totals.bags)} tone="green" />
      <StatCard label="Total Paddy Weight" value={`${formatNumber(totals.totalWeight)} kg`} sub={`Net: ${formatNumber(totals.netWeight)} kg`} tone="green" />
      <StatCard label="Total Purchase Amount" value={formatINR(totals.totalAmount)} sub={`${formatInt(totals.count)} bills`} tone="blue" />
      <StatCard label="Total Amount Paid" value={formatINR(totals.paidAmount)} sub={`${formatInt(totals.paidCount)} bills paid`} tone="green" />
      <StatCard label="Total Pending Amount" value={formatINR(totals.pendingAmount)} sub={`${formatInt(totals.pendingCount)} bills pending`} tone="orange" />
    </div>
  );
}

export default function Dashboard({ totals, purchases, onNavigate, notify }) {
  const [busy, setBusy] = useState(false);
  const recent = purchases.slice(0, 8);

  const exportAll = async () => {
    if (purchases.length === 0) {
      notify('error', 'There are no purchases to export yet.');
      return;
    }
    setBusy(true);
    try {
      await exportPurchasesToExcel(purchases, 'all-purchases');
    } catch (e) {
      notify('error', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Dashboard" subtitle="Live summary of all purchases and payments">
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('purchase')}>
          + New Purchase
        </button>
        <button type="button" className="btn btn-secondary" onClick={exportAll} disabled={busy}>
          {busy ? 'Exporting…' : 'Export all to Excel'}
        </button>
      </PageTitle>

      <SummaryCards totals={totals} />

      {totals.pendingCount > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-orange-900">
          <p className="font-semibold">
            ⏳ {formatInt(totals.pendingCount)} payment{totals.pendingCount === 1 ? '' : 's'} pending — {formatINR(totals.pendingAmount)} to pay farmers.
          </p>
          <button type="button" className="btn btn-warn" onClick={() => onNavigate('pending')}>
            View pending payments
          </button>
        </div>
      )}

      <h2 className="mb-3 text-lg font-bold text-green-900">Latest purchases</h2>
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-green-50 text-green-900">
            <tr>
              {['Bill No', 'Date', 'Farmer', 'Bags', 'Net Weight', 'Final Amount', 'Status'].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-3 text-left font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {recent.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-gray-500">
                  No purchases yet. Open “Paddy Purchase Entry” to record the first one.
                </td>
              </tr>
            ) : (
              recent.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-3 py-3 font-semibold">{p.bill_no}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatDate(p.purchase_date)}</td>
                  <td className="px-3 py-3">{p.farmer_name}</td>
                  <td className="px-3 py-3">{formatInt(p.total_bags)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatNumber(p.net_weight)} kg</td>
                  <td className="whitespace-nowrap px-3 py-3 font-semibold">{formatINR(p.final_amount)}</td>
                  <td className="px-3 py-3"><StatusBadge status={p.payment_status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
