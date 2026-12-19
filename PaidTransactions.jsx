import React, { useMemo, useState } from 'react';
import { DataTable, FilterBar, PageTitle, StatusBadge, TotalsBar } from './ui.jsx';
import PurchaseBill from './PurchaseBill.jsx';
import { errMsg, exportPurchasesToExcel, filterPurchases, formatDate, formatINR, formatInt, formatNumber, sumPurchases } from './utils.js';

export default function PaidTransactions({ purchases, settings, notify }) {
  const [filters, setFilters] = useState({ q: '', from: '', to: '' });
  const [dateField, setDateField] = useState('purchase_date');
  const [bill, setBill] = useState(null);

  const rows = useMemo(
    () =>
      filterPurchases(purchases.filter((p) => p.payment_status === 'PAID'), { ...filters, dateField }).sort(
        (a, b) => String(b.payment_date || '').localeCompare(String(a.payment_date || ''))
      ),
    [purchases, filters, dateField]
  );
  const totals = useMemo(() => sumPurchases(rows), [rows]);

  const exportRows = async () => {
    if (rows.length === 0) {
      notify('error', 'There are no records to export.');
      return;
    }
    try {
      await exportPurchasesToExcel(rows, 'payment-completed');
    } catch (e) {
      notify('error', errMsg(e));
    }
  };

  const columns = [
    { key: 'bill', label: 'Bill Number', render: (p) => <span className="font-semibold">{p.bill_no}</span> },
    { key: 'date', label: 'Purchase Date', render: (p) => formatDate(p.purchase_date) },
    { key: 'farmer', label: 'Farmer Name', render: (p) => p.farmer_name },
    { key: 'bags', label: 'Total Bags', align: 'right', render: (p) => formatInt(p.total_bags) },
    { key: 'nw', label: 'Net Weight', align: 'right', render: (p) => `${formatNumber(p.net_weight)} kg` },
    { key: 'rate', label: 'Paddy Rate', align: 'right', render: (p) => formatINR(p.paddy_rate) },
    { key: 'final', label: 'Final Payable Amount', align: 'right', render: (p) => <span className="font-bold text-green-800">{formatINR(p.final_amount)}</span> },
    { key: 'pdate', label: 'Payment Date', render: (p) => formatDate(p.payment_date) },
    { key: 'status', label: 'Payment Status', render: (p) => <StatusBadge status={p.payment_status} /> },
    { key: 'action', label: 'Bill', render: (p) => <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBill(p)}>View</button> },
  ];

  return (
    <div>
      <PageTitle title="Payment Completed" subtitle="Bills already paid to farmers (permanent records)">
        <button type="button" className="btn btn-secondary" onClick={exportRows}>Export to Excel</button>
      </PageTitle>
      <FilterBar filters={filters} setFilters={setFilters}>
        <div className="sm:col-span-2 lg:col-span-5">
          <label className="label">Date filter applies to</label>
          <select className="input sm:max-w-xs" value={dateField} onChange={(e) => setDateField(e.target.value)}>
            <option value="purchase_date">Purchase date</option>
            <option value="payment_date">Payment date</option>
          </select>
        </div>
      </FilterBar>
      <DataTable columns={columns} rows={rows} emptyText="No completed payments found." />
      <TotalsBar
        tone="green"
        title="Paid totals (for the records shown above)"
        items={[
          { label: 'Total paid transactions', value: formatInt(totals.count) },
          { label: 'Total paid paddy bags', value: formatInt(totals.bags) },
          { label: 'Total paid net KG', value: `${formatNumber(totals.netWeight)} kg` },
          { label: 'Total amount paid', value: formatINR(totals.final) },
        ]}
      />
      {bill && <PurchaseBill purchase={bill} settings={settings} onClose={() => setBill(null)} notify={notify} />}
    </div>
  );
}
