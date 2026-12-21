import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { LayoutGrid, LogOut } from 'lucide-react';
import { PROJECTS, type View } from './shell/projects';
import { ShellCtx } from './shell/ShellContext';
import { hasAnySession, signOutAll } from './shell/auth';
import Login from './shell/Login';
import Home from './shell/Home';

// Modüller ilk açıldıklarında yüklenir (açılış hızlı kalır).
const MODULES = {
  wty: lazy(() => import('./modules/willtoyou/App')),
  yk: lazy(() => import('./modules/yariskazan/App')),
  cs: lazy(() => import('./modules/cekilislesat/App')),
  fb: lazy(() => import('./modules/fastbird/App')),
  bl: lazy(() => import('./modules/benimlesin/App')),
  im: lazy(() => import('./modules/influencer/App')),
  ad: lazy(() => import('./modules/acildestek/App'))
};
const VIEW_KEY = 'org-last-view';

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [view, setView] = useState<View>(() => (sessionStorage.getItem(VIEW_KEY) as View) || 'home');
  // Bir kez açılan modül arka planda açık kalır: projeler arası geçişte sayfa durumu ve canlı bağlantılar korunur.
  const [mounted, setMounted] = useState<Set<View>>(() => new Set([view]));

  useEffect(() => {
    hasAnySession().then(setAuthed);
  }, []);

  const go = useCallback((v: View) => {
    setView(v);
    sessionStorage.setItem(VIEW_KEY, v);
    setMounted((m) => (m.has(v) ? m : new Set(m).add(v)));
  }, []);

  const doSignOut = useCallback(async () => {
    await signOutAll();
    setMounted(new Set(['home']));
    setView('home');
    sessionStorage.removeItem(VIEW_KEY);
    setAuthed(false);
  }, []);

  if (authed === null) return <div className="h-full bg-org-950" />;
  if (!authed)
    return (
      <Login
        onDone={() => {
          setMounted(new Set(['home']));
          setView('home');
          setAuthed(true);
        }}
      />
    );

  return (
    <ShellCtx.Provider value={{ view, go, signOutAll: doSignOut }}>
      <div className="h-full flex flex-col">
        {/* Proje seçici: masaüstünde ve telefonda üstte sabit */}
        <header className="shrink-0 h-12 bg-org-950 text-org-200 flex items-center gap-1 px-2 border-b border-white/5 overflow-x-auto [scrollbar-width:none]">
          <button
            onClick={() => go('home')}
            className={`shrink-0 flex items-center gap-2 h-9 px-3 rounded-lg text-sm ${view === 'home' ? 'bg-white/10 text-white' : 'hover:bg-white/5'}`}
            title="Genel bakış"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline font-semibold">Organize Yönetim</span>
          </button>
          <div className="w-px h-6 bg-white/10 mx-1 shrink-0" />
          {PROJECTS.map((p) => (
            <button
              key={p.id}
              onClick={() => go(p.id)}
              title={p.name}
              aria-label={p.name}
              className={`shrink-0 flex items-center gap-2 h-9 px-2.5 rounded-lg text-sm transition-colors ${
                view === p.id ? 'bg-white text-org-900 font-medium' : 'hover:bg-white/5'
              }`}
            >
              <img src={p.logo} alt="" className="w-5 h-5 rounded object-contain bg-white" />
              <span className={`whitespace-nowrap ${view === p.id ? '' : 'hidden sm:inline'}`}>{p.short}</span>
            </button>
          ))}
          <button onClick={doSignOut} className="ml-auto shrink-0 flex items-center gap-2 h-9 px-3 rounded-lg text-sm hover:bg-white/5" title="Tüm projelerden çık">
            <LogOut className="w-4 h-4" />
            <span className="hidden md:inline">Çıkış</span>
          </button>
        </header>

        {/* Modül çerçevesi: transform, modüllerin "fixed" öğelerini (menü, pencere, bildirim) bu alana hapseder */}
        <div className="relative flex-1 min-h-0">
          {mounted.has('home') && (
            <div className="module-frame" hidden={view !== 'home'}>
              <Home />
            </div>
          )}
          {PROJECTS.map((p) => {
            if (!mounted.has(p.id)) return null;
            const Module = MODULES[p.id];
            return (
              <div key={p.id} className="module-frame" hidden={view !== p.id}>
                <Suspense fallback={<div className="h-full flex items-center justify-center text-sm text-org-400">Yükleniyor...</div>}>
                  <Module />
                </Suspense>
              </div>
            );
          })}
        </div>
      </div>
    </ShellCtx.Provider>
  );
}
