import React, { useState } from 'react';
import { supabase } from './supabaseClient.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'Wrong email or password. Please try again.' : err.message);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-green-800 to-green-600 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="text-5xl">🌾</div>
          <h1 className="mt-2 text-2xl font-bold text-green-900">Paddy Purchase Manager</h1>
          <p className="mt-1 text-sm text-gray-600">Log in to open your digital bill book</p>
        </div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" className="input mb-4" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" className="input mb-4" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
