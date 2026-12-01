import { useCallback, useEffect, useState } from 'react';
import { MAX_SLIDES, Slide, deleteSlide, describeError, fetchAllSlides, saveSlide } from '../lib/data';
import { Badge, Button, Card, EmptyState, Field, PageTitle, Toggle, inputCls, useDialog } from '../ui';
import { ImageField } from '../ImageField';

interface Draft {
  id: string | null;
  title: string;
  body: string;
  image_url: string;
  link_url: string;
  position: string;
  is_active: boolean;
}

const EMPTY: Draft = { id: null, title: '', body: '', image_url: '', link_url: '', position: '0', is_active: true };

// Ana sayfa slider'ı: reklam, sponsor ve çekiliş duyuruları. En fazla 10 etkin kayıt, 5 saniyede bir döner.
export default function Slides() {
  const dialog = useDialog();
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setSlides(await fetchAllSlides());
    } catch (e) {
      dialog.alert('Slider okunamadı', `${describeError(e)}\n\nsupabase/migrations/007_limits_content_slides.sql çalıştırıldı mı?`);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeCount = slides.filter((s) => s.is_active).length;

  const save = async () => {
    if (!draft) return;
    if (!draft.title.trim() && !draft.image_url.trim()) return dialog.alert('Eksik bilgi', 'En az bir başlık ya da görsel ekleyin');
    const link = draft.link_url.trim();
    if (link && !/^(https:\/\/\S+|\/\S*)$/i.test(link)) return dialog.alert('Hatalı bağlantı', 'Bağlantı https:// ile başlamalı (ya da uygulama içi yol, örn. /listings)');
    const position = parseInt(draft.position, 10);
    if (!Number.isFinite(position)) return dialog.alert('Hatalı sıra', 'Sıra bir sayı olmalı');
    const wasActive = draft.id ? slides.find((s) => s.id === draft.id)?.is_active : false;
    if (draft.is_active && !wasActive && activeCount >= MAX_SLIDES) return dialog.alert('Sınır', `En fazla ${MAX_SLIDES} etkin kayıt olabilir. Birini kapatın ya da silin.`);

    setSaving(true);
    try {
      await saveSlide(draft.id, { title: draft.title.trim(), body: draft.body.trim(), image_url: draft.image_url.trim(), link_url: link, position, is_active: draft.is_active });
      setDraft(null);
      await load();
    } catch (e) {
      dialog.alert('Kaydedilemedi', `${describeError(e)}\n\nsupabase/migrations/007_limits_content_slides.sql çalıştırıldı mı?`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Slide) => {
    if (!(await dialog.confirm('Slider kaydını sil', `"${s.title || 'Görselli kayıt'}" silinsin mi?`, { confirmLabel: 'Sil', danger: true }))) return;
    try {
      await deleteSlide(s.id);
      await load();
    } catch (e) {
      dialog.alert('Silinemedi', describeError(e));
    }
  };

  return (
    <>
      <PageTitle
        title="Ana Sayfa Slider"
        hint={`Reklam, sponsor ve çekiliş duyuruları. Ana sayfada banner'ın altında 5 saniyede bir döner. En fazla ${MAX_SLIDES} etkin kayıt (şu an ${activeCount}). Sıra küçükten büyüğe.`}
        right={!draft && <Button onClick={() => setDraft({ ...EMPTY, position: String(slides.length) })}>Yeni kayıt ekle</Button>}
      />

      {draft && (
        <Card className="space-y-3 mb-5">
          <h2 className="font-bold text-cs-navy">{draft.id ? 'Kaydı düzenle' : 'Yeni kayıt'}</h2>
          <Field label="Başlık">
            <input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </Field>
          <Field label="Kısa metin">
            <textarea className={`${inputCls} min-h-[80px]`} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </Field>
          <Field label="Tıklanınca açılacak bağlantı (isteğe bağlı)">
            <input className={inputCls} value={draft.link_url} onChange={(e) => setDraft({ ...draft, link_url: e.target.value })} />
          </Field>
          <Field label="Sıra (küçük önce)">
            <input className={inputCls} inputMode="numeric" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} />
          </Field>
          <ImageField
            label="Görsel"
            value={draft.image_url}
            onChange={(url) => setDraft({ ...draft, image_url: url })}
            folder="slides"
            aspect={[2, 1]}
            emptyHint="Bir görsel seçin (yoksa yalnızca başlık ve metin gösterilir)."
          />
          <Toggle label="Ana sayfada göster" checked={draft.is_active} onChange={(on) => setDraft({ ...draft, is_active: on })} />
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setDraft(null)}>
              Vazgeç
            </Button>
            <Button className="flex-1" loading={saving} onClick={save}>
              Kaydet
            </Button>
          </div>
        </Card>
      )}

      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && slides.length === 0 && <EmptyState text="Henüz slider kaydı yok" />}
      <div className="grid gap-3 md:grid-cols-2">
        {slides.map((s) => (
          <Card key={s.id} className="space-y-1.5">
            {!!s.image_url && <img src={s.image_url} alt="" className="w-full aspect-[2/1] object-cover rounded-xl" />}
            <div className="flex gap-2">
              <Badge tone={s.is_active ? 'success' : 'muted'}>{s.is_active ? 'Gösteriliyor' : 'Kapalı'}</Badge>
              <Badge tone="navy">Sıra {s.position}</Badge>
            </div>
            <h3 className="font-bold text-cs-navy">{s.title || '(başlıksız)'}</h3>
            {!!s.body && <p className="text-xs text-cs-muted">{s.body}</p>}
            {!!s.link_url && <p className="text-xs text-cs-muted break-all">Bağlantı: {s.link_url}</p>}
            <div className="flex gap-3 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() =>
                  setDraft({ id: s.id, title: s.title, body: s.body, image_url: s.image_url, link_url: s.link_url, position: String(s.position), is_active: s.is_active })
                }
              >
                Düzenle
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => remove(s)}>
                Sil
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
