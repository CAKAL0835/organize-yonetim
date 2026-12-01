import React, { useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { api, fmtDate, GiftOrderRow } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Badge, Button, Card, Confirm, ErrorBox, Field, inputCls, PageTitle, Td, Th, useToast } from '../ui';

interface Product {
  id: string;
  titles: Record<string, string>;
  descriptions: Record<string, string>;
  category: string;
  price_cents: number;
  currency: string;
  image_url: string;
  supplier_name: string;
  supplier_url: string;
  needs_design: boolean;
  is_active: boolean;
  is_sample: boolean;
  sort_order: number;
  isNew?: boolean;
}

const categories: [string, string][] = [
  ['flowers', 'Çiçek'],
  ['sweets', 'Tatlı'],
  ['keepsake', 'Hatıra'],
  ['personalized', 'Kişiye özel'],
  ['experience', 'Deneyim'],
  ['other', 'Diğer']
];
const statuses: [GiftOrderRow['status'], string][] = [
  ['selected', 'Seçildi (ödeme bekliyor)'],
  ['paid', 'Ödendi'],
  ['preparing', 'Hazırlanıyor'],
  ['shipped', 'Yolda'],
  ['delivered', 'Teslim edildi'],
  ['cancelled', 'İptal']
];
const MAX_BYTES = 3 * 1024 * 1024;
const money = (cents: number, cur: string) => `${(cents / 100).toFixed(2)} ${cur}`;

export default function GiftsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'products' | 'orders'>('products');
  const [error, setError] = useState('');

  return (
    <div className="space-y-6 max-w-5xl">
      <PageTitle
        title="Hediye marketi"
        hint="Ürünleri buradan ekler, fiyatlandırır ve kapatırsınız. Ödeme sistemi henüz bağlı değil: kullanıcıların seçimleri 'Seçimler' sekmesinde birikir."
      />
      <div className="flex gap-2">
        {(['products', 'orders'] as const).map((t) => (
          <Button key={t} variant={tab === t ? 'primary' : 'ghost'} onClick={() => { setTab(t); setError(''); }}>
            {t === 'products' ? 'Ürünler' : 'Seçimler'}
          </Button>
        ))}
      </div>
      <ErrorBox message={error} />
      {tab === 'products' ? <Products onError={setError} toast={toast} /> : <Orders onError={setError} toast={toast} />}
    </div>
  );
}

