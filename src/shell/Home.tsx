import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { PROJECTS, type ProjectId } from './projects';
import { useShell } from './ShellContext';
import { supabase as wty } from '../modules/willtoyou/lib/supabase';
import { supabase as yk } from '../modules/yariskazan/lib/supabase';
import { supabase as cs } from '../modules/cekilislesat/lib/supabase';
import { supabase as fb } from '../modules/fastbird/lib/supabase';
import { supabase as bl } from '../modules/benimlesin/lib/supabase';
import { supabase as im } from '../modules/influencer/lib/supabase';

type Status = 'loading' | 'signed_out' | 'needs_code' | 'not_admin' | 'ready' | 'error' | 'web';
interface Card {
  status: Status;
  email?: string;
  todo: { label: string; value: number | string; warn?: boolean }[];
  error?: string;
}

const headCount = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
};

async function loadWty(): Promise<Card> {
  const { data } = await wty.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: who, error } = await wty.rpc('admin_whoami');
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if ((who as { role?: string } | null)?.role !== 'admin') return { status: 'not_admin', email, todo: [] };
  const { data: s, error: e2 } = await wty.rpc('admin_stats');
  if (e2) return { status: 'error', email, todo: [], error: e2.message };
  const st = s as { users_total: number; users_new_7d: number; warned_users: number; deliveries: Record<string, number> };
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Kullanıcı', value: st.users_total.toLocaleString('tr-TR') },
      { label: 'Son 7 gün yeni', value: st.users_new_7d.toLocaleString('tr-TR') },
      { label: 'Uyarıdaki kullanıcı', value: st.warned_users, warn: st.warned_users > 0 },
      { label: 'Başarısız teslimat', value: st.deliveries?.failed ?? 0, warn: (st.deliveries?.failed ?? 0) > 0 }
    ]
  };
}

async function loadYk(): Promise<Card> {
  const { data } = await yk.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: p, error } = await yk.from('profiles').select('is_admin').eq('id', data.session.user.id).maybeSingle();
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if (!p?.is_admin) return { status: 'not_admin', email, todo: [] };
  const c = (t: string) => yk.from(t).select('*', { count: 'exact', head: true });
  const [users, subs, payouts, settings] = await Promise.all([
    headCount(c('profiles')),
    headCount(c('task_submissions').eq('status', 'pending')),
    headCount(c('payouts').neq('status', 'paid')),
    yk.from('settings').select('is_live').eq('id', 1).maybeSingle()
  ]);
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Yayın', value: settings.data?.is_live ? 'CANLI' : 'Kapalı', warn: !!settings.data?.is_live },
      { label: 'Kullanıcı', value: users.toLocaleString('tr-TR') },
      { label: 'Onay bekleyen görev', value: subs, warn: subs > 0 },
      { label: 'Bekleyen ödül ödemesi', value: payouts, warn: payouts > 0 }
    ]
  };
}

async function loadCs(): Promise<Card> {
  const { data } = await cs.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: p, error } = await cs.from('profiles').select('role, is_active').eq('id', data.session.user.id).maybeSingle();
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if (p?.role !== 'admin' || !p.is_active) return { status: 'not_admin', email, todo: [] };
  const c = (t: string) => cs.from(t).select('id', { count: 'exact', head: true });
  const [users, pending, ready, payouts] = await Promise.all([
    headCount(c('profiles')),
    headCount(c('listings').eq('status', 'pending')),
    headCount(c('listings').eq('status', 'sold_out')),
    headCount(cs.from('payouts').select('listing_id', { count: 'exact', head: true }).eq('status', 'pending')).catch(() => 0)
  ]);
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Kullanıcı', value: users.toLocaleString('tr-TR') },
      { label: 'Onay bekleyen ilan', value: pending, warn: pending > 0 },
      { label: 'Çekilişe hazır', value: ready, warn: ready > 0 },
      { label: 'Bekleyen satıcı ödemesi', value: payouts, warn: payouts > 0 }
    ]
  };
}

async function loadFb(): Promise<Card> {
  const { data } = await fb.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: p, error } = await fb.from('profiles').select('user_type').eq('id', data.session.user.id).maybeSingle();
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if (p?.user_type !== 'admin') return { status: 'not_admin', email, todo: [] };
  const c = (t: string) => fb.from(t).select('id', { count: 'exact', head: true });
  const [users, docs, vip, invest] = await Promise.all([
    headCount(c('profiles')),
    headCount(c('courier_documents').in('status', ['uploaded', 'ai_ok', 'ai_flagged', 'ai_error'])),
    headCount(c('vip_requests').eq('status', 'paid')),
    headCount(c('investment_requests').eq('status', 'new'))
  ]);
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Kullanıcı', value: users.toLocaleString('tr-TR') },
      { label: 'Onay bekleyen belge', value: docs, warn: docs > 0 },
      { label: 'Kaparolu VIP talebi', value: vip, warn: vip > 0 },
      { label: 'Yeni yatırım talebi', value: invest, warn: invest > 0 }
    ]
  };
}

