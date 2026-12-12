import { useState } from 'react';
import { supabase } from './lib/supabase';
import { Badge, Btn, Card, Field, Page, inputCls, must, run, useRows, when } from './ui';

const grid = 'grid gap-3 lg:grid-cols-2';
const money = (v: number) => Number(v).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });

const EVENT_STATUS: Record<string, string> = { pending: 'Onay bekliyor', approved: 'Yayında', rejected: 'Reddedildi', cancelled: 'İptal edildi' };
const ORDER_STATUS: Record<string, string> = {
  pending: 'Ödeme bekliyor', paid: 'Ödendi', failed: 'Başarısız', expired: 'Süresi doldu', refunded: 'İade edildi', refund_failed: 'İade tamamlanmadı'
};

interface EventRow {
  id: string;
  title: string;
  description: string;
  ticket_includes: string;
  starts_at: string;
  city: string;
  venue: string;
  price: number;
  capacity: number;
  image_url: string | null;
  status: string;
  event_addresses: { address: string } | null;
}

async function cancelEvent(eventId: string, reason: string) {
  const { data, error } = await supabase.functions.invoke('cancel-event', { body: { eventId, reason } });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? 'Sunucuya ulaşılamadı');
  }
  if ((data as { failed: number }).failed) throw new Error(`${(data as { failed: number }).failed} iade tamamlanamadı, tekrar deneyin.`);
}

