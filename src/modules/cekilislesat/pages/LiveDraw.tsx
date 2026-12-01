import { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck, Trophy } from 'lucide-react';
import { Listing, fetchListing } from '../lib/data';
import { DrawProof, Verification, fetchDrawProof, verifyDraw } from '../lib/draw-proof';
import { Button, Card, PageTitle, ProgressBar } from '../ui';
import { useCs } from '../App';

const POLL_MS = 5000;
const two = (n: number) => String(n).padStart(2, '0');
function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

const ProofRow = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-cs-surface border border-cs-border p-3">
    <p className="text-[11px] font-semibold text-cs-muted uppercase tracking-wide">{label}</p>
    <p className="font-mono text-xs text-cs-text break-all mt-1">{value || '—'}</p>
  </div>
);

// Canlı çekiliş (yönetim görünümü): geri sayım, sonuç ve "kendin doğrula" kanıtı.
// Çekilişi sistem otomatik yapar; bu ekran yalnızca izler. Çekiliş bitene kadar 5 saniyede bir yenilenir.
export default function LiveDraw({ id }: { id: string }) {
  const { back } = useCs();
  const [listing, setListing] = useState<Listing | null>(null);
  const [proof, setProof] = useState<DrawProof | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [verification, setVerification] = useState<Verification | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [l, p] = await Promise.all([fetchListing(id), fetchDrawProof(id)]);
      setListing(l);
      setProof(p);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (proof) return;
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [proof, load]);

  const drawAt = listing?.draw_at ? new Date(listing.draw_at).getTime() : null;
  const remaining = drawAt !== null ? drawAt - now : null;
  const soldOut = !!listing && listing.tickets_sold >= listing.total_tickets;

  return (
    <>
      <PageTitle title="Canlı Çekiliş" right={<Button variant="secondary" onClick={back}>← Geri</Button>} />
      {loading && <p className="text-sm text-cs-muted">Yükleniyor...</p>}
      {error && <p className="text-sm text-cs-danger mb-3">{error}</p>}

      <div className="space-y-4 max-w-3xl">
        {listing && (
          <Card className="space-y-2">
            <h2 className="text-lg font-bold text-cs-navy">{listing.title}</h2>
            <ProgressBar value={listing.tickets_sold} max={listing.total_tickets} />
            <p className="text-xs text-cs-muted">
              {listing.tickets_sold.toLocaleString('tr-TR')} / {listing.total_tickets.toLocaleString('tr-TR')} bilet
            </p>
          </Card>
        )}

        {listing && !proof && (
          <Card className="text-center space-y-2 py-6">
            {soldOut && remaining !== null ? (
              <>
                <p className="font-semibold text-cs-navy">{remaining > 0 ? 'Çekilişe kalan süre' : 'Çekiliş yapılıyor...'}</p>
                <p className="text-5xl font-bold text-cs-orange font-mono">{countdown(remaining)}</p>
                <p className="text-xs text-cs-muted">Çekiliş {new Date(listing.draw_at as string).toLocaleString('tr-TR')} saatinde sistem tarafından otomatik yapılır.</p>
              </>
            ) : soldOut ? (
              <>
                <p className="font-semibold text-cs-navy">Biletler tükendi</p>
                <p className="text-xs text-cs-muted">Çekiliş saati henüz belirlenmedi. "Çekiliş Sonuçları" ekranından saat verebilirsiniz.</p>
              </>
            ) : (
              <>
                <p className="font-semibold text-cs-navy">Çekiliş tüm biletler satılınca yapılır</p>
                <p className="text-xs text-cs-muted">Biletler tükenince çekiliş saati burada görünür ve geri sayım başlar.</p>
              </>
            )}
          </Card>
        )}

        {proof && (
          <Card className="text-center space-y-1 py-6">
            <Trophy className="w-10 h-10 text-cs-orange mx-auto" />
            <p className="text-xl font-bold text-cs-navy">Kazanan: {proof.winnerName.trim() || 'Kullanıcı'}</p>
            <p className="text-lg font-semibold text-cs-orangeDeep">Kazanan bilet #{proof.winningNumber.toLocaleString('tr-TR')}</p>
            <p className="text-xs text-cs-muted">{new Date(proof.drawnAt).toLocaleString('tr-TR')}</p>
          </Card>
        )}

        {listing?.seed_hash && (
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-cs-navy" />
              <h2 className="font-bold text-cs-navy">Adil çekiliş kanıtı</h2>
            </div>
            <p className="text-xs text-cs-muted">
              1) İlan yayına alınırken gizli bir sayı üretildi ve özeti (mühür) yazıldı; sonradan değiştirilemez. 2) Çekiliş anında bağımsız bir rastgele sayı kaynağı (drand)
              kullanıldı. 3) Kazanan, ikisinin birleşiminden hesaplanır.
            </p>
            <ProofRow label="Mühür (SHA-256)" value={listing.seed_hash} />
            {proof ? (
              <>
                <ProofRow label="Açıklanan tohum" value={proof.seed} />
                <ProofRow label={`drand turu ${proof.round.toLocaleString('tr-TR')} rastgeleliği`} value={proof.randomness} />
                <p className="text-xs text-cs-muted">
                  Bilet sayısı: {proof.ticketCount.toLocaleString('tr-TR')} · Formül: SHA-256(tohum:rastgelelik:ilan no) mod bilet sayısı + 1
                </p>
                <Button onClick={() => setVerification(verifyDraw(proof))}>Kendin doğrula</Button>
                {verification && (
                  <div className={`rounded-xl p-3 text-sm ${verification.matches ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
                    <p className="font-semibold">
                      {verification.matches
                        ? `✓ Doğrulandı: hesaplanan kazanan bilet #${verification.computedNumber}, kayıtla aynı.`
                        : `✗ Doğrulanamadı (hesaplanan bilet #${verification.computedNumber}).`}
                    </p>
                    <p className="text-xs mt-1">{verification.sealOk ? '✓ Tohum, ilan yayına alınırken yazılan mühürle uyuşuyor.' : '✗ Tohum mühürle uyuşmuyor.'}</p>
                  </div>
                )}
              </>
            ) : (
              <p className="flex items-center gap-2 text-xs text-cs-muted">
                <Lock className="w-3.5 h-3.5" /> Tohum çekilişten sonra açıklanır; mühürle eşleştiği doğrulanabilir.
              </p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
