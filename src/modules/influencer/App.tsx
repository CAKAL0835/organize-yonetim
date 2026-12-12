// Influencer Manager yönetim uygulaması.
// Kaynak: Influencer Manager/admin-panel/src. Organize Yönetim'e scripts/sync-admin.cjs ile kopyalanır.
import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import { LOGO } from './lib/brand';
import { Btn, Card, Field, RoleCtx, inputCls, type AdminRole } from './ui';
import { AdRequests, Dashboard, Influencers, Notifications, Offers, Referrals, Slides, TrainingApps } from './pages';

const PAGES = [
  { id: 'dashboard', label: 'Genel bakış', C: Dashboard },
  { id: 'influencers', label: "Influencer'lar", C: Influencers },
  { id: 'notifications', label: 'Bildirimler', C: Notifications },
  { id: 'slides', label: 'Slider', C: Slides },
  { id: 'offers', label: 'Teklifler', C: Offers },
  { id: 'training', label: 'Eğitim başvuruları', C: TrainingApps },
  { id: 'ads', label: 'Reklam talepleri', C: AdRequests },
  { id: 'referrals', label: 'Referanslar', C: Referrals }
] as const;

type Gate = 'loading' | 'signed_out' | 'not_admin' | 'ready' | 'error';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(error.message === 'Invalid login credentials' ? 'E-posta veya şifre hatalı' : error.message);
  };
  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-10">
      <Card>
        <img src={LOGO} alt="" className="w-16 h-16 mx-auto rounded-2xl object-cover" />
        <h1 className="text-center text-lg font-bold text-slate-900">Influencer Manager yönetim girişi</h1>
        <Field label="E-posta">
          <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Şifre">
          <input className={inputCls} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-pink-600 text-white font-semibold disabled:opacity-50">
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </Card>
    </form>
  );
}

export default function InfluencerAdminApp() {
  const [gate, setGate] = useState<Gate>('loading');
  const [role, setRole] = useState<AdminRole>('staff');
  const [message, setMessage] = useState('');
  const [page, setPage] = useState<(typeof PAGES)[number]['id']>('dashboard');

  const check = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setGate('signed_out');
    const { data: p, error } = await supabase.from('profiles').select('role, blocked').eq('id', data.session.user.id).maybeSingle();
    if (error) {
      setMessage(error.message);
      return setGate('error');
    }
    setMessage(data.session.user.email ?? '');
    // Asıl yetki denetimi veritabanındadır (RLS); burası yalnızca ekranı gizler
    if (p && !p.blocked && (p.role === 'admin' || p.role === 'staff')) {
      setRole(p.role);
      setGate('ready');
    } else setGate('not_admin');
  }, []);

  useEffect(() => {
    check();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(check, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [check]);

  const Current = PAGES.find((p) => p.id === page)!.C;

  return (
    <RoleCtx.Provider value={role}>
      <div className="min-h-full bg-slate-50 p-3 md:p-6">
        {gate === 'loading' && <Loader2 className="w-6 h-6 animate-spin mx-auto mt-10 text-slate-400" />}
        {gate === 'signed_out' && <Login />}
        {(gate === 'not_admin' || gate === 'error') && (
          <div className="max-w-sm mx-auto mt-10">
            <Card>
              <p className="font-semibold text-slate-900">{gate === 'not_admin' ? 'Bu hesap Influencer Manager ekibinde değil' : 'Veriler okunamadı'}</p>
              <p className="text-sm text-slate-600 break-words">{message}</p>
              <div className="flex gap-2">
                <Btn onClick={check}>Tekrar dene</Btn>
                <Btn tone="plain" onClick={() => supabase.auth.signOut()}>Çıkış</Btn>
              </div>
            </Card>
          </div>
        )}
        {gate === 'ready' && (
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="flex items-center gap-3">
              <img src={LOGO} alt="" className="w-9 h-9 rounded-xl object-cover" />
              <div className="mr-auto min-w-0">
                <p className="font-bold text-slate-900 leading-tight">Influencer Manager</p>
                <p className="text-xs text-slate-500 truncate">{message} · {role === 'admin' ? 'Yönetici' : 'Ekip (salt görüntüleme + başvuru durumu)'}</p>
              </div>
              <Btn tone="plain" onClick={() => supabase.auth.signOut()}>Çıkış</Btn>
            </div>
            <nav className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {PAGES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPage(p.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-full text-sm font-semibold border ${
                    page === p.id ? 'bg-[#0A0F33] border-[#0A0F33] text-white' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </nav>
            <Current key={page} />
          </div>
        )}
      </div>
    </RoleCtx.Provider>
  );
}
