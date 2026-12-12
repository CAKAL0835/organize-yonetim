import { useState } from 'react';
import { supabase } from './lib/supabase';
import { Badge, Btn, Card, Field, Page, inputCls, must, run, useRows, when } from './ui';

const grid = 'grid gap-3 lg:grid-cols-2';

/* ---------------------------------------------------------------- Slider */
interface Slide {
  id?: string;
  title: string;
  content: string;
  image_url: string;
  link_url: string | null;
  user_type: string;
  is_active: boolean;
  display_order: number;
}

const LINKS = [
  { v: '', l: 'Bağlantı yok' },
  { v: '/kurye-cagir', l: 'Uygulama içi: Kurye Çağır' },
  { v: '/kurye-ol', l: 'Uygulama içi: Kurye Ol' },
  { v: '/firsatlar', l: 'Uygulama içi: Fırsatlar' },
  { v: '/vip-request/create', l: 'Uygulama içi: VIP rezervasyon' }
];

export const validLink = (v: string) => !v || v.startsWith('/') || /^https?:\/\/\S+$/i.test(v);

function SlideForm({ initial, onSaved }: { initial: Slide; onSaved: () => void }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Slide>) => setS((x) => ({ ...x, ...p }));

  const save = () =>
    run(async () => {
      const link = (s.link_url ?? '').trim();
      if (!s.title.trim()) throw new Error('Başlık boş olamaz.');
      if (!validLink(link)) throw new Error('Bağlantı "https://..." ya da "/..." ile başlamalı.');
      setBusy(true);
      try {
        const row = {
          title: s.title.trim(),
          content: s.content.trim(),
          image_url: s.image_url.trim(),
          link_url: link,
          user_type: s.user_type,
          is_active: s.is_active,
          display_order: s.display_order,
          updated_at: new Date().toISOString()
        };
        await must(
          s.id ? supabase.from('slides').update(row).eq('id', s.id).select() : supabase.from('slides').insert(row).select()
        );
        onSaved();
      } finally {
        setBusy(false);
      }
    });

  const upload = (file: File | undefined) => {
    if (!file) return;
    run(async () => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Yalnızca JPG, PNG ya da WEBP.');
      if (file.size > 5 * 1024 * 1024) throw new Error('Görsel en fazla 5 MB olabilir.');
      setBusy(true);
      try {
        const path = `slides/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
        const { error } = await supabase.storage.from('media').upload(path, file, { contentType: file.type });
        if (error) throw new Error(error.message);
        set({ image_url: supabase.storage.from('media').getPublicUrl(path).data.publicUrl });
      } finally {
        setBusy(false);
      }
    });
  };

  const remove = () => {
    if (!window.confirm(`"${s.title}" slaytı kalıcı olarak silinsin mi?`)) return;
    run(async () => {
      await must(supabase.from('slides').delete().eq('id', s.id!).select());
      onSaved();
    });
  };

  return (
    <Card>
      {s.image_url && <img src={s.image_url} alt="" className="w-full h-36 object-cover rounded-xl bg-slate-100" />}
      <Field label="Başlık">
        <input className={inputCls} value={s.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <Field label="Açıklama">
        <input className={inputCls} value={s.content} onChange={(e) => set({ content: e.target.value })} />
      </Field>
      <Field label="Görsel yükle (JPG, PNG, WEBP · en fazla 5 MB)">
        <input type="file" accept="image/jpeg,image/png,image/webp" className={inputCls} disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
      </Field>
      <Field label="ya da görsel adresi (https://...)">
        <input className={inputCls} value={s.image_url} onChange={(e) => set({ image_url: e.target.value })} />
      </Field>
      <Field label="Dokununca açılacak bağlantı">
        <input className={inputCls} value={s.link_url ?? ''} placeholder="https://... veya /kurye-ol" onChange={(e) => set({ link_url: e.target.value })} />
      </Field>
      <select className={inputCls} value="" onChange={(e) => e.target.value !== '-' && set({ link_url: e.target.value })}>
        <option value="" disabled>
          Hazır bağlantı seç…
        </option>
        {LINKS.map((o) => (
          <option key={o.l} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sıra">
          <input type="number" className={inputCls} value={s.display_order} onChange={(e) => set({ display_order: Number(e.target.value) })} />
        </Field>
        <Field label="Hedef">
          <select className={inputCls} value={s.user_type} onChange={(e) => set({ user_type: e.target.value })}>
            <option value="business">İşletme</option>
            <option value="courier">Kurye</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={s.is_active} onChange={(e) => set({ is_active: e.target.checked })} /> Yayında
      </label>
      <div className="flex gap-2">
        <Btn onClick={save} disabled={busy}>
          {s.id ? 'Kaydet' : 'Slayt ekle'}
        </Btn>
        {s.id && (
          <Btn tone="danger" onClick={remove}>
            Sil
          </Btn>
        )}
      </div>
    </Card>
  );
}

export function Slides() {
  const st = useRows<Slide>(() => supabase.from('slides').select('*').order('display_order'));
  const [adding, setAdding] = useState(false);
  const blank: Slide = { title: '', content: '', image_url: '', link_url: '', user_type: 'business', is_active: true, display_order: (st.rows?.length ?? 0) + 1 };
  const saved = () => {
    setAdding(false);
    st.reload();
  };
  return (
    <Page title="Ana sayfa slider" hint="Yayındaki slaytlar uygulamanın en üstünde döner." state={st} actions={<Btn onClick={() => setAdding((a) => !a)}>{adding ? 'Vazgeç' : '+ Yeni slayt'}</Btn>}>
      <div className={grid}>
        {adding && <SlideForm initial={blank} onSaved={saved} />}
        {st.rows?.map((s) => <SlideForm key={s.id} initial={s} onSaved={saved} />)}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Kampanya */
interface Campaign {
  id: string;
  title: string;
  description: string;
  is_active: boolean;
  show_banner: boolean;
}

function CampaignForm({ initial, onSaved }: { initial: Campaign; onSaved: () => void }) {
  const [c, setC] = useState(initial);
  const save = () =>
    run(async () => {
      await must(
        supabase
          .from('campaigns')
          .update({ title: c.title, description: c.description, is_active: c.is_active, show_banner: c.show_banner, updated_at: new Date().toISOString() })
          .eq('id', c.id)
          .select()
      );
      window.alert('Kaydedildi.');
      onSaved();
    });
  return (
    <Card>
      <Field label="Başlık">
        <input className={inputCls} value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} />
      </Field>
      <Field label="Açıklama">
        <textarea className={inputCls} rows={3} value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={c.is_active} onChange={(e) => setC({ ...c, is_active: e.target.checked })} /> Aktif
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={c.show_banner} onChange={(e) => setC({ ...c, show_banner: e.target.checked })} /> Ana sayfada göster
      </label>
      <Btn onClick={save}>Kaydet</Btn>
    </Card>
  );
}

export function Campaigns() {
  const st = useRows<Campaign>(() => supabase.from('campaigns').select('*').order('created_at', { ascending: false }));
  return (
    <Page title="Kampanya" hint="Ana sayfadaki kampanya kutusu." state={st}>
      <div className={grid}>
        {st.rows?.map((c) => <CampaignForm key={c.id} initial={c} onSaved={st.reload} />)}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Kullanıcılar */
interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  user_type: string;
  city: string | null;
  district: string | null;
  created_at: string;
}
const TYPE: Record<string, string> = { business: 'İşletme', courier: 'Kurye', admin: 'Yönetici' };

export function UsersPage() {
  const st = useRows<Profile>(() => supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000));
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const needle = q.toLocaleLowerCase('tr-TR');
  const list = st.rows?.filter(
    (u) => (!type || u.user_type === type) && `${u.full_name} ${u.email} ${u.phone} ${u.city ?? ''}`.toLocaleLowerCase('tr-TR').includes(needle)
  );
  return (
    <Page title="Kullanıcılar" hint={`${list?.length ?? 0} kayıt (en fazla son 1000)`} state={st}>
      <div className="flex flex-wrap gap-2">
        <input className={`${inputCls} flex-1 min-w-[180px]`} placeholder="Ad, e-posta, telefon, şehir ara" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} !w-auto`} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Tümü</option>
          {Object.entries(TYPE).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className={grid}>
        {list?.map((u) => (
          <Card key={u.id}>
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-slate-900 truncate">{u.full_name || '—'}</p>
              <Badge>{TYPE[u.user_type] ?? u.user_type}</Badge>
            </div>
            <p className="text-sm text-slate-600 break-words">
              {u.email} · {u.phone || '—'}
              <br />
              {[u.district, u.city].filter(Boolean).join(' / ') || 'Adres yok'} · {when(u.created_at)}
            </p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Kurye belgeleri */
interface Doc {
  id: string;
  user_id: string;
  doc_type: string;
  storage_path: string;
  status: string;
  ai_summary: string | null;
  created_at: string;
}
const DOC: Record<string, string> = { id_card: 'Kimlik', driver_license: 'Ehliyet', vehicle_registration: 'Ruhsat', vehicle_photo: 'Araç fotoğrafı' };
const DOC_STATUS: Record<string, string> = {
  uploaded: 'Yüklendi',
  ai_ok: 'Ön kontrol uygun',
  ai_flagged: 'Ön kontrol uyarısı',
  ai_error: 'Ön kontrol hatası',
  approved: 'Onaylandı',
  rejected: 'Reddedildi'
};

async function withNames<T extends { user_id: string | null }>(rows: T[]) {
  const ids = [...new Set(rows.map((r) => r.user_id).filter(Boolean))] as string[];
  const { data } = ids.length ? await supabase.from('profiles').select('id, full_name, email, phone').in('id', ids) : { data: [] };
  const map = new Map((data ?? []).map((p) => [p.id, p]));
  return rows.map((r) => ({ ...r, who: map.get(r.user_id ?? '') as { full_name: string; email: string; phone: string } | undefined }));
}

export function Documents() {
  const st = useRows<Doc & { who?: { full_name: string; email: string } }>(async () => {
    const { data, error } = await supabase.from('courier_documents').select('*').order('created_at', { ascending: false }).limit(200);
    return { data: data ? await withNames(data as Doc[]) : null, error };
  });

  const open = (path: string) => {
    // Pencere tıklama anında açılır; adres sonradan verilir (açılır pencere engeline takılmasın)
    const w = window.open('', '_blank');
    run(async () => {
      const { data, error } = await supabase.storage.from('courier-docs').createSignedUrl(path, 300);
      if (error) {
        w?.close();
        throw new Error(error.message);
      }
      if (w) w.location.href = data.signedUrl;
      else window.location.assign(data.signedUrl);
    });
  };

  const decide = (d: Doc, status: 'approved' | 'rejected') => {
    if (!window.confirm(`${DOC[d.doc_type] ?? d.doc_type} belgesi ${status === 'approved' ? 'ONAYLANSIN' : 'REDDEDİLSİN'} mi?`)) return;
    run(async () => {
      const { data: me } = await supabase.auth.getUser();
      await must(
        supabase
          .from('courier_documents')
          .update({ status, reviewed_by: me.user?.id, reviewed_at: new Date().toISOString() })
          .eq('id', d.id)
          .select()
      );
      st.reload();
    });
  };

  return (
    <Page title="Kurye belgeleri" hint="Yapay zekâ yalnızca ön kontrol yapar; son karar sizindir." state={st}>
      <div className={grid}>
        {st.rows?.map((d) => (
          <Card key={d.id}>
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-slate-900">{DOC[d.doc_type] ?? d.doc_type}</p>
              <Badge warn={!['approved', 'rejected'].includes(d.status)}>{DOC_STATUS[d.status] ?? d.status}</Badge>
            </div>
            <p className="text-sm text-slate-600 break-words">
              {d.who?.full_name ?? '—'} · {d.who?.email ?? ''}
              <br />
              {when(d.created_at)}
            </p>
            {d.ai_summary && <p className="text-sm bg-slate-50 rounded-lg p-2 text-slate-700">{d.ai_summary}</p>}
            <div className="flex flex-wrap gap-2">
              <Btn tone="plain" onClick={() => open(d.storage_path)}>
                Belgeyi aç
              </Btn>
              <Btn tone="success" onClick={() => decide(d, 'approved')}>
                Onayla
              </Btn>
              <Btn tone="danger" onClick={() => decide(d, 'rejected')}>
                Reddet
              </Btn>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- VIP ve yatırım talepleri */
function StatusSelect({ table, id, value, options, onSaved }: { table: string; id: string; value: string; options: Record<string, string>; onSaved: () => void }) {
  return (
    <select
      className={inputCls}
      value={value}
      onChange={(e) => {
        const status = e.target.value;
        if (!window.confirm(`Durum "${options[status]}" olarak değiştirilsin mi?`)) return;
        run(async () => {
          await must(supabase.from(table).update({ status }).eq('id', id).select());
          onSaved();
        });
      }}
    >
      {Object.entries(options).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

const VIP_STATUS = { awaiting_payment: 'Kaparo bekliyor', paid: 'Kaparo ödendi', in_progress: 'Hizmette', completed: 'Tamamlandı', cancelled: 'İptal' };

interface Vip {
  id: string;
  user_id: string;
  segment: string;
  vehicle_count: number;
  pickup: string;
  dropoff: string;
  scheduled_text: string | null;
  protocols: string[] | null;
  deposit_amount: number;
  status: string;
  created_at: string;
}

export function VipRequests() {
  const st = useRows<Vip & { who?: { full_name: string; phone: string } }>(async () => {
    const { data, error } = await supabase.from('vip_requests').select('*').order('created_at', { ascending: false }).limit(200);
    return { data: data ? await withNames(data as Vip[]) : null, error };
  });
  return (
    <Page title="VIP talepleri" state={st}>
      <div className={grid}>
        {st.rows?.map((v) => (
          <Card key={v.id}>
            <p className="font-semibold text-slate-900">
              {v.segment} × {v.vehicle_count}
            </p>
            <p className="text-sm text-slate-600 break-words">
              {v.who?.full_name ?? '—'} · {v.who?.phone ?? ''}
              <br />
              {v.pickup} → {v.dropoff}
              <br />
              {v.scheduled_text || 'Hemen'} · Kaparo {v.deposit_amount}$ · {when(v.created_at)}
              {!!v.protocols?.length && (
                <>
                  <br />
                  Ek güvenlik: {v.protocols.join(', ')}
                </>
              )}
            </p>
            <StatusSelect table="vip_requests" id={v.id} value={v.status} options={VIP_STATUS} onSaved={st.reload} />
          </Card>
        ))}
      </div>
    </Page>
  );
}

interface Invest {
  id: string;
  round_id: string;
  name: string;
  email: string;
  phone: string;
  requested_amount: string | null;
  message: string | null;
  status: string;
  created_at: string;
}

export function InvestRequests() {
  const st = useRows<Invest>(() => supabase.from('investment_requests').select('*').order('created_at', { ascending: false }).limit(200));
  return (
    <Page title="Yatırım talepleri" state={st}>
      <div className={grid}>
        {st.rows?.map((r) => (
          <Card key={r.id}>
            <p className="font-semibold text-slate-900">{r.name}</p>
            <p className="text-sm text-slate-600 break-words">
              {r.email} · {r.phone}
              <br />
              Tur: {r.round_id} · Tutar: {r.requested_amount || '—'} · {when(r.created_at)}
            </p>
            {r.message && <p className="text-sm bg-slate-50 rounded-lg p-2 text-slate-700 break-words">{r.message}</p>}
            <StatusSelect table="investment_requests" id={r.id} value={r.status} options={{ new: 'Yeni', contacted: 'İletişime geçildi', closed: 'Kapatıldı' }} onSaved={st.reload} />
          </Card>
        ))}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Fırsat turları */
interface Round {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  badge: string | null;
  status: string;
}

function RoundForm({ initial, onSaved }: { initial: Round; onSaved: () => void }) {
  const [r, setR] = useState(initial);
  const set = (p: Partial<Round>) => setR((x) => ({ ...x, ...p }));
  const save = () =>
    run(async () => {
      await must(
        supabase
          .from('investment_rounds')
          .update({ title: r.title, subtitle: r.subtitle, description: r.description, badge: r.badge, status: r.status })
          .eq('id', r.id)
          .select()
      );
      window.alert('Kaydedildi.');
      onSaved();
    });
  return (
    <Card>
      <Field label="Başlık">
        <input className={inputCls} value={r.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <Field label="Alt başlık">
        <input className={inputCls} value={r.subtitle ?? ''} onChange={(e) => set({ subtitle: e.target.value })} />
      </Field>
      <Field label="Açıklama">
        <textarea className={inputCls} rows={3} value={r.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <Field label="Rozet">
        <input className={inputCls} value={r.badge ?? ''} onChange={(e) => set({ badge: e.target.value })} />
      </Field>
      <Field label="Durum">
        <select className={inputCls} value={r.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="open">Açık (uygulamada görünür)</option>
          <option value="completed">Kapalı (uygulamada görünmez)</option>
        </select>
      </Field>
      <Btn onClick={save}>Kaydet</Btn>
    </Card>
  );
}

export function Rounds() {
  const st = useRows<Round>(() => supabase.from('investment_rounds').select('*').order('sort_order'));
  return (
    <Page title="Fırsat turları" hint="Türkçe uygulamada bu metinler gösterilir; diğer diller uygulamadaki çevirileri kullanır." state={st}>
      <div className={grid}>
        {st.rows?.map((r) => <RoundForm key={r.id} initial={r} onSaved={st.reload} />)}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Ödemeler */
interface Payment {
  id: string;
  merchant_oid: string;
  kind: string;
  amount: number;
  currency: string;
  status: string;
  fail_reason: string | null;
  created_at: string;
}

export function Payments() {
  const st = useRows<Payment>(() => supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(200));
  return (
    <Page title="Ödemeler" hint="Yalnızca görüntüleme (son 200)." state={st}>
      <div className={grid}>
        {st.rows?.map((p) => (
          <Card key={p.id}>
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-slate-900">
                {p.amount} {p.currency}
              </p>
              <Badge warn={p.status !== 'paid'}>{p.status === 'paid' ? 'Ödendi' : p.status === 'failed' ? 'Başarısız' : 'Bekliyor'}</Badge>
            </div>
            <p className="text-sm text-slate-600 break-words">
              {p.kind} · {p.merchant_oid}
              <br />
              {when(p.created_at)} {p.fail_reason ? `· ${p.fail_reason}` : ''}
            </p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Ayarlar */
interface Setting {
  key: string;
  value: unknown;
}
const SETTING: Record<string, string> = {
  payments_enabled: 'Ödemeler açık (PayTR kurulmadan açmayın)',
  ai_chat_enabled: 'Yapay zekâ asistanı açık',
  ai_doc_analysis_enabled: 'Belgelerde yapay zekâ ön kontrolü (KVKK kararı verildikten sonra)',
  ai_daily_chat_limit: 'Günlük sohbet sınırı (kişi başı)',
  ai_daily_doc_limit: 'Günlük belge analizi sınırı',
  membership_days: 'Üyelik süresi (gün)',
  trial_days: 'Deneme süresi (gün)',
  vip_deposit: 'VIP kaparo tutarı',
  currency: 'Para birimi',
  package_prices: 'Paket fiyatları (JSON)'
};

function SettingRow({ row, onSaved }: { row: Setting; onSaved: () => void }) {
  const [text, setText] = useState(() => JSON.stringify(row.value));
  const isBool = typeof row.value === 'boolean';
  const isString = typeof row.value === 'string';
  const label = SETTING[row.key] ?? row.key;

  const save = (value: unknown) => {
    if (!window.confirm(`"${label}" → ${JSON.stringify(value)} olarak kaydedilsin mi?`)) return;
    run(async () => {
      await must(supabase.from('app_settings').update({ value, updated_at: new Date().toISOString() }).eq('key', row.key).select());
      onSaved();
    });
  };

  const parse = () => {
    if (isString) return save(JSON.parse(text));
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return window.alert('Geçersiz değer (JSON).');
    }
    const sameShape = typeof value === typeof row.value && value !== null && (typeof value !== 'number' || value >= 0);
    if (!sameShape) return window.alert('Değerin türü değiştirilemez (sayı sayı olmalı, eksi olamaz).');
    save(value);
  };

  return (
    <Card>
      <p className="font-semibold text-slate-900">{label}</p>
      {isBool ? (
        <Btn tone={row.value ? 'success' : 'plain'} onClick={() => save(!row.value)}>
          {row.value ? 'Açık — kapat' : 'Kapalı — aç'}
        </Btn>
      ) : (
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={isString ? JSON.parse(text) : text}
            onChange={(e) => setText(isString ? JSON.stringify(e.target.value) : e.target.value)}
          />
          <Btn onClick={parse}>Kaydet</Btn>
        </div>
      )}
    </Card>
  );
}

export function Settings() {
  const st = useRows<Setting>(() => supabase.from('app_settings').select('key, value').order('key'));
  return (
    <Page title="Uygulama ayarları" state={st}>
      <div className={grid}>
        {st.rows?.map((r) => <SettingRow key={`${r.key}:${JSON.stringify(r.value)}`} row={r} onSaved={st.reload} />)}
      </div>
    </Page>
  );
}