function Products({ onError, toast }: { onError: (m: string) => void; toast: (m: string, ok?: boolean) => void }) {
  const [list, setList] = useState<Product[] | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  const load = () =>
    supabase
      .from('gift_products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (error) onError(error.message);
        else setList((data ?? []) as Product[]);
      });
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!list) return <p className="text-ink-400">Yükleniyor...</p>;

  const patch = (id: string, p: Partial<Product>) => setList(list.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const text = (id: string, field: 'titles' | 'descriptions', lang: 'tr' | 'en', value: string) => {
    const cur = list.find((x) => x.id === id)!;
    patch(id, { [field]: { ...cur[field], [lang]: value } } as Partial<Product>);
  };
  const add = () =>
    setList([
      ...list,
      {
        id: crypto.randomUUID(),
        titles: { tr: '', en: '' },
        descriptions: { tr: '', en: '' },
        category: 'other',
        price_cents: 0,
        currency: 'TRY',
        image_url: '',
        supplier_name: '',
        supplier_url: '',
        needs_design: false,
        is_active: false,
        is_sample: false,
        sort_order: (list.length ? list[list.length - 1].sort_order : 0) + 10,
        isNew: true
      }
    ]);

  const upload = async (id: string, file: File) => {
    onError('');
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return onError('Yalnızca PNG, JPG veya WebP yükleyin.');
    if (file.size > MAX_BYTES) return onError('Görsel en fazla 3 MB olabilir.');
    setUploading(id);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: e } = await supabase.storage.from('gifts').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
      if (e) throw new Error(e.message);
      patch(id, { image_url: supabase.storage.from('gifts').getPublicUrl(path).data.publicUrl });
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const save = async (p: Product) => {
    onError('');
    if (!p.titles.tr?.trim() && !p.titles.en?.trim()) return onError('En az bir dilde ürün adı yazın.');
    if (p.supplier_url.trim() && !/^[a-z][a-z0-9+.-]*:\/\//i.test(p.supplier_url.trim())) p = { ...p, supplier_url: `https://${p.supplier_url.trim()}` };
    if (p.supplier_url && !/^https?:\/\//i.test(p.supplier_url)) return onError('Tedarikçi bağlantısı http:// veya https:// ile başlamalı.');
    if (p.currency.length !== 3) return onError('Para birimi 3 harfli olmalı (ör. TRY, EUR, USD).');
    setSaving(p.id);
    const { isNew, ...row } = p;
    const { error } = await supabase.from('gift_products').upsert({ ...row, currency: p.currency.toUpperCase(), is_sample: isNew ? false : p.is_sample });
    setSaving(null);
    if (error) return onError(error.message);
    toast('Ürün kaydedildi.');
    await load();
  };

  const remove = async (p: Product) => {
    if (p.isNew) return setList(list.filter((x) => x.id !== p.id));
    const { error } = await supabase.from('gift_products').delete().eq('id', p.id);
    if (error) {
      onError(/foreign key|violates/i.test(error.message) ? 'Bu ürünü seçen kullanıcılar var; silmek yerine "Yayında" kutusunu kapatın.' : error.message);
      return;
    }
    toast('Ürün silindi.');
    await load();
  };

  return (
    <div className="space-y-4">
      {list.some((p) => p.is_sample) && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
          "Örnek" etiketli ürünler ve fiyatları yer tutucudur. Gerçek ürünlerinizi ekleyip bunları kapatın ya da düzenleyin; kullanıcılar yalnızca "Yayında" olanları görür.
        </p>
      )}
      {list.map((p) => (
        <Card key={p.id} className="p-5">
          <div className="flex gap-4 flex-col md:flex-row">
            <div className="w-full md:w-44 shrink-0">
              <div className="aspect-[16/9] rounded-lg bg-ink-100 overflow-hidden flex items-center justify-center text-xs text-ink-400">
                {p.image_url ? <img src={p.image_url} alt="" className="w-full h-full object-cover" /> : 'Görsel yok'}
              </div>
              <label className="mt-2 flex items-center justify-center gap-2 text-sm text-brand-700 cursor-pointer hover:underline">
                <Upload className="w-4 h-4" />
                {uploading === p.id ? 'Yükleniyor...' : 'Görsel yükle'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(p.id, e.target.files[0])} />
              </label>
            </div>
            <div className="flex-1 min-w-0 space-y-3">
              <div className="grid md:grid-cols-2 gap-3">
                <Field label="Ad (Türkçe)">
                  <input value={p.titles.tr ?? ''} onChange={(e) => text(p.id, 'titles', 'tr', e.target.value)} className={inputCls} maxLength={80} />
                </Field>
                <Field label="Ad (İngilizce)" hint="Diğer diller için kayıtlı çeviri yoksa İngilizce görünür.">
                  <input value={p.titles.en ?? ''} onChange={(e) => text(p.id, 'titles', 'en', e.target.value)} className={inputCls} maxLength={80} />
                </Field>
                <Field label="Açıklama (Türkçe)">
                  <textarea value={p.descriptions.tr ?? ''} onChange={(e) => text(p.id, 'descriptions', 'tr', e.target.value)} rows={2} className={inputCls} maxLength={300} />
                </Field>
                <Field label="Açıklama (İngilizce)">
                  <textarea value={p.descriptions.en ?? ''} onChange={(e) => text(p.id, 'descriptions', 'en', e.target.value)} rows={2} className={inputCls} maxLength={300} />
                </Field>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Field label="Kategori">
                  <select value={p.category} onChange={(e) => patch(p.id, { category: e.target.value })} className={inputCls}>
                    {categories.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Fiyat">
                  <input type="number" min={0} step="0.01" value={(p.price_cents / 100).toString()} onChange={(e) => patch(p.id, { price_cents: Math.max(0, Math.round(Number(e.target.value) * 100) || 0) })} className={inputCls} />
                </Field>
                <Field label="Para birimi">
                  <input value={p.currency} onChange={(e) => patch(p.id, { currency: e.target.value.toUpperCase().slice(0, 3) })} className={inputCls} />
                </Field>
                <Field label="Sıra">
                  <input type="number" value={p.sort_order} onChange={(e) => patch(p.id, { sort_order: Number(e.target.value) || 0 })} className={inputCls} />
                </Field>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <Field label="Tedarikçi adı (yalnızca sizde görünür)">
                  <input value={p.supplier_name} onChange={(e) => patch(p.id, { supplier_name: e.target.value })} className={inputCls} maxLength={120} />
                </Field>
                <Field label="Tedarikçi bağlantısı (yalnızca sizde görünür)">
                  <input value={p.supplier_url} onChange={(e) => patch(p.id, { supplier_url: e.target.value })} placeholder="https://" className={inputCls} />
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-sm text-ink-700">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={p.is_active} onChange={(e) => patch(p.id, { is_active: e.target.checked })} /> Yayında
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={p.needs_design} onChange={(e) => patch(p.id, { needs_design: e.target.checked })} /> Kişiye özel tasarım gerekir
                  </label>
                  {p.is_sample && <Badge tone="amber">Örnek</Badge>}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => (p.isNew ? remove(p) : setToDelete(p))} aria-label="Sil"><Trash2 className="w-4 h-4 text-red-600" /></Button>
                  <Button onClick={() => save(p)} disabled={saving === p.id}>{saving === p.id ? 'Kaydediliyor...' : 'Kaydet'}</Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ))}
      <Button variant="ghost" onClick={add}>+ Ürün ekle</Button>
      {toDelete && (
        <Confirm
          danger
          title="Ürün silinsin mi?"
          body={`"${toDelete.titles.tr || toDelete.titles.en}" kalıcı olarak silinecek. Bir kullanıcı bu ürünü seçtiyse silinemez; onun yerine "Yayında" kutusunu kapatın.`}
          confirmLabel="Sil"
          onConfirm={() => remove(toDelete)}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

function Orders({ onError, toast }: { onError: (m: string) => void; toast: (m: string, ok?: boolean) => void }) {
  const [rows, setRows] = useState<GiftOrderRow[] | null>(null);
  const [filter, setFilter] = useState('');

  const load = () =>
    api
      .giftOrders(filter || null)
      .then(setRows)
      .catch((e: Error) => onError(e.message));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const change = async (id: string, status: string) => {
    onError('');
    try {
      await api.setGiftStatus(id, status);
      toast('Durum güncellendi.');
      await load();
    } catch (e) {
      onError((e as Error).message);
    }
  };

  if (!rows) return <p className="text-ink-400">Yükleniyor...</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={`${inputCls} max-w-xs`}>
          <option value="">Tüm durumlar</option>
          {statuses.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <span className="text-sm text-ink-400">{rows.length} kayıt</span>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[1000px]">
          <thead>
            <tr className="border-b border-ink-100"><Th>Tarih</Th><Th>Ürün</Th><Th>Gönderen</Th><Th>Alıcı</Th><Th>Ne zaman</Th><Th>Tutar</Th><Th>Durum</Th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><Td className="text-ink-300">Kayıt yok.</Td></tr>}
            {rows.map((o) => (
              <tr key={o.id} className="border-t border-ink-100 align-top text-sm">
                <Td className="whitespace-nowrap">{fmtDate(o.created_at, true)}</Td>
                <Td>
                  <span className="font-medium text-ink-800">{o.product_title}</span> × {o.quantity}
                  {o.gift_note && <span className="block text-xs text-ink-400 break-words max-w-[200px]">Not: {o.gift_note}</span>}
                </Td>
                <Td>
                  {o.owner_name || '—'}
                  <span className="block text-xs text-ink-400">{o.owner_email}</span>
                  {o.owner_engine_status === 'deceased' && <Badge tone="red">Teslimat başladı</Badge>}
                </Td>
                <Td>
                  {o.contact_name}
                  <span className="block text-xs text-ink-400">{o.contact_email} {o.contact_phone}</span>
                  {o.ship_to && <span className="block text-xs text-ink-600 break-words max-w-[220px]">Adres: {o.ship_to}</span>}
                </Td>
                <Td className="whitespace-nowrap">
                  {o.delivery_mode === 'on_date' && o.send_month && o.send_day ? `Her yıl ${o.send_day}.${o.send_month} (teslimat başladıktan sonra)` : 'Teslimat başlayınca'}
                </Td>
                <Td className="whitespace-nowrap">{money(o.unit_price_cents * o.quantity, o.currency)}</Td>
                <Td>
                  <select value={o.status} onChange={(e) => change(o.id, e.target.value)} className={inputCls}>
                    {statuses.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