async function loadBl(): Promise<Card> {
  const { data } = await bl.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: p, error } = await bl.from('profiles').select('role').eq('id', data.session.user.id).maybeSingle();
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if (p?.role !== 'admin') return { status: 'not_admin', email, todo: [] };
  const [users, pending, live, refunds] = await Promise.all([
    headCount(bl.from('profiles').select('id', { count: 'exact', head: true })),
    headCount(bl.from('events').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
    headCount(bl.from('events').select('id', { count: 'exact', head: true }).eq('status', 'approved').gt('ends_at', new Date().toISOString())),
    headCount(bl.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'refund_failed'))
  ]);
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Kullanıcı', value: users.toLocaleString('tr-TR') },
      { label: 'Onay bekleyen ilan', value: pending, warn: pending > 0 },
      { label: 'Yayındaki etkinlik', value: live },
      { label: 'Tamamlanmayan iade', value: refunds, warn: refunds > 0 }
    ]
  };
}

async function loadIm(): Promise<Card> {
  const { data } = await im.auth.getSession();
  if (!data.session) return { status: 'signed_out', todo: [] };
  const email = data.session.user.email ?? '';
  const { data: p, error } = await im.from('profiles').select('role').eq('id', data.session.user.id).maybeSingle();
  if (error) return { status: 'error', email, todo: [], error: error.message };
  if (p?.role !== 'admin' && p?.role !== 'staff') return { status: 'not_admin', email, todo: [] };
  const [users, training, ads, refs] = await Promise.all([
    headCount(im.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'user')),
    headCount(im.from('training_applications').select('id', { count: 'exact', head: true }).eq('status', 'new')),
    headCount(im.from('ad_requests').select('id', { count: 'exact', head: true }).eq('status', 'new')),
    headCount(im.from('referrals').select('id', { count: 'exact', head: true }).eq('app', 'influencer'))
  ]);
  return {
    status: 'ready',
    email,
    todo: [
      { label: 'Influencer', value: users.toLocaleString('tr-TR') },
      { label: 'Yeni eğitim başvurusu', value: training, warn: training > 0 },
      { label: 'Yeni reklam talebi', value: ads, warn: ads > 0 },
      { label: 'Davetle gelen', value: refs }
    ]
  };
}

const loadAd = async (): Promise<Card> => ({ status: 'web', todo: [] });

const LOADERS: Record<ProjectId, () => Promise<Card>> = { wty: loadWty, yk: loadYk, cs: loadCs, fb: loadFb, bl: loadBl, im: loadIm, ad: loadAd };

const STATUS_TEXT: Record<Status, string> = {
  loading: 'Yükleniyor...',
  signed_out: 'Oturum açık değil — açmak için dokunun',
  needs_code: 'E-posta doğrulama kodu bekleniyor',
  not_admin: 'Bu hesap bu projede yönetici değil',
  ready: 'Oturum açık',
  error: 'Veriler okunamadı',
  web: 'Web paneli — kendi girişiyle açılır'
};

export default function Home() {
  const { go } = useShell();
  const [cards, setCards] = useState<Record<ProjectId, Card>>({
    wty: { status: 'loading', todo: [] },
    yk: { status: 'loading', todo: [] },
    cs: { status: 'loading', todo: [] },
    fb: { status: 'loading', todo: [] },
    bl: { status: 'loading', todo: [] },
    im: { status: 'loading', todo: [] },
    ad: { status: 'loading', todo: [] }
  });

  const load = useCallback(() => {
    (Object.keys(LOADERS) as ProjectId[]).forEach((id) => {
      setCards((c) => ({ ...c, [id]: { status: 'loading', todo: [] } }));
      LOADERS[id]()
        .catch((e: Error) => ({ status: 'error' as const, todo: [], error: e.message }))
        .then((card) => setCards((c) => ({ ...c, [id]: card })));
    });
  }, []);

  useEffect(load, [load]);

  return (
    <div className="min-h-full bg-org-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-org-900">Genel bakış</h1>
            <p className="text-sm text-org-500 mt-1">Projelerin anlık durumu ve bekleyen işler</p>
          </div>
          <button onClick={load} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-org-200 text-sm text-org-700 hover:bg-org-100">
            <RefreshCw className="w-4 h-4" /> Yenile
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
          {PROJECTS.map((p) => {
            const c = cards[p.id];
            return (
              <button
                key={p.id}
                onClick={() => go(p.id)}
                className="text-left bg-white rounded-2xl border border-org-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
              >
                <div className="h-1.5" style={{ background: p.accent }} />
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <img src={p.logo} alt="" className="w-11 h-11 rounded-xl object-contain bg-org-50 border border-org-100" />
                    <div className="min-w-0">
                      <p className="font-semibold text-org-900">{p.name}</p>
                      <p className="text-xs text-org-500 truncate">{p.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        c.status === 'ready' || c.status === 'web' ? 'bg-emerald-500' : c.status === 'loading' ? 'bg-org-200' : c.status === 'needs_code' ? 'bg-amber-500' : 'bg-red-500'
                      }`}
                    />
                    <span className="text-org-500 truncate">
                      {STATUS_TEXT[c.status]}
                      {c.email ? ` · ${c.email}` : ''}
                    </span>
                  </div>
                  {c.error && <p className="text-xs text-red-600 break-words">{c.error}</p>}
                  {c.todo.length > 0 && (
                    <dl className="grid grid-cols-2 gap-2">
                      {c.todo.map((t) => (
                        <div key={t.label} className={`rounded-lg p-2.5 ${t.warn ? 'bg-amber-50' : 'bg-org-50'}`}>
                          <dt className="text-[11px] text-org-500">{t.label}</dt>
                          <dd className={`text-lg font-semibold ${t.warn ? 'text-amber-700' : 'text-org-900'}`}>{t.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <span className="mt-auto flex items-center gap-1 text-sm font-medium" style={{ color: p.accent }}>
                    Paneli aç <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
