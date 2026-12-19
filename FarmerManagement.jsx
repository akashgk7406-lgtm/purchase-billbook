import React, { useMemo, useState } from 'react';
import { Modal, ConfirmDialog, StatusBadge } from './ui.jsx';
import { addFarmer, updateFarmer, deleteFarmer } from './api.js';
import { errMsg, formatINR, formatInt, formatNumber } from './utils.js';

const MAX_LIST = 300;
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

function FarmerEditor({ farmer, farmers, notify, refresh, onSelect, onClose }) {
  const [name, setName] = useState(farmer ? farmer.name : '');
  const [mobile, setMobile] = useState(farmer && farmer.mobile ? farmer.mobile : '');
  const [village, setVillage] = useState(farmer && farmer.village ? farmer.village : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, ' ');
    const v = village.trim().replace(/\s+/g, ' ');
    const m = mobile.replace(/[\s-]/g, '');
    if (!n) return setError('Farmer name is required.');
    if (m && !/^\d{10}$/.test(m)) return setError('Mobile number must be exactly 10 digits, or leave it blank.');
    const selfId = farmer ? farmer.id : null;
    const dupName = farmers.find((f) => f.id !== selfId && norm(f.name) === norm(n) && norm(f.village) === norm(v));
    if (dupName) {
      return setError(`A farmer named "${dupName.name}"${dupName.village ? ` from ${dupName.village}` : ''} already exists (ID ${dupName.farmer_code}).`);
    }
    const dupMobile = m ? farmers.find((f) => f.id !== selfId && f.mobile === m) : null;
    if (dupMobile) {
      return setError(`This mobile number already belongs to ${dupMobile.name} (ID ${dupMobile.farmer_code}).`);
    }
    setBusy(true);
    setError('');
    try {
      if (farmer) {
        await updateFarmer(farmer.id, { name: n, mobile: m, village: v });
        notify('success', 'Farmer details updated.');
        await refresh();
        onClose();
      } else {
        const row = await addFarmer({ name: n, mobile: m, village: v });
        notify('success', `Farmer added. ID: ${row.farmer_code}`);
        await refresh();
        onSelect(row.id);
        onClose();
      }
    } catch (err) {
      setError(err && err.code === '23505' ? 'A farmer with this name and village already exists.' : errMsg(err));
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await deleteFarmer(farmer.id);
      notify('success', 'Farmer deleted.');
      onSelect(null);
      await refresh();
      onClose();
    } catch (err) {
      setConfirmDelete(false);
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const hasPurchases = farmer && farmer.stats && farmer.stats.count > 0;

  return (
    <Modal title={farmer ? `Edit Farmer (${farmer.farmer_code})` : 'Add a Farmer'} onClose={onClose}>
      <form onSubmit={save} noValidate className="space-y-4">
        <div>
          <label className="label">Farmer name *</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Full name" />
        </div>
        <div>
          <label className="label">Mobile number (optional)</label>
          <input className="input" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="10 digit number" maxLength={14} />
        </div>
        <div>
          <label className="label">Village / address (optional)</label>
          <input className="input" value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village or address" />
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            {farmer && (
              <button type="button" className="btn btn-danger" disabled={busy || hasPurchases} onClick={() => setConfirmDelete(true)}>
                Delete farmer
              </button>
            )}
            {hasPurchases && <p className="mt-1 text-xs text-gray-500">Farmers with purchase bills cannot be deleted.</p>}
          </div>
          <div className="flex gap-3">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : farmer ? 'Save changes' : 'Add farmer'}</button>
          </div>
        </div>
      </form>
      {confirmDelete && (
        <ConfirmDialog
          title="Delete this farmer?"
          message={`${farmer.name} (${farmer.farmer_code}) will be permanently removed. This cannot be undone.`}
          confirmText="Yes, delete"
          danger
          busy={busy}
          onConfirm={doDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Modal>
  );
}

export default function FarmerManagement({ farmers, selectedId, onSelect, onViewHistory, notify, refresh }) {
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(null); // { farmer: object | null }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? farmers.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            f.farmer_code.toLowerCase().includes(q) ||
            (f.village || '').toLowerCase().includes(q) ||
            (f.mobile || '').includes(q)
        )
      : farmers;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [farmers, query]);

  const shown = filtered.slice(0, MAX_LIST);

  return (
    <div className="card flex flex-col">
      <div className="border-b border-gray-200 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-green-900">Farmers</h2>
          <span className="text-sm text-gray-500">{formatInt(farmers.length)} total</span>
        </div>
        <input
          className="input"
          placeholder="Search by name, ID, village or mobile…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="max-h-[28rem] overflow-y-auto">
        {shown.length === 0 ? (
          <p className="px-4 py-10 text-center text-gray-500">
            {farmers.length === 0 ? 'No farmers yet. Click “Add a Farmer” below.' : 'No farmer matches your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {shown.map((f) => {
              const active = f.id === selectedId;
              return (
                <li key={f.id} className={`cursor-pointer p-3 transition ${active ? 'bg-green-50 ring-2 ring-inset ring-green-600' : 'hover:bg-gray-50'}`} onClick={() => onSelect(f.id)}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-gray-900">{f.name}</p>
                      <p className="text-xs text-gray-500">
                        {f.farmer_code}
                        {f.village ? ` • ${f.village}` : ''}
                        {f.mobile ? ` • ${f.mobile}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={f.stats.status} />
                  </div>
                  <p className="mt-1 text-xs text-gray-600">
                    {formatInt(f.stats.count)} purchases • {formatInt(f.stats.bags)} bags • {formatNumber(f.stats.totalWeight)} kg • Payable {formatINR(f.stats.payable)}
                  </p>
                  <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditor({ farmer: f })}>✏️ Edit</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onViewHistory(f.id)}>📜 History</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {filtered.length > MAX_LIST && (
          <p className="bg-gray-50 px-4 py-2 text-center text-xs text-gray-500">
            Showing {MAX_LIST} of {formatInt(filtered.length)} farmers. Type in the search box to find others.
          </p>
        )}
      </div>

      <div className="border-t border-gray-200 p-4">
        <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => setEditor({ farmer: null })}>
          + Add a Farmer
        </button>
      </div>

      {editor && (
        <FarmerEditor
          farmer={editor.farmer}
          farmers={farmers}
          notify={notify}
          refresh={refresh}
          onSelect={onSelect}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}
