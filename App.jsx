import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured } from './supabaseClient.js';
import { loadAll } from './api.js';
import { buildFarmerStats, computeTotals, enrichPurchases, errMsg } from './utils.js';
import { Spinner, Toast } from './ui.jsx';
import Login from './Login.jsx';
import Sidebar, { NAV_ITEMS } from './Sidebar.jsx';
import Dashboard from './Dashboard.jsx';
import PurchaseEntry from './PurchaseEntry.jsx';
import PaidTransactions from './PaidTransactions.jsx';
import PendingTransactions from './PendingTransactions.jsx';
import Reports from './Reports.jsx';
import Settings from './Settings.jsx';

function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-orange-300 bg-white p-8 shadow-lg">
        <h1 className="text-2xl font-bold text-orange-700">Supabase is not connected yet</h1>
        <p className="mt-3 text-gray-700">The app could not find your database settings. Please do this:</p>
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-gray-700">
          <li>Create a file named <code className="rounded bg-gray-100 px-1">.env</code> in the project folder (copy <code className="rounded bg-gray-100 px-1">.env.example</code>).</li>
          <li>Put your <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> in it.</li>
          <li>Stop the app and run <code className="rounded bg-gray-100 px-1">npm run dev</code> again.</li>
          <li>On Vercel: add the same two values under Project Settings → Environment Variables, then redeploy.</li>
        </ol>
        <p className="mt-4 text-sm text-gray-500">Full steps are in README.md.</p>
      </div>
    </div>
  );
}

function Workspace({ session }) {
  const [page, setPage] = useState('purchase');
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState({ farmers: [], purchases: [], settings: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedFarmerId, setSelectedFarmerId] = useState(null);
  const [reportFarmerId, setReportFarmerId] = useState('');
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => setToast({ type, message, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      const d = await loadAll();
      setData(d);
      setLoadError('');
    } catch (e) {
      setLoadError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const farmers = useMemo(() => buildFarmerStats(data.farmers, data.purchases), [data.farmers, data.purchases]);
  const purchases = useMemo(() => enrichPurchases(data.purchases, data.farmers), [data.purchases, data.farmers]);
  const totals = useMemo(() => computeTotals(purchases, data.farmers.length), [purchases, data.farmers.length]);
  const selectedFarmer = useMemo(() => farmers.find((f) => f.id === selectedFarmerId) || null, [farmers, selectedFarmerId]);

  const go = (id) => {
    setPage(id);
    setMenuOpen(false);
    window.scrollTo(0, 0);
  };
  const viewHistory = (farmerId) => {
    setReportFarmerId(farmerId);
    go('reports');
  };
  const logout = async () => {
    await supabase.auth.signOut();
  };

  let content;
  if (loading) {
    content = <Spinner label="Loading your records…" />;
  } else if (loadError) {
    content = (
      <div className="card mx-auto mt-10 max-w-xl p-8 text-center">
        <p className="text-lg font-bold text-red-700">Could not load data</p>
        <p className="mt-2 text-gray-700">{loadError}</p>
        <p className="mt-2 text-sm text-gray-500">If this is the first time, make sure you ran supabase_schema.sql in the Supabase SQL Editor.</p>
        <button type="button" className="btn btn-primary mt-4" onClick={() => { setLoading(true); refresh(); }}>
          Try again
        </button>
      </div>
    );
  } else if (page === 'dashboard') {
    content = <Dashboard totals={totals} purchases={purchases} onNavigate={go} notify={notify} />;
  } else if (page === 'purchase') {
    content = (
      <PurchaseEntry
        farmers={farmers}
        purchases={purchases}
        totals={totals}
        settings={data.settings}
        selectedFarmer={selectedFarmer}
        onSelectFarmer={setSelectedFarmerId}
        onViewHistory={viewHistory}
        notify={notify}
        refresh={refresh}
      />
    );
  } else if (page === 'paid') {
    content = <PaidTransactions purchases={purchases} settings={data.settings} notify={notify} />;
  } else if (page === 'pending') {
    content = <PendingTransactions purchases={purchases} farmers={farmers} settings={data.settings} notify={notify} refresh={refresh} />;
  } else if (page === 'reports') {
    content = (
      <Reports
        farmers={farmers}
        purchases={purchases}
        settings={data.settings}
        farmerId={reportFarmerId}
        onFarmerChange={setReportFarmerId}
        notify={notify}
      />
    );
  } else {
    content = <Settings key={data.settings ? data.settings.updated_at : 'none'} settings={data.settings} notify={notify} refresh={refresh} email={session.user.email} />;
  }

  const current = NAV_ITEMS.find((n) => n.id === page);

  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      <Sidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        page={page}
        onNavigate={go}
        onLogout={logout}
        email={session.user.email}
        pendingCount={totals.pendingCount}
        businessName={data.settings ? data.settings.business_name : ''}
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-green-900 px-4 py-3 text-white shadow lg:hidden">
          <button type="button" onClick={() => setMenuOpen(true)} className="rounded-lg bg-green-800 px-3 py-2 text-lg" aria-label="Open menu">
            ☰
          </button>
          <p className="truncate font-bold">{current ? current.label : ''}</p>
        </header>
        <main className="mx-auto max-w-[1600px] p-4 md:p-6">{content}</main>
      </div>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

function Main() {
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session || null);
      })
      .catch(() => {
        if (active) setSession(null);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (active) setSession(s || null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (session === undefined) return <Spinner label="Starting…" />;
  if (!session) return <Login />;
  return <Workspace session={session} />;
}

export default function App() {
  return isConfigured ? <Main /> : <SetupNotice />;
}
