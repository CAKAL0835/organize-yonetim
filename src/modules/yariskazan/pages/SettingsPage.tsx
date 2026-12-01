import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Settings } from '../types';
import { Button, Card, ErrorBanner, Field, Input, PageHeader, Textarea, Toggle, errorMessage, formatDate, unwrap, useLoad } from '../ui';

const SettingsPage = () => {
  const { data, error, reload, setError } = useLoad(async () => unwrap(await supabase.from('settings').select('*').eq('id', 1).single()) as Settings);
  const [form, setForm] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setForm(data), [data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.live_show_time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.payout_time)) {
      setError('Saatler SS:DD biçiminde olmalı (örn. 20:30).');
      return;
    }
    try {
      const { live_show_time, prize_amount, tomorrow_prize, payout_time, invite_message, is_live } = form;
      const public_web_url = form.public_web_url?.trim().replace(/\/+$/, '') || null;
      unwrap(
        await supabase
          .from('settings')
          .update({ live_show_time, prize_amount, tomorrow_prize, payout_time, invite_message, is_live, public_web_url, updated_at: new Date().toISOString() })
          .eq('id', 1)
          .select()
      );
      setError(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader title="Ayarlar" subtitle={data ? `Son güncelleme: ${formatDate(data.updated_at, true)}` : undefined} />
      <ErrorBanner error={error} />
      {form && (
        <Card className="max-w-2xl">
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Günlük canlı yayın saati" hint="Mobil uygulamadaki geri sayım bu saate göre çalışır.">
                <Input value={form.live_show_time} onChange={e => setForm({ ...form, live_show_time: e.target.value })} placeholder="20:30" />
              </Field>
              <Field label="Ödül ödeme saati (ertesi gün)">
                <Input value={form.payout_time} onChange={e => setForm({ ...form, payout_time: e.target.value })} placeholder="08:00" />
              </Field>
              <Field label="Günlük ödül tutarı (TL)">
                <Input type="number" min={0} value={form.prize_amount} onChange={e => setForm({ ...form, prize_amount: Number(e.target.value) })} />
              </Field>
              <Field label="Yarının ödülü (ana sayfada görünen metin)">
                <Input value={form.tomorrow_prize} onChange={e => setForm({ ...form, tomorrow_prize: e.target.value })} />
              </Field>
            </div>
            <Field label="Cevap butonunun web adresi" hint="Mobil uygulamanın web sürümünün yayınlandığı adres. Sponsor sayfalarına gömülecek cevap butonu kodu bu adresle oluşturulur.">
              <Input value={form.public_web_url ?? ''} onChange={e => setForm({ ...form, public_web_url: e.target.value })} placeholder="https://yariskazan.example.com" />
            </Field>
            <Field label="Davet mesajı (kullanıcılar arkadaşlarına gönderir)">
              <Textarea value={form.invite_message} onChange={e => setForm({ ...form, invite_message: e.target.value })} />
            </Field>
            <Toggle checked={form.is_live} onChange={v => setForm({ ...form, is_live: v })} label="Canlı yayın açık (yarışmacılar katılabilir)" />
            <div className="flex items-center gap-3">
              <Button type="submit" icon="save">Kaydet</Button>
              {saved && <span className="text-tertiary text-body-md">Kaydedildi</span>}
            </div>
          </form>
        </Card>
      )}
    </>
  );
};

export default SettingsPage;
