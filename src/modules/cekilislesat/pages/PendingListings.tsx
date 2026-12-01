import { useCallback, useEffect, useState } from 'react';
import { Listing, categoryLabel, describeError, fetchPendingListings, formatUsd, reviewListing } from '../lib/data';
import { Badge, Button, Card, EmptyState, PageTitle, inputCls, useDialog } from '../ui';

// İlan onayları: bekleyen ilanları inceleyip onaylama veya ret nedeniyle reddetme.
export default function PendingListings() {
  const dialog = useDialog();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Listing | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      setListings(await fetchPendingListings());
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

  const decide = async (listing: Listing, approve: boolean, why?: string) => {
    setBusyId(listing.id);
    try {
      await reviewListing(listing.id, approve, why);
      setListings((prev) => prev.filter((l) => l.id !== listing.id));
    } catch (e) {
      dialog.alert('Hata', describeError(e));
    } finally {
      setBusyId(null);
    }
  };

  const confirmApprove = async (listing: Listing) => {
    if (await dialog.confirm('İlanı Onayla', `"${listing.title}" yayına alınsın mı?`, { confirmLabel: 'Onayla' })) decide(listing, true);
  };

  const submitReject = async () => {
    if (!rejecting) return;
    if (!reason.trim()) return dialog.alert('Hata', 'Lütfen ret nedenini yazın');
    const target = rejecting;
    const why = reason.trim();
    setRejecting(null);
    setReason('');
    await decide(target, false, why);
  };

  return (
    <>
      <PageTitle title="İlan Onayları" hint="Satıcıların gönderdiği ilanları inceleyin" />
      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && listings.length === 0 && <EmptyState text="Onay bekleyen ilan yok" />}
      <div className="grid gap-4 md:grid-cols-2">
        {listings.map((l) => (
          <Card key={l.id} className="space-y-2">
            {l.images.length > 0 && (
              <div className="flex gap-2 overflow-x-auto">
                {l.images.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="shrink-0">
                    <img src={src} alt="" className="h-44 rounded-xl object-cover" />
                  </a>
                ))}
              </div>
            )}
            <Badge tone="navy">{categoryLabel(l.category)}</Badge>
            <h3 className="text-lg font-bold text-cs-navy">{l.title}</h3>
            <p className="text-sm text-cs-muted">Satıcı: {l.seller_name}</p>
            <p className="text-sm text-cs-text whitespace-pre-line line-clamp-6">{l.description}</p>
            <p className="text-sm text-cs-muted">
              Hedef: {formatUsd(l.target_amount)} · Bilet: {formatUsd(l.ticket_price)} · {l.total_tickets} adet
            </p>
            <p className="text-sm text-cs-muted">
              Teslim: {l.delivery_method === 'cargo' ? 'Kargo' : 'Elden'} · {l.images.length} fotoğraf
              {[l.brand, l.model, l.year].filter(Boolean).length > 0 && ` · ${[l.brand, l.model, l.year].filter(Boolean).join(' ')}`}
            </p>
            <div className="flex gap-3 pt-2">
              <Button variant="secondary" className="flex-1" disabled={busyId === l.id} onClick={() => setRejecting(l)}>
                Reddet
              </Button>
              <Button className="flex-1" loading={busyId === l.id} onClick={() => confirmApprove(l)}>
                Onayla
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {rejecting && (
        <div className="fixed inset-0 z-50 bg-cs-navyDeep/60 flex items-center justify-center p-4" onClick={() => setRejecting(null)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-cs-navy">Ret Nedeni</h3>
            <p className="text-sm text-cs-muted">"{rejecting.title}"</p>
            <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Satıcıya gösterilecek açıklama" className={`${inputCls} min-h-[100px]`} />
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setRejecting(null);
                  setReason('');
                }}
              >
                Vazgeç
              </Button>
              <Button className="flex-1" onClick={submitReject}>
                Reddet
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
