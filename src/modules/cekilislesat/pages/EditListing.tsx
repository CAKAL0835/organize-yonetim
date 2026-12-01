import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CATEGORIES, describeError } from '../lib/data';
import { Badge, Button, Card, Chip, Field, PageTitle, Toggle, inputCls, useDialog } from '../ui';
import { useCs } from '../App';

type Status = 'pending' | 'active' | 'rejected' | 'sold_out' | 'drawn' | 'cancelled';

const STATUS_LABEL: Record<Status, string> = {
  pending: 'Onay bekliyor',
  active: 'Yayında',
  rejected: 'Reddedildi',
  sold_out: 'Biletler bitti',
  drawn: 'Çekiliş yapıldı',
  cancelled: 'İptal'
};

interface Form {
  title: string;
  description: string;
  category: string;
  brand: string;
  model: string;
  year: string;
  color: string;
  size: string;
  km: string;
  warranty: boolean;
  delivery_method: 'cargo' | 'pickup';
  delivery_address: string;
  target_amount: string;
  ticket_price: string;
  status: Status;
  draw_date: string;
  draw_delay_days: string;
}

interface Photo {
  id: string;
  url: string;
}

// Çekiliş (ilan) verilerinin tamamı: metinler, kategori, ürün bilgileri, teslimat, fiyat ve durum, fotoğrafların silinmesi.
// Satılmış bileti olan ilanın fiyat ve hedef tutarı değiştirilemez (alıcılar etkilenmesin).
export default function EditListing({ id }: { id: string }) {
  const { back } = useCs();
  const dialog = useDialog();
  const [form, setForm] = useState<Form | null>(null);
  const [sold, setSold] = useState(0);
  const [origDrawDate, setOrigDrawDate] = useState('');
  const [origDelay, setOrigDelay] = useState('');
  const [total, setTotal] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('listings').select('*, listing_images(id, url, position)').eq('id', id).single();
      if (error) throw error;
      const l = data as Record<string, unknown> & { listing_images?: { id: string; url: string; position: number }[] };
      setSold(Number(l.tickets_sold));
      setTotal(Number(l.total_tickets));
      setPhotos((l.listing_images ?? []).sort((a, b) => a.position - b.position).map(({ id: pid, url }) => ({ id: pid, url })));
      const drawDate = l.draw_date ? String(l.draw_date).slice(0, 10) : '';
      const delay = l.draw_delay_days == null ? '' : String(l.draw_delay_days);
      setForm({
        title: String(l.title ?? ''),
        description: String(l.description ?? ''),
        category: String(l.category ?? ''),
        brand: String(l.brand ?? ''),
        model: String(l.model ?? ''),
        year: l.year == null ? '' : String(l.year),
        color: String(l.color ?? ''),
        size: String(l.size ?? ''),
        km: l.km == null ? '' : String(l.km),
        warranty: !!l.warranty,
        delivery_method: l.delivery_method === 'pickup' ? 'pickup' : 'cargo',
        delivery_address: String(l.delivery_address ?? ''),
        target_amount: String(l.target_amount ?? ''),
        ticket_price: String(l.ticket_price ?? ''),
        status: l.status as Status,
        draw_date: drawDate,
        draw_delay_days: delay
      });
      setOrigDelay(delay);
      setOrigDrawDate(drawDate);
    } catch (e) {
      dialog.alert('Çekiliş okunamadı', describeError(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const removePhoto = async (p: Photo) => {
    if (!(await dialog.confirm('Fotoğrafı sil', 'Bu fotoğraf ilandan kaldırılsın mı?', { confirmLabel: 'Sil', danger: true }))) return;
    const { error } = await supabase.from('listing_images').delete().eq('id', p.id);
    if (error) return dialog.alert('Silinemedi', describeError(error));
    setPhotos((list) => list.filter((x) => x.id !== p.id));
  };

  const save = async () => {
    if (!form) return;
    if (!form.title.trim() || !form.description.trim()) return dialog.alert('Eksik bilgi', 'Başlık ve açıklama boş olamaz');
    const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
    const year = num(form.year);
    const km = num(form.km);
    if ((year !== null && !Number.isFinite(year)) || (km !== null && !Number.isFinite(km))) return dialog.alert('Hatalı değer', 'Yıl ve kilometre sayı olmalı');

    const patch: Record<string, unknown> = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      brand: form.brand.trim() || null,
      model: form.model.trim() || null,
      year: year === null ? null : Math.round(year),
      color: form.color.trim() || null,
      size: form.size.trim() || null,
      km: km === null ? null : Math.round(km),
      warranty: form.warranty,
      delivery_method: form.delivery_method,
      delivery_address: form.delivery_address.trim() || null,
      status: form.status
    };
    const dd = form.draw_date.trim();
    if (dd && !/^\d{4}-\d{2}-\d{2}$/.test(dd)) return dialog.alert('Hatalı tarih', 'Tarih geçersiz');
    if (dd && Number.isNaN(new Date(dd).getTime())) return dialog.alert('Hatalı tarih', 'Geçerli bir tarih girin');
    if (dd !== origDrawDate) patch.draw_date = dd ? new Date(`${dd}T12:00:00Z`).toISOString() : null;
    const delay = form.draw_delay_days.trim();
    if (delay && (!/^\d{1,3}$/.test(delay) || Number(delay) > 365)) return dialog.alert('Hatalı değer', 'Çekiliş günü 0 ile 365 arasında tam sayı olmalı');
    if (delay !== origDelay) patch.draw_delay_days = delay ? Number(delay) : null;

    if (sold === 0) {
      const target = num(form.target_amount);
      const price = num(form.ticket_price);
      if (target === null || price === null || !(target > 0) || !(price > 0)) return dialog.alert('Hatalı değer', 'Hedef tutar ve bilet fiyatı sıfırdan büyük olmalı');
      if (price > target) return dialog.alert('Hatalı değer', 'Bilet fiyatı hedef tutardan büyük olamaz');
      const count = Math.ceil(target / price);
      if (count > 10000000) return dialog.alert('Hatalı değer', 'Bilet sayısı çok fazla; bilet fiyatını artırın');
      patch.target_amount = target;
      patch.ticket_price = price;
      patch.total_tickets = count;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase.from('listings').update(patch).eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Kaydedilemedi: yetkiniz yok ya da kayıt bulunamadı');
      dialog.alert('Kaydedildi', 'Çekiliş bilgileri güncellendi.');
      load();
    } catch (e) {
      dialog.alert('Kaydedilemedi', describeError(e));
    } finally {
      setSaving(false);
    }
  };

  const input = (label: string, field: keyof Form, opts?: { multiline?: boolean; numeric?: boolean; type?: string; hint?: string }) => (
    <Field label={label} hint={opts?.hint}>
      {opts?.multiline ? (
        <textarea className={`${inputCls} min-h-[100px]`} value={String(form?.[field] ?? '')} onChange={(e) => set(field, e.target.value as never)} />
      ) : (
        <input
          className={inputCls}
          type={opts?.type ?? 'text'}
          inputMode={opts?.numeric ? 'decimal' : undefined}
          value={String(form?.[field] ?? '')}
          onChange={(e) => set(field, e.target.value as never)}
        />
      )}
    </Field>
  );

  return (
    <>
      <PageTitle title="Çekiliş Düzenle" right={<Button variant="secondary" onClick={back}>← Geri</Button>} />
      {loading && <p className="text-sm text-cs-muted">Yükleniyor...</p>}
      {form && (
        <div className="space-y-4">
          <Card className="space-y-2">
            <div className="flex gap-2">
              <Badge tone="navy">{STATUS_LABEL[form.status]}</Badge>
              <Badge tone="muted">
                Satılan {sold}/{total}
              </Badge>
            </div>
            <p className="text-xs text-cs-muted">Satılmış bileti olan çekilişte fiyat ve hedef tutar değiştirilemez; alıcıların ödediği tutar sabit kalır.</p>
          </Card>

          {photos.length > 0 && (
            <Card className="space-y-2">
              <h2 className="font-bold text-cs-navy">Fotoğraflar</h2>
              <div className="flex flex-wrap gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative w-24 h-24">
                    <a href={p.url} target="_blank" rel="noreferrer">
                      <img src={p.url} alt="" className="w-24 h-24 rounded-xl object-cover bg-cs-border" />
                    </a>
                    <button
                      onClick={() => removePhoto(p)}
                      aria-label="Fotoğrafı sil"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-cs-navyDeep/80 text-white flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card className="space-y-3">
            <h2 className="font-bold text-cs-navy">Ürün bilgileri</h2>
            {input('Başlık', 'title')}
            {input('Açıklama', 'description', { multiline: true })}
            <div className="space-y-1">
              <span className="block text-[13px] font-semibold text-cs-navy">Kategori</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <Chip key={c.key} active={form.category === c.key} onClick={() => set('category', c.key)}>
                    {c.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {input('Marka', 'brand')}
              {input('Model', 'model')}
              {input('Yıl', 'year', { numeric: true })}
              {input('Renk', 'color')}
              {input('Boyut', 'size')}
              {input('Kilometre', 'km', { numeric: true })}
            </div>
            <Toggle label="Garanti var" checked={form.warranty} onChange={(v) => set('warranty', v)} />
          </Card>

          <Card className="space-y-3">
            <h2 className="font-bold text-cs-navy">Teslimat</h2>
            <div className="flex gap-2">
              <Chip active={form.delivery_method === 'cargo'} onClick={() => set('delivery_method', 'cargo')}>
                Kargo
              </Chip>
              <Chip active={form.delivery_method === 'pickup'} onClick={() => set('delivery_method', 'pickup')}>
                Elden
              </Chip>
            </div>
            {input('Adres', 'delivery_address', { multiline: true })}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-bold text-cs-navy">Bilet ve durum</h2>
            {input('Otomatik çekiliş günü: biletler tükendikten kaç gün sonra (boş = genel ayar)', 'draw_delay_days', {
              numeric: true,
              hint: 'Biletler zaten tükendiyse çekiliş saatini "Çekiliş Sonuçları" ekranından değiştirin.'
            })}
            {input('İlan son geçerlilik tarihi', 'draw_date', {
              type: 'date',
              hint: 'Bu tarihe kadar biletler bitmezse ilan kapanır ve ödemeler iade edilir.'
            })}
            {sold === 0 ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {input('Hedef tutar ($)', 'target_amount', { numeric: true })}
                {input('Bilet fiyatı ($)', 'ticket_price', { numeric: true, hint: 'Toplam bilet sayısı bu iki değerden otomatik hesaplanır (en fazla 10.000.000).' })}
              </div>
            ) : (
              <p className="text-xs text-cs-muted">
                Hedef ${form.target_amount} · bilet ${form.ticket_price} · {total} bilet (satılmış bilet olduğu için kilitli)
              </p>
            )}
            <div className="space-y-1">
              <span className="block text-[13px] font-semibold text-cs-navy">Durum</span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                  <Chip key={s} active={form.status === s} onClick={() => set('status', s)}>
                    {STATUS_LABEL[s]}
                  </Chip>
                ))}
              </div>
              <p className="text-xs text-cs-muted">Dikkat: "Çekiliş yapıldı" ve "Biletler bitti" durumları çekiliş sonucunu etkiler; yalnızca hatayı düzeltmek için değiştirin.</p>
            </div>
          </Card>

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={back}>
              Vazgeç
            </Button>
            <Button className="flex-1" loading={saving} onClick={save}>
              Kaydet
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
