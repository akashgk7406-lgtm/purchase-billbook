import React, { useMemo, useState } from 'react';
import FarmerManagement from './FarmerManagement.jsx';
import PurchaseForm from './PurchaseForm.jsx';
import PurchaseBill from './PurchaseBill.jsx';
import { PageTitle, StatusBadge } from './ui.jsx';
import { SummaryCards } from './Dashboard.jsx';
import { formatDate, formatINR, formatInt, formatNumber } from './utils.js';

export default function PurchaseEntry({ farmers, purchases, totals, settings, selectedFarmer, onSelectFarmer, onViewHistory, notify, refresh }) {
  const [bill, setBill] = useState(null);

  const recent = useMemo(
    () => (selectedFarmer ? purchases.filter((p) => p.farmer_id === selectedFarmer.id).slice(0, 5) : []),
    [purchases, selectedFarmer]
  );

  const onSaved = async (row) => {
    const enriched = { ...row, farmer_name: selectedFarmer.name, farmer_code: selectedFarmer.farmer_code };
    await refresh();
    notify('success', `Purchase saved. Bill ${row.bill_no} created — payment is PENDING.`);
    setBill(enriched);
  };

  return (
    <div>
      <PageTitle title="Paddy Purchase Entry" subtitle="Select a farmer, enter the weights and rate — everything else is calculated for you" />
      <SummaryCards totals={totals} />

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <FarmerManagement
            farmers={farmers}
            selectedId={selectedFarmer ? selectedFarmer.id : null}
            onSelect={onSelectFarmer}
            onViewHistory={onViewHistory}
            notify={notify}
            refresh={refresh}
          />
        </div>

        <div className="space-y-6 xl:col-span-3">
          {!selectedFarmer ? (
            <div className="card flex flex-col items-center justify-center px-6 py-20 text-center text-gray-500">
              <div className="text-5xl">👈</div>
              <p className="mt-3 text-lg font-semibold text-gray-700">Select a farmer from the list</p>
              <p className="text-sm">The purchase form will open here. New farmer? Use “Add a Farmer”.</p>
            </div>
          ) : (
            <>
              <div className="card p-5">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                  <div>
                    <p className="text-xl font-bold text-green-900">{selectedFarmer.name}</p>
                    <p className="text-sm text-gray-500">
                      {selectedFarmer.farmer_code}
                      {selectedFarmer.village ? ` • ${selectedFarmer.village}` : ''}
                      {selectedFarmer.mobile ? ` • ${selectedFarmer.mobile}` : ''}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">
                      {formatInt(selectedFarmer.stats.count)} purchases • {formatInt(selectedFarmer.stats.bags)} bags • Pending {formatINR(selectedFarmer.stats.pending)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selectedFarmer.stats.status} />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onViewHistory(selectedFarmer.id)}>
                      View history
                    </button>
                  </div>
                </div>
                <PurchaseForm key={selectedFarmer.id} farmer={selectedFarmer} onSaved={onSaved} notify={notify} />
              </div>

              {recent.length > 0 && (
                <div className="card overflow-x-auto">
                  <p className="border-b border-gray-100 px-4 py-3 font-bold text-green-900">Recent purchases of this farmer</p>
                  <table className="min-w-full text-sm">
                    <tbody className="divide-y divide-gray-100">
                      {recent.map((p) => (
                        <tr key={p.id}>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold">{p.bill_no}</td>
                          <td className="whitespace-nowrap px-4 py-3">{formatDate(p.purchase_date)}</td>
                          <td className="whitespace-nowrap px-4 py-3">{formatNumber(p.net_weight)} kg</td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatINR(p.final_amount)}</td>
                          <td className="px-4 py-3"><StatusBadge status={p.payment_status} /></td>
                          <td className="px-4 py-3">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBill(p)}>Bill</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {bill && <PurchaseBill purchase={bill} settings={settings} onClose={() => setBill(null)} notify={notify} />}
    </div>
  );
}
