// Small reusable UI pieces used across the whole app.
import React, { useEffect } from 'react';
import { MAX_ROWS, formatINR, formatInt } from './utils.js';

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-gray-500">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-200 border-t-green-700" />
      <p>{label}</p>
    </div>
  );
}

export function Modal({ title, onClose, children, size = 'md' }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  const width = size === 'xl' ? 'max-w-5xl' : size === 'lg' ? 'max-w-3xl' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-2 sm:p-6">
      <div className={`my-2 w-full ${width} rounded-xl bg-white shadow-2xl sm:my-6`}>
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <h3 className="text-lg font-bold text-green-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1.5 text-gray-500 hover:bg-gray-100"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmText = 'Confirm', danger = false, busy = false, onConfirm, onCancel, children }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        <p className="mt-2 text-gray-600">{message}</p>
        {children}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Please wait…' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  const color = toast.type === 'error' ? 'bg-red-600' : 'bg-green-700';
  return (
    <div className="fixed bottom-4 left-1/2 z-[70] w-[92%] max-w-md -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0" role="status">
      <div className={`flex items-start justify-between gap-3 rounded-lg px-4 py-3 text-white shadow-lg ${color}`}>
        <p className="text-sm font-medium">{toast.message}</p>
        <button type="button" onClick={onClose} className="text-white/80 hover:text-white" aria-label="Dismiss">
          ✕
        </button>
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p className="mt-1 text-sm font-medium text-red-600">{error}</p>}
    </div>
  );
}

const TONES = {
  green: 'border-green-200 bg-green-50 text-green-900',
  orange: 'border-orange-200 bg-orange-50 text-orange-900',
  blue: 'border-sky-200 bg-sky-50 text-sky-900',
  gray: 'border-gray-200 bg-white text-gray-900',
};

export function StatCard({ label, value, sub, tone = 'gray' }) {
  return (
    <div className={`rounded-xl border p-4 shadow-sm ${TONES[tone] || TONES.gray}`}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <p className="mt-1 break-words text-xl font-bold sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs opacity-70">{sub}</p>}
    </div>
  );
}

export function StatusBadge({ status }) {
  if (status === 'PAID') {
    return <span className="inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">PAID</span>;
  }
  if (status === 'PENDING') {
    return <span className="inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">● PENDING</span>;
  }
  return <span className="inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-500">NO PURCHASES</span>;
}

export function PageTitle({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-green-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function FilterBar({ filters, setFilters, placeholder = 'Search bill number or farmer…', children }) {
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  return (
    <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <label className="label">Search</label>
        <input className="input" value={filters.q} onChange={set('q')} placeholder={placeholder} />
      </div>
      <div>
        <label className="label">From date</label>
        <input type="date" className="input" value={filters.from} onChange={set('from')} />
      </div>
      <div>
        <label className="label">To date</label>
        <input type="date" className="input" value={filters.to} onChange={set('to')} />
      </div>
      <div className="flex items-end">
        <button
          type="button"
          className="btn btn-secondary w-full py-3"
          onClick={() => setFilters({ ...filters, q: '', from: '', to: '', status: filters.status !== undefined ? 'ALL' : undefined })}
        >
          Clear filters
        </button>
      </div>
      {children}
    </div>
  );
}

export function DataTable({ columns, rows, emptyText = 'No records found.', tone = 'green' }) {
  const shown = rows.slice(0, MAX_ROWS);
  const head = tone === 'orange' ? 'bg-orange-50 text-orange-900' : 'bg-green-50 text-green-900';
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className={head}>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`whitespace-nowrap px-3 py-3 font-semibold ${c.align === 'right' ? 'text-right' : 'text-left'}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-12 text-center text-gray-500">
                  {emptyText}
                </td>
              </tr>
            ) : (
              shown.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  {columns.map((c) => (
                    <td key={c.key} className={`whitespace-nowrap px-3 py-3 ${c.align === 'right' ? 'text-right' : ''}`}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {rows.length > MAX_ROWS && (
        <p className="border-t border-gray-100 bg-gray-50 px-4 py-2 text-xs text-gray-500">
          Showing the first {formatInt(MAX_ROWS)} of {formatInt(rows.length)} records. Use the search / date filters or Excel export to see everything.
          Totals include all {formatInt(rows.length)} records.
        </p>
      )}
    </div>
  );
}

// Bottom totals strip for the Paid / Pending pages.
export function TotalsBar({ tone = 'green', title, items }) {
  const color = tone === 'orange' ? 'border-orange-300 bg-orange-50 text-orange-900' : 'border-green-300 bg-green-50 text-green-900';
  return (
    <div className={`mt-4 rounded-xl border-2 p-4 ${color}`}>
      <p className="mb-3 text-sm font-bold">{title}</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((i) => (
          <div key={i.label}>
            <p className="text-xs font-medium opacity-80">{i.label}</p>
            <p className="text-lg font-bold sm:text-xl">{i.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export const money = formatINR;
