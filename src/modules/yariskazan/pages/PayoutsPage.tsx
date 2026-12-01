import { supabase } from '../lib/supabase';
import { Payout, PayoutStatus } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, PageHeader, Table, Td, errorMessage, formatDate, formatTL, unwrap, useLoad } from '../ui';

const STATUS: Record<PayoutStatus, { label: string; tone: 'neutral' | 'gold' | 'green' }> = {
  awaiting_iban: { label: 'IBAN bekleniyor', tone: 'neutral' },
  pending: { label: 'Ödenecek', tone: 'gold' },
  paid: { label: 'Ödendi', tone: 'green' },
};

const formatIban = (iban: string) => iban.replace(/(.{4})/g, '$1 ').trim();

const PayoutsPage = () => {
  const { data, error, reload, setError } = useLoad(
    async () =>
      unwrap(await supabase.from('payouts').select('*, profiles(name, phone), contests(title, contest_date)').order('created_at', { ascending: false })) as Payout[]
  );

  const markPaid = async (p: Payout) => {
    if (!confirm(`${formatTL(p.amount)} tutarındaki ödülün ${p.profiles?.name ?? ''} adına bankadan gönderildiğini onaylıyor musunuz?`)) return;
    try {
      unwrap(await supabase.from('payouts').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', p.id).select());
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader title="Ödül Ödemeleri" subtitle="Kazananlar IBAN’ını uygulamadan girer; ödeme ertesi sabah planlanır. Transferi bankadan yapıp burada işaretleyin." />
      <ErrorBanner error={error} />
      <Card>
        {!data?.length ? (
          <EmptyState icon="payments" text="Henüz kazanan yok. Kazanan, Canlı Yarışma sayfasından ilan edilir." />
        ) : (
          <Table head={['Kazanan', 'Yarışma', 'Tutar', 'IBAN', 'Planlanan', 'Durum', '']}>
            {data.map(p => (
              <tr key={p.id}>
                <Td><p className="font-semibold">{p.profiles?.name || '—'}</p><p className="text-body-sm text-on-surface-variant">{p.profiles?.phone}</p></Td>
                <Td>{p.contests?.title}<p className="text-body-sm text-on-surface-variant">{formatDate(p.contests?.contest_date)}</p></Td>
                <Td className="font-label-currency">{p.amount > 0 ? formatTL(p.amount) : p.prize_label || '—'}</Td>
                <Td className="font-label-currency text-body-sm">{p.iban ? formatIban(p.iban) : '—'}</Td>
                <Td>{formatDate(p.scheduled_for, true)}</Td>
                <Td>
                  <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
                  {p.paid_at && <p className="text-body-sm text-on-surface-variant mt-1">{formatDate(p.paid_at, true)}</p>}
                </Td>
                <Td>{p.status === 'pending' && <Button variant="success" icon="check" onClick={() => markPaid(p)}>Ödendi</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
};

export default PayoutsPage;
