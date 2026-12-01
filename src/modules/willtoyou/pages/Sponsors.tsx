import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2, Upload } from 'lucide-react';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Button, Card, ErrorBox, Field, inputCls, PageTitle, useToast } from '../ui';

interface Sponsor {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
}

const withScheme = (u: string) => {
  const t = u.trim();
  return t && !/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? `https://${t}` : t;
};

const MAX = 10;
const MAX_BYTES = 3 * 1024 * 1024;

export default function SponsorsPage() {
  const toast = useToast();
  const [list, setList] = useState<Sponsor[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  useEffect(() => {
    api
      .getConfig()
      .then((c) => setList(Array.isArray(c.sponsors) ? (c.sponsors as Sponsor[]) : []))
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error && !list) return <ErrorBox message={error} />;
  if (!list) return <p className="text-ink-400">Yükleniyor...</p>;

  const update = (id: string, patch: Partial<Sponsor>) => setList(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
  };
  const add = () => setList([...list, { id: crypto.randomUUID(), title: '', imageUrl: '', linkUrl: '', isActive: true }]);

  const upload = async (id: string, file: File) => {
    setError('');
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setError('Yalnızca PNG, JPG veya WebP yükleyin.');
    if (file.size > MAX_BYTES) return setError('Görsel en fazla 3 MB olabilir.');
    setUploading(id);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: e } = await supabase.storage.from('sponsors').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
      if (e) throw new Error(e.message);
      update(id, { imageUrl: supabase.storage.from('sponsors').getPublicUrl(path).data.publicUrl });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    setError('');
    // "www.site.com" yazıldıysa başına https:// eklenir
    const fixed = list.map((s) => ({ ...s, linkUrl: withScheme(s.linkUrl) }));
    setList(fixed);
    for (const s of fixed) {
      if (!s.imageUrl) return setError('Her reklam için bir görsel yükleyin ya da satırı silin.');
      if (s.linkUrl && !/^https?:\/\//i.test(s.linkUrl)) return setError('Bağlantılar http:// veya https:// ile başlamalı.');
    }
    setBusy(true);
    try {
      await api.setConfig('sponsors', fixed);
      toast('Reklamlar kaydedildi. Kullanıcılarda uygulama yeniden açılınca görünür.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageTitle
        title="Reklam kaydırıcısı"
        hint="Kullanıcıların ana sayfasında en üstte görünür. En çok 10 görsel; 5 saniyede bir sağdan sola kayar. Önerilen oran 16:7 (ör. 1280×560)."
      />
      <ErrorBox message={error} />

      {list.map((s, i) => (
        <Card key={s.id} className="p-5">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="w-full sm:w-40 shrink-0">
              <div className="aspect-[16/7] rounded-lg bg-ink-100 overflow-hidden flex items-center justify-center text-xs text-ink-400">
                {s.imageUrl ? <img src={s.imageUrl} alt="" className="w-full h-full object-cover" /> : 'Görsel yok'}
              </div>
              <label className="mt-2 flex items-center justify-center gap-2 text-sm text-brand-700 cursor-pointer hover:underline">
                <Upload className="w-4 h-4" />
                {uploading === s.id ? 'Yükleniyor...' : 'Görsel yükle'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(s.id, e.target.files[0])} />
              </label>
            </div>
            <div className="flex-1 space-y-3 min-w-0">
              <Field label="Başlık (erişilebilirlik için)">
                <input value={s.title} onChange={(e) => update(s.id, { title: e.target.value })} className={inputCls} maxLength={80} />
              </Field>
              <Field label="Bağlantı (reklam verenin sayfası / form)" hint="Boş bırakırsanız görsel tıklanmaz.">
                <input value={s.linkUrl} onChange={(e) => update(s.id, { linkUrl: e.target.value })} placeholder="https://" className={inputCls} />
              </Field>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-ink-700">
                  <input type="checkbox" checked={s.isActive} onChange={(e) => update(s.id, { isActive: e.target.checked })} />
                  Yayında
                </label>
                <div className="flex gap-1">
                  <Button variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı"><ArrowUp className="w-4 h-4" /></Button>
                  <Button variant="ghost" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Aşağı"><ArrowDown className="w-4 h-4" /></Button>
                  <Button variant="ghost" onClick={() => setList(list.filter((x) => x.id !== s.id))} aria-label="Sil"><Trash2 className="w-4 h-4 text-red-600" /></Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ))}

      <div className="flex gap-3">
        <Button variant="ghost" onClick={add} disabled={list.length >= MAX}>
          + Reklam ekle ({list.length}/{MAX})
        </Button>
        <Button onClick={save} disabled={busy}>Kaydet</Button>
      </div>
    </div>
  );
}
