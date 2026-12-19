import React, { useMemo, useState } from 'react';
import { ConfirmDialog, DataTable, FilterBar, Modal, PageTitle, StatusBadge, TotalsBar } from './ui.jsx';
import PurchaseBill from './PurchaseBill.jsx';
import PurchaseForm from './PurchaseForm.jsx';
import { deletePurchase, markPaid } from './api.js';
import { errMsg, exportPurchasesToExcel, filterPurchases, formatDate, formatINR, formatInt, formatNumber, sumPurchases, todayISO } from './utils.js';

export default function PendingTransactions({ purchases, farmers, settings, notify, refresh }) {
  const [filters, setFilters] = useState({ q: '', from: '', to: '' });
  const [bill, setBill] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [paying, setPaying] = useState(null);
  const [payDate, setPayDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () => filterPurchases(purchases.filter((p) => p.payment_status === 'PENDING'), filters),
    [purchases, filters]
  );
  const totals = useMemo(() => sumPurchases(rows), [rows]);

  const openPay = (p) => {
    setPaying(p);
    setPayDate(todayISO());
  };

  const confirmPay = async () => {
    if (!payDate) {
      notify('error', 'Select the payment date.');
      return;
    }
    if (payDate < paying.purchase_date) {
      notify('error', 'Payment date cannot be before the purchase date.');
      return;
    }
    setBusy(true);
    try {
      await markPaid(paying.id, payDate);
      notify('success', `Payment done for ${paying.bill_no}. Moved to Payment Completed.`);
      setPaying(null);
      await refresh();
    } catch (e) {
      notify('error', errMsg(e));
      setPaying(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await deletePurchase(deleting.id);
      notify('success', `Bill ${deleting.bill_no} deleted.`);
      setDeleting(null);
      await refresh();
    } catch (e) {
      notify('error', errMsg(e));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const exportRows = async () => {
    if (rows.length === 0) {
      notify('error', 'There are no records to export.');
      return;
    }
    try {
      await exportPurchasesToExcel(rows, 'pending-payments');
    } catch (e) {
      notify('error', errMsg(e));
    }
  };

  const columns = [
    { key: 'bill', label: 'Bill Number', render: (p) => <span className="font-semibold">{p.bill_no}</span> },
    { key: 'date', label: 'Purchase Date', render: (p) => formatDate(p.purchase_date) },
    { key: 'farmer', label: 'Farmer Name', render: (p) => p.farmer_name },
    { key: 'bags', label: 'Total Bags', align: 'right', render: (p) => formatInt(p.total_bags) },
    { key: 'tw', label: 'Total Weight', align: 'right', render: (p) => `${formatNumber(p.total_weight)} kg` },
    { key: 'nw', label: 'Net Weight', align: 'right', render: (p) => `${formatNumber(p.net_weight)} kg` },
    { key: 'rate', label: 'Paddy Rate', align: 'right', render: (p) => formatINR(p.paddy_rate) },
    { key: 'final', label: 'Final Payable Amount', align: 'right', render: (p) => <span className="font-bold text-orange-700">{formatINR(p.final_amount)}</span> },
    { key: 'status', label: 'Payment Status', render: (p) => <StatusBadge status={p.payment_status} /> },
    {
      key: 'action',
      label: 'Action',
      render: (p) => (
        <div className="flex gap-2">
          <button type="button" className="btn btn-warn btn-sm" onClick={() => openPay(p)}>✔ Payment Done</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBill(p)}>Bill</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(p)}>Edit</button>
          <button type="button" className="btn btn-secondary btn-sm text-red-600" onClick={() => setDeleting(p)}>Delete</button>
        </div>
      ),
    },
  ];

  const editFarmer = editing ? farmers.find((f) => f.id === editing.farmer_id) : null;

  return (
    <div>
      <PageTitle title="Pending Payments" subtitle="Bills waiting to be paid to farmers">
        <button type="button" className="btn btn-secondary" onClick={exportRows}>Export to Excel</button>
      </PageTitle>
      <FilterBar filters={filters} setFilters={setFilters} />
      <DataTable columns={columns} rows={rows} tone="orange" emptyText="No pending payments. 🎉 All farmers are paid." />
      <TotalsBar
        tone="orange"
        title="Pending totals (for the records shown above)"
        items={[
          { label: 'Total pending transactions', value: formatInt(totals.count) },
          { label: 'Total pending paddy bags', value: formatInt(totals.bags) },
          { label: 'Total pending net KG', value: `${formatNumber(totals.netWeight)} kg` },
          { label: 'Total pending payment amount', value: formatINR(totals.final) },
        ]}
      />

      {paying && (
        <ConfirmDialog
          title="Confirm payment"
          message={`Mark ${paying.bill_no} as PAID? ${formatINR(paying.final_amount)} paid to ${paying.farmer_name}. It will move to Payment Completed.`}
          confirmText="Yes, payment done"
          busy={busy}
          onConfirm={confirmPay}
          onCancel={() => setPaying(null)}
        >
          <div className="mt-4">
            <label className="label">Actual payment date</label>
            <input type="date" className="input" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </div>
        </ConfirmDialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this bill?"
          message={`Bill ${deleting.bill_no} of ${deleting.farmer_name} (${formatINR(deleting.final_amount)}) will be permanently deleted. This cannot be undone.`}
          confirmText="Yes, delete"
          danger
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {editing && editFarmer && (
        <Modal title={`Edit Purchase — ${editing.bill_no}`} onClose={() => setEditing(null)} size="xl">
          <PurchaseForm
            key={editing.id}
            farmer={editFarmer}
            purchase={editing}
            notify={notify}
            onCancel={() => setEditing(null)}
            onSaved={async () => {
              notify('success', 'Purchase updated. All amounts were recalculated.');
              setEditing(null);
              await refresh();
            }}
          />
        </Modal>
      )}

      {bill && <PurchaseBill purchase={bill} settings={settings} onClose={() => setBill(null)} notify={notify} />}
    </div>
  );
}
