import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Banknote,
  Bell,
  CalendarClock,
  FileText,
  Gauge,
  Images,
  LogOut,
  Menu,
  Settings as SettingsIcon,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
  Wallet,
  X
} from 'lucide-react';
import { supabase } from './lib/supabase';
import Login from './Login';
import { Button, DialogProvider, inputCls, useDialog } from './ui';
import logo from '../../assets/cs-logo.png';
import Dashboard from './pages/Dashboard';
import PendingListings from './pages/PendingListings';
import AllListings from './pages/AllListings';
import EditListing from './pages/EditListing';
import DrawReports from './pages/DrawReports';
import Results from './pages/Results';
import Payouts from './pages/Payouts';
import Rates from './pages/Rates';
import AppSettings from './pages/AppSettings';
import Slides from './pages/Slides';
import UsersPage from './pages/Users';
import Notifications from './pages/Notifications';
import Admins from './pages/Admins';
import LiveDraw from './pages/LiveDraw';

export type PageId =
  | 'dashboard'
  | 'listings'
  | 'all-listings'
  | 'edit-listing'
  | 'draw-reports'
  | 'results'
  | 'payouts'
  | 'rates'
  | 'app-settings'
  | 'slides'
  | 'users'
  | 'notifications'
  | 'permissions'
  | 'live-draw';

interface Route {
  page: PageId;
  id?: string;
}

const NAV: { id: PageId; label: string; Icon: typeof Gauge }[] = [
  { id: 'dashboard', label: 'Yönetim Paneli', Icon: Gauge },
  { id: 'listings', label: 'İlan Onayları', Icon: FileText },
  { id: 'all-listings', label: 'Tüm İlanlar', Icon: Ticket },
  { id: 'draw-reports', label: 'Çekiliş Raporu', Icon: CalendarClock },
  { id: 'results', label: 'Çekiliş Sonuçları', Icon: Trophy },
  { id: 'payouts', label: 'Ödemeler ve İadeler', Icon: Banknote },
  { id: 'rates', label: 'Kur ve Ödemeler', Icon: Wallet },
  { id: 'app-settings', label: 'Uygulama Ayarları', Icon: SettingsIcon },
  { id: 'slides', label: 'Ana Sayfa Slider', Icon: Images },
  { id: 'users', label: 'Kullanıcılar', Icon: Users },
  { id: 'notifications', label: 'Bildirim Gönder', Icon: Bell },
  { id: 'permissions', label: 'Yöneticiler', Icon: ShieldCheck }
];

interface CsCtx {
  user: { id: string; email: string };
  go: (page: PageId, id?: string) => void;
  back: () => void;
}
const Ctx = createContext<CsCtx | null>(null);
export const useCs = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCs, Çekilişle Sat modülü içinde kullanılmalı');
  return c;
};

type Gate = { kind: 'loading' } | { kind: 'signed_out'; notice?: string } | { kind: 'admin'; user: { id: string; email: string; name: string } };

