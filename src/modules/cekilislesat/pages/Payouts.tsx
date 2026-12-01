import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { describeError, formatUsd } from '../lib/data';
import { Badge, Button, Card, EmptyState, PageTitle, Tabs, useDialog } from '../ui';

type Tab = 'payouts' | 'refunds';

interface Person {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
}
interface Payout {
  listing_id: string;
  gross_usd: number | string;
  commission_percent: number | string;
  commission_usd: number | string;
  net_usd: number | string;
  status: 'pending' | 'paid';
  created_at: string;
  paid_at: string | null;
  listings: { title: string } | null;
  seller: Person | null;
}
interface Refund {
  order_id: string;
  amount_usd: number | string;
  reason: string;
  status: 'open' | 'done';
  created_at: string;
  listings: { title: string } | null;
  buyer: Person | null;
}

// Çekiliş sonrası para işleri: satıcıya ödenecek net tutar ve süresi dolan ilanların alıcı iadeleri.
// Para transferini siz yaparsınız; burada yalnızca kim, ne kadar ve yapıldı mı takip edilir.
export default function Payouts() {
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('payouts');
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([
        supabase
          .from('payouts')
          .select(
            'listing_id, gross_usd, commission_percent, commission_usd, net_usd, status, created_at, paid_at, listings(title), seller:profiles!payouts_seller_id_fkey(full_name, email, phone, address)'
          )
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('refund_requests')
          .select('order_id, amount_usd, reason, status, created_at, listings(title), buyer:profiles!refund_requests_user_id_fkey(full_name, email, phone, address)')
          .order('created_at', { ascending: false })
          .limit(200)
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      setPayouts((p.data ?? []) as unknown as Payout[]);
      setRefunds((r.data ?? []) as unknown as Refund[]);
    } catch (e) {
      dialog.alert('Veriler yüklenemedi', `${describeError(e)}\n\nsupabase/migrations/011_automated_draws.sql çalıştırıldı mı?`);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markPayout = async (p: Payout) => {
    if (!(await dialog.confirm('Ödemeyi onayla', `${p.listings?.title ?? 'Çekiliş'}: satıcıya ${formatUsd(Number(p.net_usd))} ödediniz mi?`, { confirmLabel: 'Ödendi' }))) return;
    setBusy(p.listing_id);
    const { error } = await supabase.rpc('admin_mark_payout_paid', { p_listing_id: p.listing_id, p_note: null });
    setBusy(null);
    if (error) return dialog.alert('Hata', describeError(error));
    load();
  };

  const markRefund = async (r: Refund) => {
    if (!(await dialog.confirm('İadeyi onayla', `${formatUsd(Number(r.amount_usd))} tutarını PayTR panelinden iade ettiniz mi?`, { confirmLabel: 'İade edildi' }))) return;
    setBusy(r.order_id);
    const { error } = await supabase.rpc('admin_mark_refund_done', { p_order_id: r.order_id, p_note: null });
    setBusy(null);
    if (error) return dialog.alert('Hata', describeError(error));
    load();
  };

  const person = (x: Person | null) => (x ? [x.full_name, x.phone, x.email].filter(Boolean).join(' · ') || '—' : '—');
  const pendingPayouts = payouts.filter((p) => p.status === 'pending').length;
  const openRefunds = refunds.filter((r) => r.status === 'open').length;
  const list = tab === 'payouts' ? payouts : refunds;

  return (
    <>
      <PageTitle title="Ödemeler ve İadeler" />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'payouts', label: `Satıcı ödemeleri (${pendingPayouts})` },
          { id: 'refunds', label: `İadeler (${openRefunds})` }
        ]}
      />
      <p className="text-xs text-cs-muted mb-4">
        {tab === 'payouts'
          ? 'Çekilişi yapılan her ilan için satıcıya ödenecek net tutar otomatik hesaplanır (satış toplamı − komisyon). Parayı gönderdikten sonra "Ödendi" olarak işaretleyin.'
          : 'Süresi dolup biletleri satılamayan ilanların alıcılarına iade gerekir. İadeyi PayTR panelinden yapın, sonra "İade edildi" olarak işaretleyin.'}
      </p>
      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && list.length === 0 && <EmptyState text={tab === 'payouts' ? 'Henüz ödeme kaydı yok' : 'İade gereken kayıt yok'} />}

      <div className="grid gap-3 md:grid-cols-2">
        {tab === 'payouts' &&
          payouts.map((p) => (
            <Card key={p.listing_id} className="space-y-1.5">
              <Badge tone={p.status === 'pending' ? 'orange' : 'success'}>{p.status === 'pending' ? 'Ödeme bekliyor' : 'Ödendi'}</Badge>
              <h3 className="font-bold text-cs-navy">{p.listings?.title ?? 'Çekiliş'}</h3>
              <p className="text-xs text-cs-muted">Satıcı: {person(p.seller)}</p>
              {!!p.seller?.address && <p className="text-xs text-cs-muted">Adres: {p.seller.address}</p>}
              <p className="text-xs text-cs-muted">
                Satış toplamı {formatUsd(Number(p.gross_usd))} · komisyon %{Number(p.commission_percent)} ({formatUsd(Number(p.commission_usd))})
              </p>
              <p className="font-bold text-cs-navy">Satıcıya ödenecek: {formatUsd(Number(p.net_usd))}</p>
              {p.status === 'pending' && (
                <Button className="w-full" loading={busy === p.listing_id} onClick={() => markPayout(p)}>
                  Ödendi olarak işaretle
                </Button>
              )}
              {p.status === 'paid' && !!p.paid_at && <p className="text-xs text-cs-muted">Ödeme tarihi: {new Date(p.paid_at).toLocaleDateString('tr-TR')}</p>}
            </Card>
          ))}
        {tab === 'refunds' &&
          refunds.map((r) => (
            <Card key={r.order_id} className="space-y-1.5">
              <Badge tone={r.status === 'open' ? 'orange' : 'success'}>{r.status === 'open' ? 'İade bekliyor' : 'İade edildi'}</Badge>
              <h3 className="font-bold text-cs-navy">{r.listings?.title ?? 'Çekiliş'}</h3>
              <p className="text-xs text-cs-muted">Alıcı: {person(r.buyer)}</p>
              <p className="text-xs text-cs-muted">{r.reason}</p>
              <p className="font-bold text-cs-navy">İade tutarı: {formatUsd(Number(r.amount_usd))}</p>
              {r.status === 'open' && (
                <Button className="w-full" loading={busy === r.order_id} onClick={() => markRefund(r)}>
                  İade edildi olarak işaretle
                </Button>
              )}
            </Card>
          ))}
      </div>
    </>
  );
}
