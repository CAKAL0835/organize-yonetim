import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Listing, ListingStatus, cancelListing, categoryLabel, describeError, fetchAllListings, formatUsd } from '../lib/data';
import { Badge, Button, Card, Chip, EmptyState, PageTitle, ProgressBar, Tone, useDialog } from '../ui';
import { useCs } from '../App';

export const STATUS: Record<ListingStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Onay bekliyor', tone: 'orange' },
  active: { label: 'Yayında', tone: 'success' },
  rejected: { label: 'Reddedildi', tone: 'muted' },
  sold_out: { label: 'Biletler bitti', tone: 'navy' },
  drawn: { label: 'Çekiliş yapıldı', tone: 'navy' },
  cancelled: { label: 'İptal', tone: 'muted' }
};

const FILTERS: (ListingStatus | 'all')[] = ['all', 'pending', 'active', 'sold_out', 'drawn', 'rejected', 'cancelled'];

// Tüm ilanlar: durum süzgeci, arama, düzenleme ve satılmamış ilanı yayından kaldırma.
export default function AllListings() {
  const { go } = useCs();
  const dialog = useDialog();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ListingStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setListings(await fetchAllListings());
    } catch (e) {
      dialog.alert('Hata', describeError(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => (filter === 'all' || l.status === filter) && (!q || l.title.toLowerCase().includes(q) || l.seller_name.toLowerCase().includes(q)));
  }, [listings, filter, query]);

  const cancel = async (l: Listing) => {
    if (!(await dialog.confirm('İlanı iptal et', `"${l.title}" yayından kaldırılsın mı?`, { confirmLabel: 'İptal Et', danger: true }))) return;
    setBusyId(l.id);
    try {
      await cancelListing(l.id);
      await load();
    } catch (e) {
      dialog.alert('Hata', describeError(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageTitle title="Tüm İlanlar" hint="Son 200 ilan" />
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-cs-muted absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Başlık veya satıcı ara..."
          className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-cs-border text-sm focus:outline-none focus:ring-2 focus:ring-cs-orange/50"
        />
      </div>
      <div className="flex gap-2 flex-wrap mb-4">
        {FILTERS.map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Tümü' : STATUS[f].label} ({f === 'all' ? listings.length : listings.filter((l) => l.status === f).length})
          </Chip>
        ))}
      </div>

      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && shown.length === 0 && <EmptyState text="Bu durumda ilan yok" />}

      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((l) => (
          <Card key={l.id} className="space-y-1.5">
            <div className="flex gap-2 flex-wrap">
              <Badge tone={STATUS[l.status].tone}>{STATUS[l.status].label}</Badge>
              <Badge tone="navy">{categoryLabel(l.category)}</Badge>
            </div>
            <div className="flex gap-3">
              {l.images[0] && <img src={l.images[0]} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />}
              <div className="min-w-0">
                <h3 className="font-bold text-cs-navy">{l.title}</h3>
                <p className="text-sm text-cs-muted">Satıcı: {l.seller_name}</p>
              </div>
            </div>
            <p className="text-sm text-cs-muted">
              Bilet: {formatUsd(l.ticket_price)} · satılan {l.tickets_sold}/{l.total_tickets} · hedef {formatUsd(l.target_amount)}
            </p>
            <ProgressBar value={l.tickets_sold} max={l.total_tickets} height={5} />
            <div className="flex gap-3 pt-2">
              <Button className="flex-1" onClick={() => go('edit-listing', l.id)}>
                Düzenle
              </Button>
              {(l.status === 'active' || l.status === 'pending') && l.tickets_sold === 0 && (
                <Button variant="secondary" className="flex-1" loading={busyId === l.id} onClick={() => cancel(l)}>
                  İptal Et
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
