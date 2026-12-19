import React from 'react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
  { id: 'purchase', label: 'Paddy Purchase Entry', icon: '🌾' },
  { id: 'paid', label: 'Payment Completed', icon: '✅' },
  { id: 'pending', label: 'Pending Payments', icon: '⏳' },
  { id: 'reports', label: 'Farmer Reports', icon: '📊' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
];

function NavContent({ page, onNavigate, onLogout, email, pendingCount, businessName }) {
  return (
    <div className="flex h-full flex-col bg-green-900 text-white">
      <div className="border-b border-green-800 px-5 py-5">
        <div className="text-3xl">🌾</div>
        <p className="mt-1 break-words text-lg font-bold leading-tight">{businessName || 'Paddy Purchase'}</p>
        <p className="text-xs text-green-200">Digital Bill Book</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold transition ${
                active ? 'bg-white text-green-900' : 'text-green-50 hover:bg-green-800'
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span className="flex-1">{item.label}</span>
              {item.id === 'pending' && pendingCount > 0 && (
                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">{pendingCount}</span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-green-800 p-4">
        <p className="mb-2 truncate text-xs text-green-200" title={email}>{email}</p>
        <button type="button" onClick={onLogout} className="btn w-full bg-green-800 text-white hover:bg-green-700 focus:ring-green-500">
          Log out
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ open, onClose, ...props }) {
  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">
          <NavContent {...props} />
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onClose} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-2xl">
            <NavContent {...props} />
          </div>
        </div>
      )}
    </>
  );
}