function EventList({ pendingOnly }: { pendingOnly?: boolean }) {
  const state = useRows<EventRow>(() => {
    let q = supabase.from('events').select('*, event_addresses(address)').order('created_at', { ascending: !!pendingOnly }).limit(200);
    if (pendingOnly) q = q.eq('status', 'pending');
    return q;
  });
  const [busy, setBusy] = useState('');

  const act = (id: string, action: () => Promise<void>) =>
    run(async () => {
      setBusy(id);
      try {
        await action();
      } finally {
        setBusy('');
        await state.reload();
      }
    });

  const moderate = (e: EventRow, approve: boolean) => {
    const note = approve ? null : window.prompt('Red gerekçesi (düzenleyene iletilir):')?.trim();
    if (!approve && !note) return;
    act(e.id, async () => {
      const { error } = await supabase.rpc('moderate_event', { p_event: e.id, p_approve: approve, p_note: note });
      if (error) throw new Error(error.message);
    });
  };

  const cancel = (e: EventRow) => {
    const reason = window.prompt(`"${e.title}" iptal edilecek ve tüm ödemeler iade edilecek. Bu işlem geri alınamaz.\n\nİptal nedeni:`);
    if (reason === null) return;
    act(e.id, () => cancelEvent(e.id, reason));
  };

  return (
    <Page
      title={pendingOnly ? 'Onay bekleyen ilanlar' : 'Etkinlikler'}
      hint={pendingOnly ? 'İlanlar yalnızca etik açıdan incelenir.' : 'Son 200 etkinlik'}
      state={state}
    >
      <div className={grid}>
        {state.rows?.map((e) => (
          <Card key={e.id}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-slate-900">{e.title}</p>
              <Badge warn={e.status === 'pending'}>{EVENT_STATUS[e.status] ?? e.status}</Badge>
            </div>
            <p className="text-sm text-slate-500">
              {when(e.starts_at)} · {e.city} · {Number(e.price) ? money(e.price) : 'Ücretsiz'} · {e.capacity} kişi
            </p>
            {pendingOnly && (
              <>
                {e.image_url && <img src={e.image_url} alt="" className="max-h-48 w-full object-cover rounded-xl" />}
                <p className="text-sm text-slate-800 whitespace-pre-line break-words">{e.description}</p>
                <p className="text-sm text-slate-600">Bilete dahil: {e.ticket_includes}</p>
                <p className="text-sm text-slate-600">
                  Adres: {e.venue}, {e.event_addresses?.address ?? 'girilmemiş'}
                </p>
              </>
            )}
            <div className="flex gap-2">
              {e.status === 'pending' && (
                <>
                  <Btn tone="success" disabled={busy === e.id} onClick={() => moderate(e, true)}>Onayla</Btn>
                  <Btn tone="plain" disabled={busy === e.id} onClick={() => moderate(e, false)}>Reddet</Btn>
                </>
              )}
              {!pendingOnly && (e.status === 'approved' || e.status === 'cancelled') && (
                <Btn tone="danger" disabled={busy === e.id} onClick={() => cancel(e)}>
                  {e.status === 'cancelled' ? 'İadeleri tekrar dene' : 'İptal et ve iade yap'}
                </Btn>
              )}
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}

export const Pending = () => <EventList pendingOnly />;
export const Events = () => <EventList />;

interface UserRow {
  id: string;
  full_name: string;
  company_name: string | null;
  city: string | null;
  role: string;
  blocked: boolean;
  block_reason: string | null;
}

export function UsersPage() {
  const state = useRows<UserRow>(() => supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200));
  const toggle = (u: UserRow) => {
    if (!window.confirm(u.blocked ? 'Engel kaldırılsın mı?' : 'Bu kullanıcının ilan vermesi engellensin mi?')) return;
    run(async () => {
      const { error } = await supabase.rpc('set_user_blocked', { p_user: u.id, p_blocked: !u.blocked });
      if (error) throw new Error(error.message);
      await state.reload();
    });
  };
  return (
    <Page title="Kullanıcılar" hint="Son 200 kayıt" state={state}>
      <div className={grid}>
        {state.rows?.map((u) => (
          <Card key={u.id}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-slate-900">{u.company_name || u.full_name || u.id.slice(0, 8)}</p>
              <Badge warn={u.blocked}>{u.blocked ? 'Engelli' : u.role === 'admin' ? 'Yönetici' : 'Aktif'}</Badge>
            </div>
            <p className="text-sm text-slate-500">{u.city || 'Şehir girilmemiş'}</p>
            {u.blocked && u.block_reason && <p className="text-sm text-red-600">{u.block_reason}</p>}
            {u.role !== 'admin' && (
              <Btn tone={u.blocked ? 'plain' : 'danger'} onClick={() => toggle(u)}>
                {u.blocked ? 'Engeli kaldır' : 'İlan vermesini engelle'}
              </Btn>
            )}
          </Card>
        ))}
      </div>
    </Page>
  );
}

interface OrderRow {
  id: string;
  quantity: number;
  total: number;
  organizer_amount: number;
  status: string;
  payout: string;
  created_at: string;
  events: { title: string } | null;
}

export function Orders() {
  const state = useRows<OrderRow>(() => supabase.from('orders').select('*, events(title)').order('created_at', { ascending: false }).limit(200));
  return (
    <Page title="Ödemeler" hint="Son 200 sipariş (salt okunur)" state={state}>
      <div className={grid}>
        {state.rows?.map((o) => (
          <Card key={o.id}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-slate-900">{o.events?.title ?? 'Etkinlik'}</p>
              <Badge warn={o.status === 'refund_failed'}>{ORDER_STATUS[o.status] ?? o.status}</Badge>
            </div>
            <p className="text-sm text-slate-500">
              {when(o.created_at)} · {o.quantity} bilet · {money(o.total)}
            </p>
            <p className="text-sm text-slate-600">
              Düzenleyen payı: {money(o.organizer_amount)}
              {o.payout === 'held' ? ' · beklemede' : o.payout === 'released' ? ' · aktarıldı' : ''}
            </p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

interface SettingsRow {
  commission_rate: number;
  no_invoice_withholding: number;
  min_rating: number;
  min_review_count: number;
}

const FIELDS: { key: keyof SettingsRow; label: string; scale: number; max: number }[] = [
  { key: 'commission_rate', label: 'Düzenleyenden kesilen komisyon (%)', scale: 100, max: 99 },
  { key: 'no_invoice_withholding', label: 'Fatura kesemeyenden kesinti (%)', scale: 100, max: 99 },
  { key: 'min_rating', label: 'Düzenleyen için en düşük puan ortalaması', scale: 1, max: 5 },
  { key: 'min_review_count', label: 'Engel için gereken en az değerlendirme sayısı', scale: 1, max: 1000 }
];

function SettingsForm({ initial }: { initial: SettingsRow }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, String(Math.round(Number(initial[f.key]) * f.scale * 100) / 100)]))
  );
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const row = Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key]) / f.scale]));
      await must(supabase.from('settings').update(row).eq('id', true).select());
      window.alert('Ayarlar kaydedildi.');
    });
  };
  return (
    <form onSubmit={save} className="max-w-md">
      <Card>
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <input
              className={inputCls}
              type="number"
              required
              min={0}
              max={f.max}
              step="0.1"
              value={values[f.key]}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
          </Field>
        ))}
        <button type="submit" className="px-3.5 py-2 rounded-xl bg-violet-800 text-white text-sm font-semibold">Kaydet</button>
      </Card>
    </form>
  );
}

export function Settings() {
  const state = useRows<SettingsRow>(() => supabase.from('settings').select('*'));
  return (
    <Page title="Ayarlar" state={state}>
      {state.rows?.[0] && <SettingsForm initial={state.rows[0]} />}
    </Page>
  );
}
