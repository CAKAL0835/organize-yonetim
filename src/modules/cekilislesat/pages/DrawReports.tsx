import { useEffect, useMemo, useState } from 'react';
import { Draw, Listing, SETTING_DEFAULTS, Settings, describeError, drawScheduleText, fetchCompletedDraws, fetchPlannedDraws, fetchRecentDraws, fetchSettings, formatUsd } from '../lib/data';
import { Badge, Button, Card, EmptyState, PageTitle, ProgressBar, Tabs, useDialog } from '../ui';
import { useCs } from '../App';

type Tab = 'planned' | 'completed';

const fmtDate = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('tr-TR');
};

// Çekiliş raporu: planlanan çekilişler (tarihe göre en yakından uzağa) ve yapılmış çekilişler (kazananla birlikte).
export default function DrawReports() {
  const { go } = useCs();
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('planned');
  const [planned, setPlanned] = useState<Listing[]>([]);
  const [completed, setCompleted] = useState<Listing[]>([]);
  const [draws, setDraws] = useState<Draw[]>([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<Settings>({ ...SETTING_DEFAULTS });

  useEffect(() => {
    (async () => {
      try {
        const [p, c, d] = await Promise.all([fetchPlannedDraws(), fetchCompletedDraws(), fetchRecentDraws(200)]);
        fetchSettings().then(setSettings).catch(() => {});
        setPlanned(p);
        setCompleted(c);
        setDraws(d);
      } catch (e) {
        dialog.alert('Hata', describeError(e));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const winners = useMemo(() => new Map(draws.map((d) => [d.listingId, d])), [draws]);
  const list = tab === 'planned' ? planned : completed;
  const soldOutCount = planned.filter((l) => l.status === 'sold_out').length;

  return (
    <>
      <PageTitle title="Çekiliş Raporu" />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'planned', label: `Planlanan (${planned.length})` },
          { id: 'completed', label: `Yapılmış (${completed.length})` }
        ]}
      />
      {tab === 'planned' && soldOutCount > 0 && (
        <button onClick={() => go('results')} className="w-full text-left mb-4 rounded-xl border border-cs-orange bg-orange-50 p-3 text-sm font-semibold text-cs-navy">
          {soldOutCount} çekilişin biletleri tükendi; çekilişi yönetmek için tıklayın →
        </button>
      )}
      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && list.length === 0 && <EmptyState text={tab === 'planned' ? 'Planlanan çekiliş yok' : 'Henüz yapılmış çekiliş yok'} />}

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((l) => {
          const w = winners.get(l.id);
          const date = tab === 'planned' ? drawScheduleText(l, settings) : fmtDate(l.drawn_at);
          return (
            <Card key={l.id} className="space-y-1.5">
              <div className="flex gap-2 flex-wrap">
                <Badge tone={l.status === 'active' ? 'success' : 'navy'}>{l.status === 'sold_out' ? 'Biletler tükendi' : l.status === 'drawn' ? 'Çekiliş yapıldı' : 'Yayında'}</Badge>
                <Badge tone="muted">{date ? `${tab === 'planned' ? 'Çekiliş' : 'Yapıldı'}: ${date}` : 'Tarih belirlenmedi'}</Badge>
              </div>
              <h3 className="font-bold text-cs-navy">{l.title}</h3>
              <p className="text-sm text-cs-muted">Satıcı: {l.seller_name}</p>
              <p className="text-sm text-cs-muted">
                Bilet {formatUsd(l.ticket_price)} · satılan {l.tickets_sold.toLocaleString('tr-TR')}/{l.total_tickets.toLocaleString('tr-TR')} · satış {formatUsd(l.ticket_price * l.tickets_sold)}
              </p>
              <ProgressBar value={l.tickets_sold} max={l.total_tickets} height={5} />
              {tab === 'completed' && (
                <p className="text-sm font-bold text-cs-orangeDeep">Kazanan: {w ? `${w.winnerName}${w.ticketNumber ? ` (bilet #${w.ticketNumber})` : ''}` : '—'}</p>
              )}
              <div className="flex gap-2 pt-2">
                <Button variant="secondary" className="flex-1" onClick={() => go('live-draw', l.id)}>
                  Canlı İzle
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => go('edit-listing', l.id)}>
                  Düzenle
                </Button>
                {l.status === 'sold_out' && (
                  <Button className="flex-1" onClick={() => go('results')}>
                    Çekilişi Yap
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
