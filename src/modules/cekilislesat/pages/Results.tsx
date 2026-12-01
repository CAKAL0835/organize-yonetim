import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Draw, describeError, fetchRecentDraws, fetchSettings } from '../lib/data';
import { Button, Card, EmptyState, PageTitle, inputCls, useDialog } from '../ui';
import { useCs } from '../App';

interface ReadyListing {
  id: string;
  title: string;
  total_tickets: number;
  draw_at: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
// <input type="datetime-local"> biçimi, cihazın yerel saatinde: YYYY-MM-DDTHH:MM
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const QUICK: { label: string; hours: number }[] = [
  { label: '+1 saat', hours: 1 },
  { label: '+6 saat', hours: 6 },
  { label: '+24 saat', hours: 24 },
  { label: '+3 gün', hours: 72 }
];

// Çekiliş sonuçları: biletleri tükenen ilanların çekiliş saatini yönetme (belirle / değiştir / beklet / hemen başlat)
// ve tamamlanan çekilişler. Kazananı her durumda sistem adil yöntemle seçer; elle kazanan seçimi yoktur.
export default function Results() {
  const { go } = useCs();
  const dialog = useDialog();
  const [ready, setReady] = useState<ReadyListing[]>([]);
  const [results, setResults] = useState<Draw[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [autoMode, setAutoMode] = useState(true);

  const load = useCallback(async () => {
    try {
      const [{ data: soldOut, error }, draws, settings] = await Promise.all([
        supabase.from('listings').select('id, title, total_tickets, draw_at').eq('status', 'sold_out').order('draw_at', { ascending: true, nullsFirst: true }),
        fetchRecentDraws(30),
        fetchSettings()
      ]);
      if (error) throw error;
      setReady((soldOut ?? []) as ReadyListing[]);
      setResults(draws);
      setAutoMode(settings.draw_auto !== '0');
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

  const runDraw = async (listing: ReadyListing) => {
    const ok = await dialog.confirm(
      'Çekilişi Şimdi Başlat',
      `"${listing.title}" çekilişi hemen başlatılsın mı? Kazananı sistem adil yöntemle (mühürlü tohum + drand) bir iki dakika içinde belirler; elle seçim yapılmaz.`,
      { confirmLabel: 'Şimdi Başlat' }
    );
    if (!ok) return;
    setBusyId(listing.id);
    const { error } = await supabase.rpc('admin_start_draw_now', { p_listing_id: listing.id });
    setBusyId(null);
    if (error) return dialog.alert('Hata', `${describeError(error)}\n\nsupabase/migrations/011_automated_draws.sql çalıştırıldı mı?`);
    await load();
    dialog.alert('Başlatıldı', 'Çekiliş saati şimdiye çekildi. Sistem bir iki dakika içinde çekilişi yapıp kazananı bildirecek.');
  };

  const setDrawTime = async (listing: ReadyListing, when: Date | null) => {
    setBusyId(listing.id);
    const { error } = await supabase.rpc('admin_set_draw_time', { p_listing_id: listing.id, p_draw_at: when ? when.toISOString() : null });
    setBusyId(null);
    if (error) return dialog.alert('Hata', `${describeError(error)}\n\nsupabase/migrations/014_draw_mode.sql çalıştırıldı mı?`);
    setInputs((prev) => ({ ...prev, [listing.id]: '' }));
    await load();
    dialog.alert(
      when ? 'Çekiliş saati belirlendi' : 'Çekiliş bekletiliyor',
      when
        ? `Çekiliş ${when.toLocaleString('tr-TR')} saatinde sistem tarafından otomatik yapılacak. Bilet sahiplerine ve satıcıya bildirim gönderildi.`
        : 'Çekiliş saati kaldırıldı; siz yeni saat belirleyene kadar çekiliş yapılmaz. Bilet sahiplerine ve satıcıya bildirim gönderildi.'
    );
  };

  const confirmTime = async (listing: ReadyListing) => {
    const raw = inputs[listing.id] ?? '';
    const when = raw ? new Date(raw) : null;
    if (!when || Number.isNaN(when.getTime())) return dialog.alert('Hatalı tarih', 'Lütfen tarih ve saat seçin.');
    if (when.getTime() < Date.now()) return dialog.alert('Hatalı tarih', 'Çekiliş saati geçmişte olamaz. Hemen yapmak için "Çekilişi Şimdi Başlat" düğmesini kullanın.');
    const ok = await dialog.confirm(
      'Çekiliş saatini kaydet',
      `"${listing.title}" çekilişi ${when.toLocaleString('tr-TR')} saatinde yapılsın mı? Bilet sahiplerine ve satıcıya bildirim gider.`,
      { confirmLabel: 'Kaydet' }
    );
    if (ok) setDrawTime(listing, when);
  };

  const holdDraw = async (listing: ReadyListing) => {
    const ok = await dialog.confirm('Çekilişi beklet', `"${listing.title}" çekilişinin saati kaldırılsın mı? Siz yeni saat belirleyene kadar çekiliş yapılmaz.`, {
      confirmLabel: 'Beklet',
      danger: true
    });
    if (ok) setDrawTime(listing, null);
  };

  return (
    <>
      <PageTitle title="Çekiliş Sonuçları" />
      {loading && <EmptyState text="Yükleniyor..." />}

      <div className="rounded-xl border border-cs-orange bg-[#FFF4EA] p-4 space-y-1 mb-5">
        <p className="font-bold text-cs-navy text-sm">{autoMode ? 'Mod: OTOMATİK' : 'Mod: MANUEL'}</p>
        <p className="text-sm text-cs-navy">
          {autoMode
            ? 'Biletler tükenince çekiliş saatini sistem belirler, herkese duyurur ve o saatte çekilişi kendiliğinden yapıp kazananı açıklar. Gerekirse aşağıdan saati değiştirebilir, bekletebilir veya hemen başlatabilirsiniz.'
            : 'Biletleri tükenen çekilişlerin saatini siz belirlersiniz. Belirlediğiniz saatte çekilişi sistem otomatik ve adil yöntemle yapar.'}
        </p>
        <button onClick={() => go('app-settings')} className="text-sm font-semibold text-cs-orange">
          Modu değiştir (Uygulama Ayarları → Çekiliş zamanlaması) →
        </button>
      </div>

      <h2 className="text-lg font-bold text-cs-navy mb-2">Çekilişi Bekleyenler ({ready.length})</h2>
      {!loading && ready.length === 0 && <EmptyState text="Tüm biletleri satılıp çekilişi bekleyen ilan yok" />}
      <div className="grid gap-3 md:grid-cols-2 mb-6">
        {ready.map((l) => (
          <Card key={l.id} className="space-y-2">
            <h3 className="font-bold text-cs-navy">{l.title}</h3>
            <p className="text-sm text-cs-muted">{l.total_tickets} bilet satıldı</p>
            <p className={`text-sm ${l.draw_at ? 'text-cs-muted' : 'text-cs-orange font-semibold'}`}>
              {l.draw_at ? `Çekiliş saati: ${new Date(l.draw_at).toLocaleString('tr-TR')} (otomatik yapılacak)` : 'Çekiliş saati belirlenmedi; siz saat verene kadar çekiliş yapılmaz'}
            </p>
            <p className="text-[13px] font-semibold text-cs-navy pt-1">{l.draw_at ? 'Saati değiştir' : 'Çekiliş saatini belirle'}</p>
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button
                  key={q.label}
                  className="px-3 py-1.5 rounded-full border border-cs-navy text-cs-navy text-xs font-semibold hover:bg-cs-surface"
                  onClick={() => setInputs((prev) => ({ ...prev, [l.id]: toLocalInput(new Date(Date.now() + q.hours * 3600000)) }))}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <input type="datetime-local" className={inputCls} value={inputs[l.id] ?? ''} onChange={(e) => setInputs((prev) => ({ ...prev, [l.id]: e.target.value }))} />
            <Button className="w-full" loading={busyId === l.id} onClick={() => confirmTime(l)}>
              Saati Kaydet
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => go('live-draw', l.id)}>
                Canlı İzle
              </Button>
              {!!l.draw_at && (
                <Button variant="secondary" className="flex-1" onClick={() => holdDraw(l)}>
                  Beklet
                </Button>
              )}
            </div>
            <Button variant="secondary" className="w-full" loading={busyId === l.id} onClick={() => runDraw(l)}>
              Çekilişi Şimdi Başlat
            </Button>
          </Card>
        ))}
      </div>

      <h2 className="text-lg font-bold text-cs-navy mb-2">Tamamlananlar ({results.length})</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {results.map((r) => (
          <Card key={r.listingId} className="space-y-1.5">
            <h3 className="font-bold text-cs-navy">{r.title}</h3>
            <p className="text-sm text-cs-muted">
              Kazanan: {r.winnerName}
              {r.ticketNumber !== null ? ` · Bilet #${r.ticketNumber}` : ''}
            </p>
            <p className="text-sm text-cs-muted">{new Date(r.drawnAt).toLocaleString('tr-TR')}</p>
            <Button variant="secondary" className="w-full" onClick={() => go('live-draw', r.listingId)}>
              Canlı Çekilişi ve Kanıtı Gör
            </Button>
          </Card>
        ))}
      </div>
    </>
  );
}
