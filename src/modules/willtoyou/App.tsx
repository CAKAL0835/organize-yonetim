import React, { useState } from 'react';
import { Activity, Bug, CreditCard, ClipboardList, Fingerprint, Gauge, Gift, Menu, X, Image as ImageIcon, LogOut, ScrollText, Settings2, Users as UsersIcon } from 'lucide-react';
import AuthGate, { useAdmin } from './AuthGate';
import { ToastProvider } from './ui';
import Overview from './pages/Overview';
import UsersPage from './pages/Users';
import EnginePage from './pages/Engine';
import ConfigPage from './pages/Config';
import AuditPage from './pages/Audit';
import SponsorsPage from './pages/Sponsors';
import ErrorsPage from './pages/Errors';
import GiftsPage from './pages/Gifts';
import FormsPage from './pages/Forms';
import PaymentsPage from './pages/Payments';

const pages = [
  { id: 'overview', label: 'Genel bakış', icon: Gauge, el: <Overview /> },
  { id: 'users', label: 'Kullanıcılar', icon: UsersIcon, el: <UsersPage /> },
  { id: 'engine', label: 'Teslimat motoru', icon: Activity, el: <EnginePage /> },
  { id: 'config', label: 'Fiyat ve limitler', icon: Settings2, el: <ConfigPage /> },
  { id: 'sponsors', label: 'Reklamlar', icon: ImageIcon, el: <SponsorsPage /> },
  { id: 'payments', label: 'Ödemeler', icon: CreditCard, el: <PaymentsPage /> },
  { id: 'forms', label: 'Formlar', icon: ClipboardList, el: <FormsPage /> },
  { id: 'gifts', label: 'Hediye marketi', icon: Gift, el: <GiftsPage /> },
  { id: 'errors', label: 'Uygulama hataları', icon: Bug, el: <ErrorsPage /> },
  { id: 'audit', label: 'Denetim kaydı', icon: ScrollText, el: <AuditPage /> }
];

function Layout() {
  const { email, signOut, deviceLock } = useAdmin();
  const [page, setPage] = useState('overview');
  const [open, setOpen] = useState(false);
  const current = pages.find((p) => p.id === page)!;

  return (
    <div className="min-h-screen bg-ink-50 md:flex">
      {/* Telefonda üst çubuk + açılır menü; geniş ekranda sabit yan menü */}
      <header className="md:hidden sticky top-0 z-30 flex items-center gap-3 bg-ink-900 text-white px-4 py-3">
        <button onClick={() => setOpen(true)} aria-label="Menüyü aç" className="p-1 -ml-1">
          <Menu className="w-6 h-6" />
        </button>
        <span className="font-semibold">{current.label}</span>
      </header>
      {open && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto transition-transform md:static md:z-auto md:w-60 md:shrink-0 md:translate-x-0 bg-ink-900 text-ink-200 flex flex-col ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 relative">
          <button onClick={() => setOpen(false)} aria-label="Menüyü kapat" className="md:hidden absolute right-3 top-3 text-ink-300 p-1">
            <X className="w-5 h-5" />
          </button>
          <p className="text-white font-semibold">Yönetim</p>
          <p className="text-xs text-ink-400 truncate mt-0.5" title={email}>
            {email}
          </p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {pages.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setPage(p.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-colors ${
                  page === p.id ? 'bg-brand-600 text-white' : 'hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {p.label}
              </button>
            );
          })}
        </nav>
        {deviceLock.available && (
          <button onClick={deviceLock.toggle} className="mx-3 mt-3 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-ink-300 hover:bg-white/10 text-left">
            <Fingerprint className="w-4 h-4 shrink-0" /> {deviceLock.enabled ? 'Bu cihazı unut' : 'Bu cihazı hatırla'}
          </button>
        )}
        <button onClick={signOut} className="m-3 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-ink-300 hover:bg-white/10">
          <LogOut className="w-4 h-4" /> Çıkış
        </button>
      </aside>
      <main className="flex-1 min-w-0 p-4 md:p-8 overflow-x-auto">
        <div key={current.id}>{current.el}</div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthGate>
        <Layout />
      </AuthGate>
    </ToastProvider>
  );
}
