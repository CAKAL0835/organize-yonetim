import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { describeError, fetchSettings, fetchUsdRate, formatMoney, formatTry, formatUsd, timeAgo } from '../lib/data';
import { Badge, Button, Card, EmptyState, PageTitle, Tone, useDialog } from '../ui';
import { useCs } from '../App';

// Kullanıcılara ekranda gösterilen örnek para birimleri
const SHOWN_CURRENCIES = ['EUR', 'GBP', 'NGN', 'KES', 'GHS', 'ZAR', 'XOF', 'EGP', 'MAD'];
const SAMPLES = [1, 10, 50, 100];

interface OrderRow {
  id: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  amount: number | string;
  quantity: number;
  provider_reference: string | null;
  created_at: string;
  listings: { title: string } | null;
}
interface AlertRow {
  id: number;
  action: string;
  entity_id: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  paytr_refund_needed: 'İADE GEREKİYOR: ödeme alındı, bilet kalmadı',
  paytr_amount_mismatch: 'Tutar uyuşmazlığı: bilet verilmedi',
  paytr_test_payment_ignored: 'Test ödemesi yok sayıldı',
  paytr_order_not_found: 'Siparişi olmayan bildirim'
};

const STATUS: Record<OrderRow['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Beklemede', tone: 'muted' },
  paid: { label: 'Ödendi', tone: 'success' },
  failed: { label: 'Başarısız', tone: 'orange' },
  refunded: { label: 'İade edildi', tone: 'navy' }
};

// Ödeme anında PayTR'ye gönderilen TL tutarı (kuruş), işlem numarasının sonunda taşınır: <sipariş>K<kuruş>
const chargedTry = (ref: string | null) => {
  const m = ref ? /K(\d+)$/.exec(ref) : null;
  return m ? Number(m[1]) / 100 : null;
};

// Kur ve ödemeler: canlı kur, kullanıcıya gösterilen kurlar, siparişler ve dikkat gerektiren ödeme olayları.
export default function Rates() {
  const { go } = useCs();
  const dialog = useDialog();
  const [tryRate, setTryRate] = useState<{ rate: number; date: string } | null>(null);
  const [margin, setMargin] = useState(0);
  const [others, setOthers] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rate, settings, others_, ordersRes, alertsRes] = await Promise.all([
        fetchUsdRate('TRY').catch(() => null),
        fetchSettings().catch(() => null),
        Promise.all(SHOWN_CURRENCIES.map((c) => fetchUsdRate(c).then((r) => [c, r.rate] as const).catch(() => [c, 0] as const))),
        supabase.from('orders').select('id, status, amount, quantity, provider_reference, created_at, listings(title)').order('created_at', { ascending: false }).limit(50),
        supabase.from('audit_log').select('id, action, entity_id, created_at').in('action', Object.keys(ACTION_LABELS)).order('created_at', { ascending: false }).limit(20)
      ]);
      setTryRate(rate);
      setMargin(Number(settings?.fx_margin_percent ?? 0) || 0);
      setOthers(Object.fromEntries(others_));
      if (ordersRes.error) throw ordersRes.error;
      if (alertsRes.error) throw alertsRes.error;
      setOrders((ordersRes.data ?? []) as unknown as OrderRow[]);
      setAlerts((alertsRes.data ?? []) as AlertRow[]);
    } catch (e) {
      dialog.alert('Veriler yüklenemedi', describeError(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const applied = tryRate ? tryRate.rate * (1 + margin / 100) : null;
  const totals = useMemo(() => {
    const paid = orders.filter((o) => o.status === 'paid');
    return {
      count: paid.length,
      usd: paid.reduce((s, o) => s + Number(o.amount), 0),
      tryTotal: paid.reduce((s, o) => s + (chargedTry(o.provider_reference) ?? 0), 0)
    };
  }, [orders]);

  return (
    <>
      <PageTitle
        title="Kur ve Ödemeler"
        right={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className="w-4 h-4" /> Yenile
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 mb-4">
        <Card className="space-y-2">
          <h2 className="font-bold text-cs-navy">Canlı dolar/TL kuru</h2>
          {tryRate ? (
            <>
              <p className="text-2xl font-bold text-cs-orangeDeep">1 $ = {formatTry(tryRate.rate)}</p>
              <p className="text-xs text-cs-muted">
                Kaynak: Frankfurter · kur tarihi {tryRate.date || '-'} · güvenlik payı %{margin} → ödemede uygulanan kur {formatTry(applied ?? 0)}
              </p>
              <div className="divide-y divide-cs-border border border-cs-border rounded-xl">
                {SAMPLES.map((usd) => (
                  <div key={usd} className="flex justify-between px-3 py-2 text-sm">
                    <span className="font-semibold text-cs-navy">{formatUsd(usd)} paket</span>
                    <span className="text-cs-text">{formatTry((applied ?? 0) * usd)} çekilir</span>
                  </div>
                ))}
              </div>
              <button onClick={() => go('app-settings')} className="text-sm font-semibold text-cs-orange">
                Güvenlik payını Uygulama Ayarları'ndan değiştir →
              </button>
            </>
          ) : (
            !loading && <p className="text-xs text-cs-muted">Kur alınamadı. Kur alınamazsa kullanıcılar ödeme başlatamaz.</p>
          )}
        </Card>

        <Card className="space-y-2">
          <h2 className="font-bold text-cs-navy">Kullanıcılara gösterilen kurlar</h2>
          <p className="text-xs text-cs-muted">Her kullanıcı ülkesine göre bu birimlerden birini görür (1 $ karşılığı).</p>
          <div className="divide-y divide-cs-border border border-cs-border rounded-xl">
            {SHOWN_CURRENCIES.map((c) => (
              <div key={c} className="flex justify-between px-3 py-2 text-sm">
                <span className="font-semibold text-cs-navy">{c}</span>
                <span className="text-cs-text">{others[c] ? formatMoney(others[c], c) : '—'}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {alerts.length > 0 && (
        <Card className="space-y-2 mb-4">
          <h2 className="font-bold text-cs-danger">Dikkat gerektirenler</h2>
          {alerts.map((a) => (
            <div key={a.id} className="border-b border-cs-border last:border-0 pb-2">
              <p className="text-sm font-semibold text-cs-navy">{ACTION_LABELS[a.action] ?? a.action}</p>
              <p className="text-xs text-cs-muted">
                Sipariş: {a.entity_id ?? '-'} · {timeAgo(a.created_at)}
              </p>
            </div>
          ))}
        </Card>
      )}

      <Card className="space-y-1 mb-3">
        <h2 className="font-bold text-cs-navy">Siparişler (son 50)</h2>
        <p className="text-xs text-cs-muted">
          Ödenen: {totals.count} sipariş · {formatUsd(totals.usd)} değerinde · tahsil edilen {formatTry(totals.tryTotal)}
        </p>
      </Card>

      {orders.length === 0 && !loading && <EmptyState text="Henüz sipariş yok" />}
      <Card className="p-0 divide-y divide-cs-border">
        {orders.map((o) => {
          const tl = chargedTry(o.provider_reference);
          const s = STATUS[o.status];
          return (
            <div key={o.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-cs-navy truncate">{o.listings?.title ?? 'Çekiliş'}</p>
                <p className="text-xs text-cs-muted">
                  {o.quantity} bilet · {formatUsd(Number(o.amount))}
                  {tl !== null ? ` · çekilen ${formatTry(tl)}` : ''} · {timeAgo(o.created_at)}
                </p>
              </div>
              <Badge tone={s.tone}>{s.label}</Badge>
            </div>
          );
        })}
      </Card>
    </>
  );
}
