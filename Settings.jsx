import React, { useState } from 'react';
import { PageTitle } from './ui.jsx';
import { saveSettings } from './api.js';
import { errMsg } from './utils.js';

export default function Settings({ settings, notify, refresh, email }) {
  const [name, setName] = useState(settings && settings.business_name ? settings.business_name : '');
  const [address, setAddress] = useState(settings && settings.address ? settings.address : '');
  const [phone, setPhone] = useState(settings && settings.phone ? settings.phone : '');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('error', 'Business name is required.');
      return;
    }
    setBusy(true);
    try {
      await saveSettings({ business_name: name.trim(), address: address.trim(), phone: phone.trim() });
      notify('success', 'Business details saved. New bills will show them.');
      await refresh();
    } catch (err) {
      notify('error', errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageTitle title="Settings" subtitle="These details are printed at the top of every purchase bill" />
      <form onSubmit={save} className="card space-y-4 p-5">
        <div>
          <label className="label">Business name *</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">Address (optional)</label>
          <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div>
          <label className="label">Phone (optional)</label>
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Saving…' : 'Save business details'}</button>
      </form>
      <div className="card mt-6 p-5 text-sm text-gray-700">
        <p className="font-semibold text-green-900">Account</p>
        <p className="mt-1">Logged in as: {email}</p>
        <p className="mt-3 font-semibold text-green-900">Commission</p>
        <p className="mt-1">A fixed 2% commission is applied to every purchase (Final Amount = Gross Amount − 2%).</p>
      </div>
    </div>
  );
}
