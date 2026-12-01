import { useEffect, useState } from 'react';
import { api, fmtDate, PaymentRow } from '../lib/api';
import { Badge, Card, ErrorBox, PageTitle, Td, Th } from '../ui';

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(cents / 100);
const PLAN: Record<string, string> = { silver: 'Gümüş', platinum: 'Platin', gold: 'Altın' };
const STATUS: Record<string, { label: string; tone: 'green' | 'red' | 'amber' }> = {
  paid: { label: 'Ödendi', tone: 'green' },
  failed: { label: 'Başarısız', tone: 'red' },
  pending: { label: 'Bekliyor', tone: 'amber' }
};

export default function PaymentsPage() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.payments(200).then(setRows).catch((e: Error) => setError(e.message));
  }, []);

  const totals = new Map<string, number>();
  for (const r of rows) if (r.status === 'paid') totals.set(r.currency, (totals.get(r.currency) ?? 0) + r.amount_cents);

  return (
    <div>
      <PageTitle title="Ödemeler" hint="PayTR ile alınan üyelik ve hediye ödemeleri. Durumlar PayTR'nin imzalı bildirimiyle güncellenir." />
      <ErrorBox message={error} />
      {totals.size > 0 && (
        <p className="text-sm text-ink-600 mb-3">
          Tahsil edilen (son 200 kayıt): <strong>{[...totals.entries()].map(([c, v]) => money(v, c)).join(' + ')}</strong>
        </p>
      )}
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr className="border-b border-ink-100">
              <Th>Zaman</Th>
              <Th>Kullanıcı</Th>
              <Th>Ne için</Th>
              <Th>Tutar</Th>
              <Th>Durum</Th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <Td className="text-ink-300">Henüz ödeme yok.</Td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink-100">
                <Td className="whitespace-nowrap">{fmtDate(r.created_at, true)}</Td>
                <Td>
                  <span className="block">{r.user_name || '—'}</span>
                  <span className="block text-xs text-ink-400">{r.user_email}</span>
                </Td>
                <Td>
                  {r.kind === 'plan' ? `Üyelik: ${PLAN[String(r.ref.plan)] ?? String(r.ref.plan)}` : `Hediye siparişi (${Array.isArray(r.ref.order_ids) ? r.ref.order_ids.length : 0} adet)`}
                </Td>
                <Td className="whitespace-nowrap">{money(r.amount_cents, r.currency)}</Td>
                <Td>
                  <Badge tone={STATUS[r.status]?.tone ?? 'amber'}>{STATUS[r.status]?.label ?? r.status}</Badge>
                  {r.failed_reason && <span className="block text-xs text-ink-400 mt-1 max-w-[220px] truncate">{r.failed_reason}</span>}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
