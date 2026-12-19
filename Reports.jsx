import React, { useMemo, useState } from 'react';
import { DataTable, FilterBar, PageTitle, StatCard, StatusBadge } from './ui.jsx';
import PurchaseBill from './PurchaseBill.jsx';
import { errMsg, exportPurchasesToExcel, filterPurchases, formatDate, formatINR, formatInt, formatNumber, sumPurchases } from './utils.js';

function FarmerPicker({ farmers, value, onChange }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const selected = farmers.find((f) => f.id === value);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const arr = s ? farmers.filter((f) => f.name.toLowerCase().includes(s) || f.farmer_code.toLowerCase().includes(s) || (f.village || '').toLowerCase().includes(s)) : farmers;
    return [...arr].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 50);
  }, [q, farmers]);

  const pick = (id) => {
    onChange(id);
    setOpen(false);
    setQ('');
  };

  return (
    <div className="relative">
      <label className="label">Farmer</label>
      <input
        className="input"
        placeholder="All farmers — type a name or ID to choose one"
        value={open ? q : selected ? `${selected.name} (${selected.farmer_code})` : ''}
        onFocus={() => {
          setOpen(true);
          setQ('');
        }}
        onChange={(e) => setQ(e.target.value)}
        onBlur={() => setOpen(false)}
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          <li
            className="cursor-pointer border-b border-gray-100 px-3 py-2 font-semibold text-green-800 hover:bg-green-50"
            onMouseDown={(e) => {
              e.preventDefault();
              pick('');
            }}
          >
            All farmers
          </li>
          {list.map((f) => (
            <li
              key={f.id}
              className="cursor-pointer px-3 py-2 hover:bg-green-50"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(f.id);
              }}
            >
              <span className="font-medium">{f.name}</span>{' '}
              <span className="text-xs text-gray-500">{f.farmer_code}{f.village ? ` • ${f.village}` : ''}</span>
            </li>
          ))}
          {list.length === 0 && <li className="px-3 py-3 text-sm text-gray-500">No farmer found.</li>}
        </ul>
      )}
    </div>
  );
}

export default function Reports({ farmers, purchases, settings, farmerId, onFarmerChange, notify }) {
  const [filters, setFilters] = useState({ q: '', from: '', to: '', status: 'ALL' });
  const [bill, setBill] = useState(null);

  const farmer = farmers.find((f) => f.id === farmerId) || null;

  const rows = useMemo(
    () => filterPurchases(farmer ? purchases.filter((p) => p.farmer_id === farmer.id) : purchases, filters),
    [purchases, farmer, filters]
  );
  const all = useMemo(() => sumPurchases(rows), [rows]);
  const paid = useMemo(() => sumPurchases(rows.filter((p) => p.payment_status === 'PAID')), [rows]);
  const pending = useMemo(() => sumPurchases(rows.filter((p) => p.payment_status === 'PENDING')), [rows]);

  const exportRows = async () => {
    if (rows.length === 0) {
      notify('error', 'There are no records to export.');
      return;
    }
    try {
      await exportPurchasesToExcel(rows, farmer ? `report-${farmer.farmer_code}` : 'purchase-report');
    } catch (e) {
      notify('error', errMsg(e));
    }
  };

  const columns = [
    { key: 'bill', label: 'Bill Number', render: (p) => <span className="font-semibold">{p.bill_no}</span> },
    { key: 'date', label: 'Purchase Date', render: (p) => formatDate(p.purchase_date) },
    ...(farmer ? [] : [{ key: 'farmer', label: 'Farmer', render: (p) => p.farmer_name }]),
    { key: 'bags', label: 'Bags', align: 'right', render: (p) => formatInt(p.total_bags) },
    { key: 'tw', label: 'Total Weight', align: 'right', render: (p) => `${formatNumber(p.total_weight)} kg` },
    { key: 'nw', label: 'Net Weight', align: 'right', render: (p) => `${formatNumber(p.net_weight)} kg` },
    { key: 'rate', label: 'Rate', align: 'right', render: (p) => formatINR(p.paddy_rate) },
    { key: 'final', label: 'Final Amount', align: 'right', render: (p) => <span className="font-semibold">{formatINR(p.final_amount)}</span> },
    { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.payment_status} /> },
    { key: 'pdate', label: 'Paid On', render: (p) => formatDate(p.payment_date) },
    { key: 'bill2', label: 'Bill', render: (p) => <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBill(p)}>View</button> },
  ];

  return (
    <div>
      <PageTitle title="Farmer-wise Reports" subtitle="Purchase history, payments and pending amounts for each farmer">
        <button type="button" className="btn btn-secondary" onClick={exportRows}>Export to Excel</button>
      </PageTitle>

      <div className="card mb-4 p-4">
        <FarmerPicker farmers={farmers} value={farmerId} onChange={onFarmerChange} />
        {farmer && (
          <div className="mt-4 rounded-lg bg-green-50 p-4">
            <p className="text-lg font-bold text-green-900">{farmer.name}</p>
            <p className="text-sm text-gray-700">
              ID: {farmer.farmer_code}
              {farmer.village ? ` • Village: ${farmer.village}` : ''}
              {farmer.mobile ? ` • Mobile: ${farmer.mobile}` : ''}
            </p>
          </div>
        )}
      </div>

      <FilterBar filters={filters} setFilters={setFilters} placeholder="Search bill number…">
        <div className="sm:col-span-2 lg:col-span-5">
          <label className="label">Payment status</label>
          <select className="input sm:max-w-xs" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="ALL">All (paid + pending)</option>
            <option value="PAID">Paid only</option>
            <option value="PENDING">Pending only</option>
          </select>
        </div>
      </FilterBar>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Purchase bills" value={formatInt(all.count)} tone="gray" />
        <StatCard label="Total bags purchased" value={formatInt(all.bags)} tone="green" />
        <StatCard label="Total net KG" value={`${formatNumber(all.netWeight)} kg`} tone="green" />
        <StatCard label="Total purchase amount" value={formatINR(all.final)} tone="blue" />
        <StatCard label="Total amount paid" value={formatINR(paid.final)} tone="green" />
        <StatCard label="Total pending amount" value={formatINR(pending.final)} tone="orange" />
      </div>

      <DataTable columns={columns} rows={rows} emptyText="No purchase records found for these filters." />
      {bill && <PurchaseBill purchase={bill} settings={settings} onClose={() => setBill(null)} notify={notify} />}
    </div>
  );
}
