import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { describeError } from '../lib/data';
import { Button, Card, Chip, Field, PageTitle, inputCls, useDialog } from '../ui';
import { useCs } from '../App';

type Gender = '' | 'female' | 'male';
interface Opt {
  v: string;
  n: number;
}
interface Options {
  total: number;
  countries: Opt[];
  regions: Opt[];
  cities: Opt[];
  female: number;
  male: number;
}

// Bildirim gönder: tüm kullanıcılara ya da ülke / bölge / şehir / cinsiyet filtresiyle seçilen kitleye.
// Filtre boşsa herkese gider. Hedef kitle sayısı gönderilmeden önce gösterilir.
export default function Notifications() {
  const { user } = useCs();
  const dialog = useDialog();
  const [title, setTitle] = useState('Duyuru');
  const [message, setMessage] = useState('');
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [gender, setGender] = useState<Gender>('');
  const [audience, setAudience] = useState<number | null>(null);
  const [audienceError, setAudienceError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [options, setOptions] = useState<Options | null>(null);

  const filtered = !!(country.trim() || region.trim() || city.trim() || gender);
  const args = { p_country: country.trim() || null, p_region: region.trim() || null, p_city: city.trim() || null, p_gender: gender || null };

  useEffect(() => {
    supabase.rpc('admin_audience_options').then(({ data, error }) => {
      if (!error && data) setOptions(data as Options);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setAudience(null);
    setAudienceError(null);
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('admin_notification_audience', args);
      if (!active) return;
      if (error) setAudienceError(`${describeError(error)}\n\nsupabase/migrations/009_cart_draws_targeting.sql çalıştırıldı mı?`);
      else setAudience(Number(data));
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, region, city, gender]);

  const targetText = filtered
    ? [country.trim().toUpperCase(), region.trim(), city.trim(), gender === 'female' ? 'kadın' : gender === 'male' ? 'erkek' : ''].filter(Boolean).join(' · ')
    : 'tüm kullanıcılar';

  const send = async () => {
    if (!title.trim() || !message.trim()) return dialog.alert('Hata', 'Başlık ve metin boş olamaz');
    if (filtered && audience === 0) return dialog.alert('Alıcı yok', 'Seçtiğiniz filtreye uyan kullanıcı yok.');
    const ok = await dialog.confirm('Bildirim Gönder', `Bildirim ${audience !== null ? `${audience} kullanıcıya` : 'seçilen kitleye'} (${targetText}) gönderilecek. Emin misiniz?`, {
      confirmLabel: 'Gönder'
    });
    if (!ok) return;
    setSending(true);
    // Filtre yoksa herkese tek kayıt; filtreli gönderim sunucu işleviyle (009) yapılır.
    const { data, error } = filtered
      ? await supabase.rpc('admin_send_notification', { p_title: title.trim(), p_body: message.trim(), ...args })
      : await supabase.from('notifications').insert({ user_id: null, title: title.trim(), body: message.trim(), created_by: user.id });
    setSending(false);
    if (error) return dialog.alert('Hata', describeError(error));
    dialog.alert('Başarılı', filtered ? `Bildirim ${Number(data)} kullanıcıya gönderildi` : 'Bildirim tüm kullanıcılara gönderildi');
    setMessage('');
  };

  const noProfileData = options && options.countries.length + options.cities.length + options.female + options.male === 0;

  return (
    <>
      <PageTitle title="Bildirim Gönder" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card className="space-y-3">
            <Field label="Başlık">
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Duyuru" />
            </Field>
            <Field label="Bildirim metni">
              <textarea className={`${inputCls} min-h-[120px]`} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Bildirim metnini yazın..." />
            </Field>
          </Card>

          <h2 className="font-bold text-cs-navy">Önizleme</h2>
          <Card className="space-y-1">
            <p className="font-bold text-cs-navy">{title || 'Başlık'}</p>
            <p className="text-sm text-cs-text whitespace-pre-line">{message || 'Bildirim metni burada görünecek...'}</p>
            <p className="flex items-center gap-1.5 text-xs text-cs-muted pt-2">
              <Users className="w-3.5 h-3.5" /> Hedef: {targetText}
              {audience !== null ? ` · ${audience.toLocaleString('tr-TR')} kullanıcı` : audienceError ? '' : ' · hesaplanıyor...'}
            </p>
            {!!audienceError && filtered && <p className="text-xs text-cs-danger whitespace-pre-line">{audienceError}</p>}
          </Card>
          <Button className="w-full" loading={sending} disabled={!message.trim() || (filtered && !!audienceError)} onClick={send}>
            Bildirimi Gönder
          </Button>
        </div>

        <Card className="space-y-3 self-start">
          <h2 className="font-bold text-cs-navy">Hedef kitle</h2>
          <p className="text-xs text-cs-muted">Hiçbir filtre seçmezseniz bildirim herkese gider. Filtreler birlikte uygulanır (hepsine uyanlar alır).</p>
          <Field label="Ülke kodu (2 harf, örn. TR, FR, NG)">
            <input className={inputCls} value={country} onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 2))} maxLength={2} placeholder="Boş = tüm ülkeler" />
          </Field>
          {options && options.countries.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {options.countries.map((o) => (
                <Chip key={o.v} active={country === o.v} onClick={() => setCountry(country === o.v ? '' : o.v)}>
                  {o.v} ({o.n})
                </Chip>
              ))}
            </div>
          )}
          <Field label="Bölge / eyalet">
            <input className={inputCls} value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Boş = tümü" />
          </Field>
          {options && options.regions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {options.regions.map((o) => {
                const on = region.trim().toLowerCase() === o.v.toLowerCase();
                return (
                  <Chip key={o.v} active={on} onClick={() => setRegion(on ? '' : o.v)}>
                    {o.v} ({o.n})
                  </Chip>
                );
              })}
            </div>
          )}
          <Field label="Şehir">
            <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Boş = tümü (örn. Ankara)" />
          </Field>
          {options && options.cities.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {options.cities.map((o) => {
                const on = city.trim().toLowerCase() === o.v.toLowerCase();
                return (
                  <Chip key={o.v} active={on} onClick={() => setCity(on ? '' : o.v)}>
                    {o.v} ({o.n})
                  </Chip>
                );
              })}
            </div>
          )}
          <span className="block text-[13px] font-semibold text-cs-navy">Cinsiyet</span>
          <div className="flex gap-2">
            <Chip active={gender === ''} onClick={() => setGender('')}>
              Hepsi
            </Chip>
            <Chip active={gender === 'female'} onClick={() => setGender('female')}>
              {options ? `Kadın (${options.female})` : 'Kadın'}
            </Chip>
            <Chip active={gender === 'male'} onClick={() => setGender('male')}>
              {options ? `Erkek (${options.male})` : 'Erkek'}
            </Chip>
          </div>
          {options && (
            <p className={`text-xs ${noProfileData ? 'text-cs-orange' : 'text-cs-muted'}`}>
              Toplam {options.total} kullanıcı.{' '}
              {noProfileData
                ? 'Henüz hiçbiri ülke, şehir ya da cinsiyet bilgisini girmedi; filtreli gönderimde kimseye ulaşmaz. Kullanıcılar bunu uygulamada Profil > Hesap Bilgileri bölümünden girer.'
                : 'Yukarıdaki değerler kullanıcıların girdiği bilgilerdir (parantez içi kişi sayısı); tıklayarak seçebilirsiniz.'}
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
