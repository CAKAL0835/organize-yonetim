import { useState } from 'react';
import { supabase } from './lib/supabase';
import { Badge, Btn, Card, Field, Page, inputCls, must, run, useRows } from './ui';

interface Banner {
  id: string;
  image_url: string;
  link: string | null;
  sort: number;
  active: boolean;
}

export default function Banners() {
  const state = useRows<Banner>(() => supabase.from('banners').select('*').order('sort').order('created_at'));
  const [file, setFile] = useState<File>();
  const [link, setLink] = useState('');
  const [sort, setSort] = useState('0');
  const [busy, setBusy] = useState(false);

  const add = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    run(async () => {
      if (file!.size > 5 * 1024 * 1024) throw new Error('Görsel 5 MB’tan küçük olmalı.');
      const path = `${crypto.randomUUID()}.${file!.type.split('/')[1]}`;
      const upload = await supabase.storage.from('banners').upload(path, file!);
      if (upload.error) throw new Error(upload.error.message);
      const image_url = supabase.storage.from('banners').getPublicUrl(path).data.publicUrl;
      await must(supabase.from('banners').insert({ image_url, link: link.trim() || null, sort: Number(sort) }).select());
      form.reset();
      setFile(undefined);
      setLink('');
      await state.reload();
    }).finally(() => setBusy(false));
  };

  const toggle = (b: Banner) =>
    run(async () => {
      await must(supabase.from('banners').update({ active: !b.active }).eq('id', b.id).select());
      await state.reload();
    });

  const remove = (b: Banner) => {
    if (!window.confirm('Banner kalıcı olarak silinsin mi?')) return;
    run(async () => {
      await must(supabase.from('banners').delete().eq('id', b.id).select());
      await supabase.storage.from('banners').remove([b.image_url.split('/banners/')[1]]);
      await state.reload();
    });
  };

  return (
    <Page title="Bannerlar" hint="Ana ekranda dönen görseller. Hiç banner yoksa hazır tanıtım görseli gösterilir." state={state}>
      <form onSubmit={add} className="max-w-md">
        <Card>
          <Field label="Banner görseli (yatay 2:1, ör. 1200×600; en fazla 5 MB)">
            <input className={inputCls} type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0])} />
          </Field>
          <Field label="Dokununca açılacak adres (isteğe bağlı)">
            <input className={inputCls} placeholder="https://… ya da /etkinlik-olustur" pattern="(https://|/[^/]).*" maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} />
          </Field>
          <Field label="Sıra (küçük olan önce)">
            <input className={inputCls} type="number" required value={sort} onChange={(e) => setSort(e.target.value)} />
          </Field>
          <button type="submit" disabled={busy} className="px-3.5 py-2 rounded-xl bg-violet-800 text-white text-sm font-semibold disabled:opacity-50">
            {busy ? 'Yükleniyor…' : 'Banner ekle'}
          </button>
        </Card>
      </form>
      <div className="grid gap-3 lg:grid-cols-2">
        {state.rows?.map((b) => (
          <Card key={b.id}>
            <img src={b.image_url} alt="" className={`aspect-[2/1] w-full rounded-xl object-cover ${b.active ? '' : 'opacity-40'}`} />
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-slate-500 break-all">
                Sıra {b.sort}
                {b.link && ` · ${b.link}`}
              </p>
              <Badge warn={!b.active}>{b.active ? 'Yayında' : 'Gizli'}</Badge>
            </div>
            <div className="flex gap-2">
              <Btn tone="plain" onClick={() => toggle(b)}>
                {b.active ? 'Yayından kaldır' : 'Yayınla'}
              </Btn>
              <Btn tone="danger" onClick={() => remove(b)}>
                Sil
              </Btn>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}