function Layout({ user, onSignOut }: { user: { id: string; email: string; name: string }; onSignOut: () => void }) {
  const [history, setHistory] = useState<Route[]>([{ page: 'dashboard' }]);
  const [open, setOpen] = useState(false);
  const dialog = useDialog();
  const route = history[history.length - 1];

  const go = useCallback((page: PageId, id?: string) => {
    setOpen(false);
    setHistory((h) => (NAV.some((n) => n.id === page) ? [{ page }] : [...h, { page, id }]));
  }, []);
  const back = useCallback(() => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h)), []);

  const logout = async () => {
    if (await dialog.confirm('Çıkış yap', 'Çekilişle Sat yönetiminden çıkmak istiyor musunuz?', { confirmLabel: 'Çıkış Yap', danger: true })) onSignOut();
  };

  const navId = NAV.some((n) => n.id === route.page) ? route.page : history.find((r) => NAV.some((n) => n.id === r.page))?.page;
  const title = NAV.find((n) => n.id === route.page)?.label ?? (route.page === 'edit-listing' ? 'Çekiliş Düzenle' : 'Canlı Çekiliş');

  let page: JSX.Element;
  switch (route.page) {
    case 'dashboard':
      page = <Dashboard />;
      break;
    case 'listings':
      page = <PendingListings />;
      break;
    case 'all-listings':
      page = <AllListings />;
      break;
    case 'edit-listing':
      page = <EditListing id={route.id!} />;
      break;
    case 'draw-reports':
      page = <DrawReports />;
      break;
    case 'results':
      page = <Results />;
      break;
    case 'payouts':
      page = <Payouts />;
      break;
    case 'rates':
      page = <Rates />;
      break;
    case 'app-settings':
      page = <AppSettings />;
      break;
    case 'slides':
      page = <Slides />;
      break;
    case 'users':
      page = <UsersPage />;
      break;
    case 'notifications':
      page = <Notifications />;
      break;
    case 'permissions':
      page = <Admins />;
      break;
    case 'live-draw':
      page = <LiveDraw id={route.id!} />;
      break;
  }

  return (
    <Ctx.Provider value={{ user, go, back }}>
      <div className="cs-root min-h-screen lg:flex">
        <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 bg-cs-navy text-white px-4 h-14">
          <button onClick={() => setOpen(true)} aria-label="Menüyü aç">
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-semibold truncate">{title}</span>
        </header>
        {open && <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} />}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-cs-navy text-white/80 flex flex-col overflow-y-auto transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shrink-0 ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center gap-3 px-5 h-16 border-b border-white/10 relative">
            <img src={logo} alt="" className="w-9 h-9 rounded-lg bg-white object-contain" />
            <div className="min-w-0">
              <p className="text-white font-bold leading-tight">Çekilişle Sat</p>
              <p className="text-[11px] uppercase tracking-wider text-cs-amber">Yönetim</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Menüyü kapat" className="lg:hidden absolute right-3 top-4 text-white/60">
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="flex-1 p-3 space-y-1">
            {NAV.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => go(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition-colors ${
                  navId === id ? 'bg-cs-orange text-white font-semibold' : 'hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm text-white font-semibold truncate">{user.name || 'Yönetici'}</p>
              <p className="text-xs text-white/60 truncate">{user.email}</p>
            </div>
            <button onClick={logout} aria-label="Çıkış" className="text-white/70 hover:text-white">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </aside>
        <main className="flex-1 min-w-0 p-4 md:p-8">
          <div className="max-w-5xl mx-auto" key={`${route.page}-${route.id ?? ''}`}>
            {page}
          </div>
        </main>
      </div>
    </Ctx.Provider>
  );
}

function CsGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [gate, setGate] = useState<Gate>({ kind: 'loading' });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      setGate((g) => (g.kind === 'signed_out' ? g : { kind: 'signed_out' }));
      return;
    }
    // Rol sunucudaki profiles tablosundan okunur; yönetici değilse ya da hesap askıdaysa oturum kapatılır.
    supabase
      .from('profiles')
      .select('id, full_name, email, role, is_active')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!error && data?.role === 'admin' && data.is_active) {
          setGate({ kind: 'admin', user: { id: data.id, email: data.email ?? session.user.email ?? '', name: data.full_name ?? '' } });
        } else {
          await supabase.auth.signOut();
          setGate({ kind: 'signed_out', notice: error ? `Profil okunamadı: ${error.message}` : 'Bu hesabın Çekilişle Sat yönetici yetkisi yok.' });
        }
      });
  }, [session]);

  if (gate.kind === 'loading') return <div className="cs-root min-h-screen bg-cs-navy" />;
  if (gate.kind === 'signed_out') return <Login notice={gate.notice} />;
  return <Layout user={gate.user} onSignOut={() => supabase.auth.signOut()} />;
}

export default function CekilisleSatModule() {
  return (
    <DialogProvider>
      <CsGate />
    </DialogProvider>
  );
}
