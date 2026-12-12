import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import logo from '../../assets/fb-logo.png';
import { Btn, Card, Field, inputCls } from './ui';
import Live from './Live';
import { Campaigns, Documents, InvestRequests, Payments, Rounds, Settings, Slides, UsersPage, VipRequests } from './pages';

const PAGES = [
  { id: 'live', label: 'Canlı takip', C: Live },
  { id: 'slides', label: 'Slider', C: Slides },
  { id: 'campaigns', label: 'Kampanya', C: Campaigns },
  { id: 'users', label: 'Kullanıcılar', C: UsersPage },
  { id: 'docs', label: 'Kurye belgeleri', C: Documents },
  { id: 'vip', label: 'VIP talepleri', C: VipRequests },
  { id: 'invest', label: 'Yatırım talepleri', C: InvestRequests },
  { id: 'rounds', label: 'Fırsatlar', C: Rounds },
  { id: 'payments', label: 'Ödemeler', C: Payments },
  { id: 'settings', label: 'Ayarlar', C: Settings }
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
        <img src={logo} alt="" className="w-16 h-16 mx-auto object-contain" />
        <h1 className="text-center text-lg font-bold text-slate-900">FastBird yönetim girişi</h1>
        <Field label="E-posta">
          <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Şifre">
          <input className={inputCls} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-orange-500 text-white font-semibold disabled:opacity-50">
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </Card>
    </form>
  );
}

export default function FastBirdApp() {
  const [gate, setGate] = useState<Gate>('loading');
  const [message, setMessage] = useState('');
  const [page, setPage] = useState<(typeof PAGES)[number]['id']>('live');

  const check = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setGate('signed_out');
    const { data: p, error } = await supabase.from('profiles').select('user_type').eq('id', data.session.user.id).maybeSingle();
    if (error) {
      setMessage(error.message);
      return setGate('error');
    }
    setMessage(data.session.user.email ?? '');
    setGate(p?.user_type === 'admin' ? 'ready' : 'not_admin');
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
    <div className="min-h-full bg-slate-50 p-3 md:p-6">
      {gate === 'loading' && <Loader2 className="w-6 h-6 animate-spin mx-auto mt-10 text-slate-400" />}
      {gate === 'signed_out' && <Login />}
      {(gate === 'not_admin' || gate === 'error') && (
        <div className="max-w-sm mx-auto mt-10">
          <Card>
            <p className="font-semibold text-slate-900">{gate === 'not_admin' ? 'Bu hesap FastBird yöneticisi değil' : 'Veriler okunamadı'}</p>
            <p className="text-sm text-slate-600 break-words">{message}</p>
            <div className="flex gap-2">
              <Btn onClick={check}>Tekrar dene</Btn>
              <Btn tone="plain" onClick={() => supabase.auth.signOut()}>
                Çıkış
              </Btn>
            </div>
          </Card>
        </div>
      )}
      {gate === 'ready' && (
        <div className="max-w-5xl mx-auto space-y-4">
          <nav className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {PAGES.map((p) => (
              <button
                key={p.id}
                onClick={() => setPage(p.id)}
                className={`shrink-0 px-3.5 py-2 rounded-full text-sm font-semibold border ${
                  page === p.id ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </nav>
          <Current />
        </div>
      )}
    </div>
  );
}
