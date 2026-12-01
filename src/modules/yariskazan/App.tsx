import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { Profile } from './types';
import { Button, Icon } from './ui';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import QuestionsPage from './pages/QuestionsPage';
import LiveControlPage from './pages/LiveControlPage';
import TasksPage from './pages/TasksPage';
import HostsPage from './pages/HostsPage';
import PayoutsPage from './pages/PayoutsPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import logo from '../../assets/yk-logo.png';

export type PageId = 'dashboard' | 'live' | 'questions' | 'tasks' | 'users' | 'hosts' | 'payouts' | 'notifications' | 'settings';

const NAV: { id: PageId; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Genel Bakış', icon: 'space_dashboard' },
  { id: 'live', label: 'Canlı Yarışma', icon: 'live_tv' },
  { id: 'questions', label: 'Soru Havuzu', icon: 'quiz' },
  { id: 'tasks', label: 'Görevler & Onaylar', icon: 'volunteer_activism' },
  { id: 'users', label: 'Kullanıcılar', icon: 'group' },
  { id: 'hosts', label: 'Sunucular', icon: 'mic' },
  { id: 'payouts', label: 'Ödül Ödemeleri', icon: 'payments' },
  { id: 'notifications', label: 'Bildirimler', icon: 'notifications' },
  { id: 'settings', label: 'Ayarlar', icon: 'settings' },
];

type AuthState =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'no-schema' }
  | { kind: 'not-admin'; email: string }
  | { kind: 'admin'; profile: Profile };

const App = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [auth, setAuth] = useState<AuthState>({ kind: 'loading' });
  const [page, setPage] = useState<PageId>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      setAuth({ kind: 'signed-out' });
      return;
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        // 42P01 / PGRST205: tablo yok -> şema henüz kurulmamış
        if (error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message))) {
          setAuth({ kind: 'no-schema' });
        } else if (data?.is_admin) {
          setAuth({ kind: 'admin', profile: data as Profile });
        } else {
          setAuth({ kind: 'not-admin', email: session.user.email ?? '' });
        }
      });
  }, [session]);

  const signOut = () => supabase.auth.signOut();

  if (auth.kind === 'loading') {
    return <div className="min-h-screen flex items-center justify-center text-on-surface-variant">Yükleniyor...</div>;
  }
  if (auth.kind === 'signed-out') return <LoginPage />;
  if (auth.kind === 'no-schema' || auth.kind === 'not-admin') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg rounded-xl bg-surface-container p-8 flex flex-col gap-4">
          <Icon name={auth.kind === 'no-schema' ? 'database' : 'block'} className="text-5xl text-secondary" />
          {auth.kind === 'no-schema' ? (
            <>
              <h1 className="text-headline-md font-headline-md">Veritabanı henüz kurulmamış</h1>
              <p className="text-body-md text-on-surface-variant">
                Supabase Dashboard → SQL Editor içinde <code className="text-secondary">supabase/migrations/20261127000000_init.sql</code> dosyasını bir kez çalıştırın, sonra bu sayfayı yenileyin.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-headline-md font-headline-md">Yönetici yetkiniz yok</h1>
              <p className="text-body-md text-on-surface-variant">
                <strong>{auth.email}</strong> hesabı yönetici değil. Yönetici yapmak için SQL Editor'de şunu çalıştırın:
              </p>
              <code className="block p-3 rounded-lg bg-surface-container-lowest text-secondary text-body-sm break-all">
                update public.profiles set is_admin = true where email = '{auth.email}';
              </code>
            </>
          )}
          <Button variant="secondary" icon="logout" onClick={signOut}>Çıkış Yap</Button>
        </div>
      </div>
    );
  }

  const goTo = (id: PageId) => {
    setPage(id);
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Telefonda üst çubuk + çekmece menü; geniş ekranda sabit kenar menü */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 pt-safe flex items-center gap-3 px-4 bg-surface-container-lowest/95 backdrop-blur">
        <button type="button" aria-label="Menüyü aç" onClick={() => setMenuOpen(true)} className="text-on-surface">
          <Icon name="menu" />
        </button>
        <span className="text-headline-sm font-headline-sm truncate">{NAV.find(n => n.id === page)?.label}</span>
      </header>
      {menuOpen && <div className="lg:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setMenuOpen(false)} />}
      <aside
        className={`w-64 shrink-0 bg-surface-container-lowest flex flex-col h-screen fixed lg:sticky top-0 left-0 z-50 transition-transform lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-2 px-5 h-16">
          <img src={logo} alt="Yarış Kazan" className="w-9 h-9 rounded-lg" />
          <div className="flex flex-col">
            <span className="text-headline-sm font-headline-sm leading-tight">Yarış Kazan</span>
            <span className="text-label-sm font-label-sm text-primary uppercase tracking-wider">Yönetim</span>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-1">
          {NAV.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTo(item.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left font-label-md text-label-md transition-colors ${
                page === item.id ? 'bg-primary-container text-white' : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <Icon name={item.icon} className="text-[20px]" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-surface-container flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-label-md font-label-md truncate">{auth.profile.name || 'Yönetici'}</p>
            <p className="text-body-sm text-on-surface-variant truncate">{auth.profile.email}</p>
          </div>
          <button type="button" aria-label="Çıkış" onClick={signOut} className="text-on-surface-variant hover:text-error">
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 px-4 pt-20 pb-8 lg:p-8">
        {page === 'dashboard' && <DashboardPage onNavigate={goTo} />}
        {page === 'live' && <LiveControlPage />}
        {page === 'questions' && <QuestionsPage />}
        {page === 'tasks' && <TasksPage />}
        {page === 'users' && <UsersPage currentAdminId={auth.profile.id} />}
        {page === 'hosts' && <HostsPage />}
        {page === 'payouts' && <PayoutsPage />}
        {page === 'notifications' && <NotificationsPage />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  );
};

// Organize Yönetim modülü: koyu tema ve yazı tipi bu sarmalayıcıdan gelir.
const YarisKazanModule = () => (
  <div className="yk-root min-h-full">
    <App />
  </div>
);

export default YarisKazanModule;
