// Influencer Manager yönetim sayfaları.
// Kaynak: Influencer Manager/admin-panel/src. Organize Yönetim'e scripts/sync-admin.cjs ile kopyalanır.
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Send, Trash2, Upload } from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  Badge, Btn, Card, Field, GENDER_LABELS, LANGUAGE_LABELS, PLATFORM_LABELS, Page, compact, inputCls, must, num, run, useIsAdmin, useRows, when
} from './ui';

const grid = 'grid gap-3 lg:grid-cols-2';

// ---------------------------------------------------------------- Genel bakış
export function Dashboard() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const head = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
    Promise.all([
      head(supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'user')),
      head(supabase.from('training_applications').select('id', { count: 'exact', head: true }).eq('status', 'new')),
      head(supabase.from('ad_requests').select('id', { count: 'exact', head: true }).eq('status', 'new')),
      head(supabase.from('referrals').select('id', { count: 'exact', head: true }).eq('app', 'influencer')),
      head(supabase.from('offers').select('id', { count: 'exact', head: true }).eq('active', true)),
      head(supabase.from('offer_participations').select('offer_id', { count: 'exact', head: true }))
    ]).then(([users, training, ads, refs, offers, joins]) => setStats({ users, training, ads, refs, offers, joins }));
  }, []);
  const items = [
    ['users', 'Influencer'],
    ['training', 'Yeni eğitim başvurusu'],
    ['ads', 'Yeni reklam talebi'],
    ['refs', 'Davetle gelen'],
    ['offers', 'Aktif teklif'],
    ['joins', 'Teklife katılım']
  ];
  return (
    <Page title="Genel bakış">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {items.map(([k, label]) => (
          <Card key={k}>
            <p className="text-3xl font-bold text-[#0A0F33]">{stats ? num(stats[k]) : '…'}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------- Influencer listesi
interface Influencer {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  city: string | null;
  gender: string | null;
  birth_year: number | null;
  language: string;
  role: string;
  blocked: boolean;
  created_at: string;
  total_followers: number;
  socials: { platform: string; handle: string; followers: number }[];
  referral_count: number;
}

const emptyFilters = { q: '', country: '', city: '', gender: '', platform: '', min: '' };

export function Influencers() {
  const isAdmin = useIsAdmin();
  const [f, setF] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const state = useRows<Influencer>(() => {
    let q = supabase.from('influencer_overview').select('*').order('total_followers', { ascending: false }).limit(300);
    const s = applied.q.trim().replace(/[,()%]/g, '');
    if (s) q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
    if (applied.country) q = q.eq('country', applied.country.toUpperCase());
    if (applied.city) q = q.ilike('city', applied.city);
    if (applied.gender) q = q.eq('gender', applied.gender);
    if (applied.min) q = q.gte('total_followers', Number(applied.min));
    if (applied.platform) q = q.filter('socials', 'cs', JSON.stringify([{ platform: applied.platform }]));
    return q;
  }, [applied]);
  const [message, setMessage] = useState<Influencer | null>(null);

  const setRole = (u: Influencer, role: string) =>
    run(async () => {
      const { error } = await supabase.rpc('admin_set_role', { p_user: u.id, p_role: role });
      if (error) throw error;
      await state.reload();
    });
  const toggleBlock = (u: Influencer) =>
    run(async () => {
      if (!window.confirm(u.blocked ? 'Engel kaldırılsın mı?' : `${u.full_name || u.email} engellensin mi?`)) return;
      const { error } = await supabase.rpc('admin_set_blocked', { p_user: u.id, p_blocked: !u.blocked });
      if (error) throw error;
      await state.reload();
    });

  return (
    <Page title="Influencer'lar" hint="Liste yalnızca yetkili ekibe açıktır." state={state}>
      <Card>
        <form
          className="grid gap-2 grid-cols-2 md:grid-cols-6"
          onSubmit={(e) => {
            e.preventDefault();
            setApplied(f);
          }}
        >
          <input className={`${inputCls} col-span-2`} placeholder="Ad, e-posta, telefon" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <input className={inputCls} placeholder="Ülke (TR)" maxLength={2} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />
          <input className={inputCls} placeholder="Şehir" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          <select className={inputCls} value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}>
            <option value="">Cinsiyet</option>
            {Object.entries(GENDER_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>
            <option value="">Platform</option>
            {Object.entries(PLATFORM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className={`${inputCls} col-span-2 md:col-span-2`} inputMode="numeric" placeholder="En az toplam takipçi" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value.replace(/\D/g, '') })} />
          <div className="col-span-2 md:col-span-4 flex gap-2 justify-end">
            <Btn tone="plain" onClick={() => { setF(emptyFilters); setApplied(emptyFilters); }}>Temizle</Btn>
            <Btn tone="navy" type="submit">Filtrele</Btn>
          </div>
        </form>
      </Card>
      {state.rows && <p className="text-sm text-slate-500">{num(state.rows.length)} kişi{state.rows.length === 300 ? ' (ilk 300)' : ''}</p>}
      <div className={grid}>
        {state.rows?.map((u) => (
          <Card key={u.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{u.full_name || '—'}</p>
                <p className="text-sm text-slate-500 truncate">{u.email} · {u.phone || 'telefon yok'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-lg font-bold text-pink-600">{compact(u.total_followers)}</p>
                <p className="text-[11px] text-slate-500">toplam takipçi</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[u.country, u.city].filter(Boolean).length > 0 && <Badge>{[u.country, u.city].filter(Boolean).join(' / ')}</Badge>}
              {u.gender && <Badge>{GENDER_LABELS[u.gender]}</Badge>}
              {u.birth_year && <Badge>{new Date().getFullYear() - u.birth_year} yaş</Badge>}
              <Badge>{LANGUAGE_LABELS[u.language] ?? u.language}</Badge>
              {u.referral_count > 0 && <Badge tone="pink">{u.referral_count} davet</Badge>}
              {u.role !== 'user' && <Badge tone="amber">{u.role === 'admin' ? 'Yönetici' : 'Ekip'}</Badge>}
              {u.blocked && <Badge tone="red">Engelli</Badge>}
            </div>
            {u.socials.length > 0 ? (
              <ul className="text-sm divide-y divide-slate-100">
                {u.socials.map((s, i) => (
                  <li key={i} className="flex justify-between py-1.5 gap-2">
                    <span className="truncate"><b>{PLATFORM_LABELS[s.platform] ?? s.platform}</b> @{s.handle}</span>
                    <span className="text-slate-600">{num(s.followers)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Sosyal hesap eklenmemiş.</p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400 mr-auto">Kayıt: {when(u.created_at)}</span>
              {isAdmin && (
                <>
                  <Btn tone="plain" onClick={() => setMessage(u)}><Send className="w-4 h-4" /> Mesaj</Btn>
                  <select className="px-2 py-2 rounded-xl border border-slate-200 text-sm" value={u.role} onChange={(e) => setRole(u, e.target.value)} aria-label="Rol">
                    <option value="user">Influencer</option>
                    <option value="staff">Ekip</option>
                    <option value="admin">Yönetici</option>
                  </select>
                  <Btn tone={u.blocked ? 'plain' : 'danger'} onClick={() => toggleBlock(u)}>{u.blocked ? 'Engeli kaldır' : 'Engelle'}</Btn>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
      {message && <DirectMessage user={message} onClose={() => setMessage(null)} />}
    </Page>
  );
}

function DirectMessage({ user, onClose }: { user: Influencer; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const send = () =>
    run(async () => {
      setBusy(true);
      try {
        const { error } = await supabase.rpc('admin_send_notification', { p_title: title, p_body: body, p_link: link || null, p_filters: {}, p_user: user.id });
        if (error) throw error;
        window.alert('Gönderildi.');
        onClose();
      } finally {
        setBusy(false);
      }
    });
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <p className="font-bold text-slate-900">{user.full_name || user.email} kişisine mesaj</p>
          <Field label="Başlık"><input className={inputCls} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Mesaj"><textarea className={`${inputCls} min-h-[120px]`} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Field label="Bağlantı (isteğe bağlı: https://… ya da /profile)"><input className={inputCls} value={link} onChange={(e) => setLink(e.target.value)} /></Field>
          <div className="flex justify-end gap-2">
            <Btn tone="plain" onClick={onClose}>Vazgeç</Btn>
            <Btn disabled={busy || !title.trim() || !body.trim()} onClick={send}><Send className="w-4 h-4" /> Gönder</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Bildirim merkezi
interface NotificationRow { id: string; title: string; body: string; link: string | null; audience: string; filters: Record<string, string>; recipient_count: number; created_at: string }
const AUDIENCE: Record<string, string> = { all: 'Herkese', filtered: 'Filtreli', single: 'Tek kişi', system: 'Sistem' };

export function Notifications() {
  const isAdmin = useIsAdmin();
  const history = useRows<NotificationRow>(() => supabase.from('notifications').select('*').neq('audience', 'system').order('created_at', { ascending: false }).limit(100));
  const [mode, setMode] = useState<'all' | 'filtered' | 'single'>('all');
  const [filters, setFilters] = useState({ country: '', city: '', gender: '', language: '', platform: '', min_followers: '', max_followers: '' });
  const [target, setTarget] = useState('');
  const [msg, setMsg] = useState({ title: '', body: '', link: '' });
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const cleanFilters = () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));

  const preview = () =>
    run(async () => {
      const { data, error } = await supabase.rpc('admin_audience_count', { p_filters: mode === 'filtered' ? cleanFilters() : {} });
      if (error) throw error;
      setCount(data as number);
    });

  const send = () =>
    run(async () => {
      let userId: string | null = null;
      if (mode === 'single') {
        const { data } = await supabase.from('profiles').select('id, full_name').ilike('email', target.trim()).maybeSingle();
        if (!data) throw new Error('Bu e-postaya sahip kullanıcı bulunamadı.');
        userId = data.id;
      }
      const label = mode === 'single' ? target : mode === 'all' ? 'TÜM influencer\'lara' : 'filtreye uyan herkese';
      if (!window.confirm(`Bildirim ${label} gönderilsin mi?`)) return;
      setBusy(true);
      try {
        const { data, error } = await supabase.rpc('admin_send_notification', {
          p_title: msg.title, p_body: msg.body, p_link: msg.link || null, p_filters: mode === 'filtered' ? cleanFilters() : {}, p_user: userId
        });
        if (error) throw error;
        window.alert(`${num(data as number)} kişiye gönderildi.`);
        setMsg({ title: '', body: '', link: '' });
        setCount(null);
        await history.reload();
      } finally {
        setBusy(false);
      }
    });

  const fi = (k: keyof typeof filters, placeholder: string, numeric = false) => (
    <input className={inputCls} placeholder={placeholder} inputMode={numeric ? 'numeric' : undefined} value={filters[k]}
      onChange={(e) => { setCount(null); setFilters({ ...filters, [k]: numeric ? e.target.value.replace(/\D/g, '') : e.target.value }); }} />
  );

  return (
    <Page title="Bildirim merkezi" hint="Herkese, filtreyle ya da tek kişiye uygulama içi bildirim." state={history}>
      {isAdmin && (
        <Card>
          <div className="flex gap-2 flex-wrap">
            {(['all', 'filtered', 'single'] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setCount(null); }}
                className={`px-3.5 py-2 rounded-full text-sm font-semibold border ${mode === m ? 'bg-pink-600 border-pink-600 text-white' : 'bg-white border-slate-200 text-slate-700'}`}>
                {AUDIENCE[m]}
              </button>
            ))}
          </div>
          {mode === 'filtered' && (
            <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
              {fi('country', 'Ülke kodu (TR)')}
              {fi('city', 'Şehir')}
              <select className={inputCls} value={filters.gender} onChange={(e) => { setCount(null); setFilters({ ...filters, gender: e.target.value }); }}>
                <option value="">Cinsiyet (hepsi)</option>
                {Object.entries(GENDER_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select className={inputCls} value={filters.language} onChange={(e) => { setCount(null); setFilters({ ...filters, language: e.target.value }); }}>
                <option value="">Dil (hepsi)</option>
                {Object.entries(LANGUAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select className={inputCls} value={filters.platform} onChange={(e) => { setCount(null); setFilters({ ...filters, platform: e.target.value }); }}>
                <option value="">Platform (hepsi)</option>
                {Object.entries(PLATFORM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {fi('min_followers', 'En az takipçi', true)}
              {fi('max_followers', 'En çok takipçi', true)}
            </div>
          )}
          {mode === 'single' && (
            <Field label="Kullanıcının e-postası"><input className={inputCls} type="email" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          )}
          <Field label="Başlık"><input className={inputCls} maxLength={120} value={msg.title} onChange={(e) => setMsg({ ...msg, title: e.target.value })} /></Field>
          <Field label="Mesaj"><textarea className={`${inputCls} min-h-[110px]`} maxLength={2000} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} /></Field>
          <Field label="Bağlantı (isteğe bağlı: https://… ya da uygulama içi /invite, /profile)"><input className={inputCls} value={msg.link} onChange={(e) => setMsg({ ...msg, link: e.target.value })} /></Field>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {mode !== 'single' && (
              <>
                {count !== null && <span className="text-sm text-slate-600 mr-auto">Alıcı: <b>{num(count)}</b> kişi</span>}
                <Btn tone="plain" onClick={preview}>Alıcı sayısını gör</Btn>
              </>
            )}
            <Btn disabled={busy || !msg.title.trim() || !msg.body.trim() || (mode === 'single' && !target.trim())} onClick={send}>
              <Send className="w-4 h-4" /> Gönder
            </Btn>
          </div>
        </Card>
      )}
      <div className="space-y-2">
        {history.rows?.map((n) => (
          <Card key={n.id}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-slate-900 mr-auto">{n.title}</p>
              <Badge tone="pink">{AUDIENCE[n.audience]}</Badge>
              <Badge>{num(n.recipient_count)} alıcı</Badge>
            </div>
            <p className="text-sm text-slate-600 whitespace-pre-line">{n.body}</p>
            <p className="text-xs text-slate-400">
              {when(n.created_at)}
              {n.audience === 'filtered' && ` · ${Object.entries(n.filters).map(([k, v]) => `${k}: ${v}`).join(', ')}`}
              {n.link && ` · ${n.link}`}
            </p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------- Slider
interface Slide { id: string; title: string | null; subtitle: string | null; image_url: string; link: string | null; sort: number; active: boolean; starts_at: string | null; ends_at: string | null }

async function uploadImage(file: File) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Görsel en çok 5 MB olabilir.');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `slides/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('media').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

const toLocal = (v: string | null) => (v ? new Date(new Date(v).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export function Slides() {
  const isAdmin = useIsAdmin();
  const state = useRows<Slide>(() => supabase.from('slides').select('*').order('sort').order('created_at'));
  const [edit, setEdit] = useState<Partial<Slide> | null>(null);
  const activeCount = state.rows?.filter((s) => s.active).length ?? 0;

  const save = (s: Partial<Slide>) =>
    run(async () => {
      if (!s.image_url) throw new Error('Görsel gerekli.');
      const row = { title: s.title || null, subtitle: s.subtitle || null, image_url: s.image_url, link: s.link || null, active: s.active ?? true, starts_at: s.starts_at ?? null, ends_at: s.ends_at ?? null };
      const { error } = s.id
        ? await supabase.from('slides').update(row).eq('id', s.id)
        : await supabase.from('slides').insert({ ...row, sort: (state.rows?.length ?? 0) * 10 });
      if (error) throw new Error(error.message.includes('SLIDES_LIMIT') ? 'En çok 10 aktif slider öğesi olabilir.' : error.message);
      setEdit(null);
      await state.reload();
    });

  const move = (i: number, dir: -1 | 1) =>
    run(async () => {
      const rows = [...(state.rows ?? [])];
      const j = i + dir;
      if (j < 0 || j >= rows.length) return;
      [rows[i], rows[j]] = [rows[j], rows[i]];
      await Promise.all(rows.map((r, k) => supabase.from('slides').update({ sort: k * 10 }).eq('id', r.id)));
      await state.reload();
    });

  const remove = (s: Slide) =>
    run(async () => {
      if (!window.confirm('Bu slider öğesi silinsin mi?')) return;
      await must(supabase.from('slides').delete().eq('id', s.id).select('id'));
      await state.reload();
    });

  return (
    <Page title="Slider" hint={`Ana ekranda 5 saniyede bir döner. Aktif: ${activeCount}/10`} state={state}
      actions={isAdmin && <Btn onClick={() => setEdit({ active: activeCount < 10 })}><Plus className="w-4 h-4" /> Yeni</Btn>}>
      {edit && <SlideForm value={edit} onCancel={() => setEdit(null)} onSave={save} />}
      <div className={grid}>
        {state.rows?.map((s, i) => (
          <Card key={s.id}>
            <img src={s.image_url} alt="" className="w-full aspect-[16/9] object-cover rounded-xl bg-slate-100" />
            <div className="flex items-start gap-2">
              <div className="min-w-0 mr-auto">
                <p className="font-semibold text-slate-900 truncate">{s.title || '(başlıksız)'}</p>
                {s.subtitle && <p className="text-sm text-slate-500 truncate">{s.subtitle}</p>}
                {s.link && <p className="text-xs text-pink-600 truncate">{s.link}</p>}
                {(s.starts_at || s.ends_at) && <p className="text-xs text-slate-400">{when(s.starts_at)} → {when(s.ends_at)}</p>}
              </div>
              <Badge tone={s.active ? 'green' : 'slate'}>{s.active ? 'Yayında' : 'Kapalı'}</Badge>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                <Btn tone="plain" aria-label="Yukarı" onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></Btn>
                <Btn tone="plain" aria-label="Aşağı" onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></Btn>
                <Btn tone="plain" className="ml-auto" onClick={() => setEdit(s)}>Düzenle</Btn>
                <Btn tone="danger" aria-label="Sil" onClick={() => remove(s)}><Trash2 className="w-4 h-4" /></Btn>
              </div>
            )}
          </Card>
        ))}
      </div>
    </Page>
  );
}

function SlideForm({ value, onCancel, onSave }: { value: Partial<Slide>; onCancel: () => void; onSave: (s: Partial<Slide>) => void }) {
  const [s, setS] = useState(value);
  const [uploading, setUploading] = useState(false);
  const upload = (file?: File) =>
    file &&
    run(async () => {
      setUploading(true);
      try {
        setS({ ...s, image_url: await uploadImage(file) });
      } finally {
        setUploading(false);
      }
    });
  return (
    <Card className="border-pink-300">
      <p className="font-bold text-slate-900">{s.id ? 'Slider öğesini düzenle' : 'Yeni slider öğesi'}</p>
      {s.image_url && <img src={s.image_url} alt="" className="w-full max-w-md aspect-[16/9] object-cover rounded-xl" />}
      <div className="flex flex-wrap gap-2 items-center">
        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold bg-white border border-slate-200 cursor-pointer">
          <Upload className="w-4 h-4" /> {uploading ? 'Yükleniyor…' : 'Görsel yükle (16:9)'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <span className="text-xs text-slate-400">ya da adres:</span>
        <input className={`${inputCls} flex-1 min-w-[200px]`} placeholder="https://…" value={s.image_url ?? ''} onChange={(e) => setS({ ...s, image_url: e.target.value })} />
      </div>
      <div className={grid}>
        <Field label="Başlık"><input className={inputCls} maxLength={120} value={s.title ?? ''} onChange={(e) => setS({ ...s, title: e.target.value })} /></Field>
        <Field label="Alt metin"><input className={inputCls} maxLength={240} value={s.subtitle ?? ''} onChange={(e) => setS({ ...s, subtitle: e.target.value })} /></Field>
        <Field label="Hedef bağlantı / reklam linki"><input className={inputCls} placeholder="https://… ya da /invite" value={s.link ?? ''} onChange={(e) => setS({ ...s, link: e.target.value })} /></Field>
        <Field label="Durum">
          <select className={inputCls} value={s.active === false ? '0' : '1'} onChange={(e) => setS({ ...s, active: e.target.value === '1' })}>
            <option value="1">Yayında</option>
            <option value="0">Kapalı</option>
          </select>
        </Field>
        <Field label="Başlangıç (isteğe bağlı)"><input type="datetime-local" className={inputCls} value={toLocal(s.starts_at ?? null)} onChange={(e) => setS({ ...s, starts_at: fromLocal(e.target.value) })} /></Field>
        <Field label="Bitiş (isteğe bağlı)"><input type="datetime-local" className={inputCls} value={toLocal(s.ends_at ?? null)} onChange={(e) => setS({ ...s, ends_at: fromLocal(e.target.value) })} /></Field>
      </div>
      <div className="flex justify-end gap-2">
        <Btn tone="plain" onClick={onCancel}>Vazgeç</Btn>
        <Btn disabled={uploading} onClick={() => onSave(s)}>Kaydet</Btn>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- Teklifler
interface Offer { id: string; project: string | null; title: string; description: string; terms: string; reward: string | null; link: string | null; image_url: string | null; active: boolean; sort: number; ends_at: string | null; created_at: string }
interface Participant { user_id: string; status: string; created_at: string; profiles: { full_name: string; email: string | null; phone: string | null } | null }
const PART_STATUS: Record<string, string> = { joined: 'Katıldı', approved: 'Onaylandı', completed: 'Tamamlandı', cancelled: 'İptal' };

export function Offers() {
  const isAdmin = useIsAdmin();
  const state = useRows<Offer>(() => supabase.from('offers').select('*').order('active', { ascending: false }).order('sort').order('created_at', { ascending: false }));
  const stats = useRows<{ id: string; participants: number }>(() => supabase.from('offer_stats').select('*'));
  const [edit, setEdit] = useState<Partial<Offer> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const counts = Object.fromEntries((stats.rows ?? []).map((s) => [s.id, s.participants]));

  const save = (o: Partial<Offer>) =>
    run(async () => {
      if (!o.title?.trim()) throw new Error('Başlık gerekli.');
      const row = {
        project: o.project || null, title: o.title.trim(), description: o.description ?? '', terms: o.terms ?? '', reward: o.reward || null,
        link: o.link || null, image_url: o.image_url || null, active: o.active ?? true, sort: o.sort ?? 0, ends_at: o.ends_at ?? null
      };
      const { error } = o.id ? await supabase.from('offers').update(row).eq('id', o.id) : await supabase.from('offers').insert(row);
      if (error) throw error;
      setEdit(null);
      await state.reload();
    });

  return (
    <Page title="Teklifler" hint="Ana ekrandaki teklif alanı ve “Kabul et / Katıl” kayıtları." state={state}
      actions={isAdmin && <Btn onClick={() => setEdit({ active: true, sort: 0 })}><Plus className="w-4 h-4" /> Yeni teklif</Btn>}>
      {edit && <OfferForm value={edit} onCancel={() => setEdit(null)} onSave={save} />}
      <div className="space-y-3">
        {state.rows?.map((o) => (
          <Card key={o.id}>
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 mr-auto">
                {o.project && <p className="text-xs font-bold uppercase text-pink-600">{o.project}</p>}
                <p className="font-semibold text-slate-900">{o.title}</p>
                {o.reward && <p className="text-sm text-slate-600">Ödül: {o.reward}</p>}
                {o.ends_at && <p className="text-xs text-slate-400">Bitiş: {when(o.ends_at)}</p>}
              </div>
              <Badge tone={o.active ? 'green' : 'slate'}>{o.active ? 'Yayında' : 'Kapalı'}</Badge>
              <Badge tone="pink">{num(counts[o.id])} katılımcı</Badge>
            </div>
            <div className="flex gap-2">
              <Btn tone="plain" onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Katılımcıları gizle' : 'Katılımcılar'}</Btn>
              {isAdmin && <Btn tone="plain" onClick={() => setEdit(o)}>Düzenle</Btn>}
            </div>
            {open === o.id && <Participants offerId={o.id} />}
          </Card>
        ))}
      </div>
    </Page>
  );
}

function Participants({ offerId }: { offerId: string }) {
  const state = useRows<Participant>(() =>
    supabase.from('offer_participations').select('user_id, status, created_at, profiles(full_name, email, phone)').eq('offer_id', offerId).order('created_at', { ascending: false }) as unknown as PromiseLike<{ data: Participant[] | null; error: { message: string } | null }>
  );
  const setStatus = (p: Participant, status: string) =>
    run(async () => {
      await must(supabase.from('offer_participations').update({ status }).eq('offer_id', offerId).eq('user_id', p.user_id).select('user_id'));
      await state.reload();
    });
  if (!state.rows) return <p className="text-sm text-slate-400">Yükleniyor…</p>;
  if (!state.rows.length) return <p className="text-sm text-slate-400">Henüz katılan yok.</p>;
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {state.rows.map((p) => (
        <li key={p.user_id} className="flex flex-wrap items-center gap-2 py-2">
          <span className="mr-auto min-w-0">
            <b>{p.profiles?.full_name || '—'}</b> <span className="text-slate-500">{p.profiles?.email} {p.profiles?.phone}</span>
            <span className="block text-xs text-slate-400">{when(p.created_at)}</span>
          </span>
          <select className="px-2 py-1.5 rounded-lg border border-slate-200" value={p.status} onChange={(e) => setStatus(p, e.target.value)} aria-label="Durum">
            {Object.entries(PART_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </li>
      ))}
    </ul>
  );
}

function OfferForm({ value, onCancel, onSave }: { value: Partial<Offer>; onCancel: () => void; onSave: (o: Partial<Offer>) => void }) {
  const [o, setO] = useState(value);
  return (
    <Card className="border-pink-300">
      <p className="font-bold text-slate-900">{o.id ? 'Teklifi düzenle' : 'Yeni teklif'}</p>
      <div className={grid}>
        <Field label="Proje / reklam veren (ör. Acil Destek)"><input className={inputCls} maxLength={80} value={o.project ?? ''} onChange={(e) => setO({ ...o, project: e.target.value })} /></Field>
        <Field label="Başlık"><input className={inputCls} maxLength={140} value={o.title ?? ''} onChange={(e) => setO({ ...o, title: e.target.value })} /></Field>
        <Field label="Ödül / kazanç"><input className={inputCls} maxLength={140} placeholder="ör. Kayıt başına 20 TL" value={o.reward ?? ''} onChange={(e) => setO({ ...o, reward: e.target.value })} /></Field>
        <Field label="Bağlantı"><input className={inputCls} placeholder="https://…" value={o.link ?? ''} onChange={(e) => setO({ ...o, link: e.target.value })} /></Field>
        <Field label="Görsel adresi (isteğe bağlı)"><input className={inputCls} value={o.image_url ?? ''} onChange={(e) => setO({ ...o, image_url: e.target.value })} /></Field>
        <Field label="Bitiş (isteğe bağlı)"><input type="datetime-local" className={inputCls} value={toLocal(o.ends_at ?? null)} onChange={(e) => setO({ ...o, ends_at: fromLocal(e.target.value) })} /></Field>
        <Field label="Sıra (küçük önce)"><input className={inputCls} inputMode="numeric" value={String(o.sort ?? 0)} onChange={(e) => setO({ ...o, sort: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
        <Field label="Durum">
          <select className={inputCls} value={o.active === false ? '0' : '1'} onChange={(e) => setO({ ...o, active: e.target.value === '1' })}>
            <option value="1">Yayında</option>
            <option value="0">Kapalı</option>
          </select>
        </Field>
      </div>
      <Field label="Açıklama"><textarea className={`${inputCls} min-h-[90px]`} maxLength={2000} value={o.description ?? ''} onChange={(e) => setO({ ...o, description: e.target.value })} /></Field>
      <Field label="Şartlar ve detaylar"><textarea className={`${inputCls} min-h-[120px]`} maxLength={4000} value={o.terms ?? ''} onChange={(e) => setO({ ...o, terms: e.target.value })} /></Field>
      <div className="flex justify-end gap-2">
        <Btn tone="plain" onClick={onCancel}>Vazgeç</Btn>
        <Btn onClick={() => onSave(o)}>Kaydet</Btn>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- Eğitim başvuruları
interface TrainingRow {
  id: string; full_name: string; email: string; phone: string; age: number; country: string | null; city: string | null;
  available_times: string[]; socials: { platform: string; handle: string; followers: number }[]; note: string | null;
  status: string; admin_note: string | null; created_at: string;
}
const TR_STATUS: Record<string, [string, 'pink' | 'amber' | 'green' | 'red']> = {
  new: ['Yeni', 'pink'], contacted: ['Görüşüldü', 'amber'], accepted: ['Kabul edildi', 'green'], rejected: ['Reddedildi', 'red']
};
const TIMES: Record<string, string> = { morning: 'Sabah', afternoon: 'Öğleden sonra', evening: 'Akşam', night: 'Gece' };

export function TrainingApps() {
  const [status, setStatus] = useState('');
  const state = useRows<TrainingRow>(() => {
    let q = supabase.from('training_applications').select('*').order('created_at', { ascending: false }).limit(300);
    if (status) q = q.eq('status', status);
    return q;
  }, [status]);
  return (
    <Page title="Eğitim başvuruları" hint="“Influencer Eğitimi Al” formundan gelenler." state={state}
      actions={<StatusFilter value={status} onChange={setStatus} options={Object.fromEntries(Object.entries(TR_STATUS).map(([k, v]) => [k, v[0]]))} />}>
      <div className={grid}>
        {state.rows?.map((a) => (
          <Card key={a.id}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 mr-auto">
                <p className="font-semibold text-slate-900">{a.full_name} <span className="font-normal text-slate-500">· {a.age} yaş</span></p>
                <p className="text-sm text-slate-600 break-all"><a className="text-pink-600" href={`mailto:${a.email}`}>{a.email}</a> · <a href={`tel:${a.phone}`}>{a.phone}</a></p>
                <p className="text-xs text-slate-400">{[a.country, a.city].filter(Boolean).join(' / ') || '—'} · {when(a.created_at)}</p>
              </div>
              <Badge tone={TR_STATUS[a.status][1]}>{TR_STATUS[a.status][0]}</Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">{a.available_times.map((t) => <Badge key={t}>{TIMES[t] ?? t}</Badge>)}</div>
            {a.socials.length > 0 && (
              <p className="text-sm text-slate-700">{a.socials.map((s) => `${PLATFORM_LABELS[s.platform] ?? s.platform} @${s.handle} (${num(s.followers)})`).join(' · ')}</p>
            )}
            {a.note && <p className="text-sm text-slate-600 whitespace-pre-line bg-slate-50 rounded-xl p-3">{a.note}</p>}
            <StatusEditor table="training_applications" id={a.id} status={a.status} note={a.admin_note} options={TR_STATUS} onSaved={state.reload} />
          </Card>
        ))}
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------- Reklam talepleri
interface AdRow {
  id: string; requester_type: string; company_name: string | null; contact_name: string; email: string; phone: string; country: string | null;
  sector: string; campaign_type: string; budget: string | null; platforms: string[]; message: string; status: string; admin_note: string | null; created_at: string;
}
const AD_STATUS: Record<string, [string, 'pink' | 'amber' | 'green' | 'red' | 'slate']> = {
  new: ['Yeni', 'pink'], contacted: ['Görüşüldü', 'amber'], proposal_sent: ['Teklif gönderildi', 'slate'], won: ['Anlaşıldı', 'green'], lost: ['Olmadı', 'red']
};
const CAMPAIGN: Record<string, string> = { awareness: 'Marka bilinirliği', installs: 'Uygulama indirme', sales: 'Satış / dönüşüm', launch: 'Ürün lansmanı', event: 'Etkinlik tanıtımı', other: 'Diğer' };

export function AdRequests() {
  const [status, setStatus] = useState('');
  const state = useRows<AdRow>(() => {
    let q = supabase.from('ad_requests').select('*').order('created_at', { ascending: false }).limit(300);
    if (status) q = q.eq('status', status);
    return q;
  }, [status]);
  return (
    <Page title="Reklam talepleri" hint="“Reklam Vermek İstiyorum” formundan gelenler. Yeni talepte yöneticilere e-posta gider." state={state}
      actions={<StatusFilter value={status} onChange={setStatus} options={Object.fromEntries(Object.entries(AD_STATUS).map(([k, v]) => [k, v[0]]))} />}>
      <div className={grid}>
        {state.rows?.map((a) => (
          <Card key={a.id}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 mr-auto">
                <p className="font-semibold text-slate-900">{a.company_name || a.contact_name}</p>
                <p className="text-sm text-slate-600">{a.company_name ? `${a.contact_name} · ` : 'Bireysel · '}<a className="text-pink-600" href={`mailto:${a.email}`}>{a.email}</a> · <a href={`tel:${a.phone}`}>{a.phone}</a></p>
                <p className="text-xs text-slate-400">{a.country || '—'} · {when(a.created_at)}</p>
              </div>
              <Badge tone={AD_STATUS[a.status][1]}>{AD_STATUS[a.status][0]}</Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge>{a.sector}</Badge>
              <Badge tone="pink">{CAMPAIGN[a.campaign_type] ?? a.campaign_type}</Badge>
              {a.budget && <Badge tone="amber">Bütçe: {a.budget}</Badge>}
              {a.platforms.map((p) => <Badge key={p}>{PLATFORM_LABELS[p] ?? p}</Badge>)}
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 rounded-xl p-3">{a.message}</p>
            <StatusEditor table="ad_requests" id={a.id} status={a.status} note={a.admin_note} options={AD_STATUS} onSaved={state.reload} />
          </Card>
        ))}
      </div>
    </Page>
  );
}

function StatusFilter({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Record<string, string> }) {
  return (
    <select className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Durum filtresi">
      <option value="">Tüm durumlar</option>
      {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}

function StatusEditor({ table, id, status, note, options, onSaved }: {
  table: 'training_applications' | 'ad_requests'; id: string; status: string; note: string | null; options: Record<string, [string, string]>; onSaved: () => void;
}) {
  const [s, setS] = useState(status);
  const [n, setN] = useState(note ?? '');
  const dirty = s !== status || n !== (note ?? '');
  const save = () =>
    run(async () => {
      await must(supabase.from(table).update({ status: s, admin_note: n.trim() || null }).eq('id', id).select('id'));
      onSaved();
    });
  return (
    <div className="flex flex-wrap gap-2 items-center border-t border-slate-100 pt-3">
      <select className="px-2 py-2 rounded-xl border border-slate-200 text-sm" value={s} onChange={(e) => setS(e.target.value)} aria-label="Durum">
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
      </select>
      <input className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-slate-200 text-sm" placeholder="Ekip notu" value={n} onChange={(e) => setN(e.target.value)} />
      <Btn tone="navy" disabled={!dirty} onClick={save}>Kaydet</Btn>
    </div>
  );
}

// ---------------------------------------------------------------- Referans raporu
interface ReferralRow { referrer_id: string; full_name: string; email: string | null; code: string | null; total: number; converted: number; last_at: string }

export function Referrals() {
  const state = useRows<ReferralRow>(() => supabase.from('referral_report').select('*').order('total', { ascending: false }).limit(500));
  const total = state.rows?.reduce((s, r) => s + r.total, 0) ?? 0;
  const converted = state.rows?.reduce((s, r) => s + r.converted, 0) ?? 0;
  return (
    <Page title="Referans raporu" hint="Aktif = davet edilen kişi en az bir sosyal hesap ekledi." state={state}>
      <div className="grid grid-cols-3 gap-3">
        <Card><p className="text-2xl font-bold">{num(state.rows?.length)}</p><p className="text-sm text-slate-500">Davet eden</p></Card>
        <Card><p className="text-2xl font-bold">{num(total)}</p><p className="text-sm text-slate-500">Davetle kayıt</p></Card>
        <Card><p className="text-2xl font-bold text-pink-600">{total ? Math.round((converted / total) * 100) : 0}%</p><p className="text-sm text-slate-500">Dönüşüm</p></Card>
      </div>
      {!!state.rows?.length && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b border-slate-100">
              <tr><th className="p-3">#</th><th className="p-3">Kişi</th><th className="p-3">Kod</th><th className="p-3 text-right">Davet</th><th className="p-3 text-right">Aktif</th><th className="p-3 text-right">Oran</th><th className="p-3">Son davet</th></tr>
            </thead>
            <tbody>
              {state.rows.map((r, i) => (
                <tr key={r.referrer_id} className="border-b border-slate-50">
                  <td className="p-3 text-slate-400">{i + 1}</td>
                  <td className="p-3"><b>{r.full_name || '—'}</b><span className="block text-xs text-slate-500">{r.email}</span></td>
                  <td className="p-3 font-mono">{r.code}</td>
                  <td className="p-3 text-right font-semibold">{num(r.total)}</td>
                  <td className="p-3 text-right">{num(r.converted)}</td>
                  <td className="p-3 text-right">{Math.round((r.converted / r.total) * 100)}%</td>
                  <td className="p-3 text-slate-500">{when(r.last_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </Page>
  );
}
