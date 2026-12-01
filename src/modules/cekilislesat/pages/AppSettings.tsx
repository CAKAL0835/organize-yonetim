import { useEffect, useState } from 'react';
import { SETTING_DEFAULTS, SettingKey, Settings, describeError, fetchSettings, saveSettings } from '../lib/data';
import { Button, Card, Field, PageTitle, Toggle, inputCls, useDialog } from '../ui';
import { ImageField } from '../ImageField';
import { useCs } from '../App';

interface FieldSpec {
  key: SettingKey;
  label: string;
  hint?: string;
  multiline?: boolean;
  kind?: 'number' | 'switch' | 'image';
  folder?: 'banner' | 'logo';
  aspect?: [number, number];
}
interface SectionSpec {
  title: string;
  note?: string;
  fields: FieldSpec[];
}

// Kullanıcı uygulamasında görünen / uygulanan her ayar buradan değiştirilir. Boş bırakılan alan, yerleşik varsayılan değere döner.
const SECTIONS: SectionSpec[] = [
  {
    title: 'Kur ve ödeme',
    note: 'Fiyatlar dolar tutulur, ödeme anında güncel kurla TL çekilir (kur: Frankfurter).',
    fields: [
      { key: 'fx_margin_percent', label: 'Kur güvenlik payı (%)', hint: 'Canlı kura yüzde olarak eklenir. 0 = canlı kur. En fazla 20.', kind: 'number' },
      { key: 'max_tickets_per_order', label: 'Tek siparişte en fazla bilet', hint: '1 ile 10.000.000 arası tam sayı. Çok yüksek bırakırsanız fiilen sınırsızdır.', kind: 'number' }
    ]
  },
  {
    title: 'Çekiliş zamanlaması',
    note:
      'Otomatik: satıcı ilan verirken "biletler tükendikten kaçıncı gün" çekiliş yapılacağını seçer (aşağıdaki aralıkta). Tüm biletler satıldığı an geri sayım başlar; seçilen gün aşağıdaki saatte sistem çekilişi insan müdahalesi olmadan canlı yapar, sonucu ana sayfada duyurur ve kazanana bildirim gönderir. Gün seçilmemiş eski ilanlarda "kaç saat sonra" ayarı kullanılır.\n\nManuel: biletler tükenince saat boş kalır; "Çekiliş Sonuçları" ekranından tarih ve saati siz belirlersiniz. Kazananı her iki modda da sistem adil yöntemle seçer. Her iki modda saati değiştirebilir, çekilişi bekletebilir veya hemen başlatabilirsiniz.',
    fields: [
      { key: 'draw_auto', label: 'Çekiliş saatini sistem belirlesin (otomatik)', kind: 'switch' },
      { key: 'draw_hour', label: 'Çekiliş saati (0-23)', hint: 'Seçilen gün bu saatte çekiliş yapılır. Örn. 14 = öğleden sonra 14:00.', kind: 'number' },
      { key: 'draw_timezone', label: 'Saat dilimi', hint: 'Varsayılan Europe/Istanbul (Türkiye saati). Örn. Europe/Berlin, Africa/Lagos.' },
      { key: 'draw_days_min', label: 'Satıcının seçebileceği en az gün', hint: 'Varsayılan 5.', kind: 'number' },
      { key: 'draw_days_max', label: 'Satıcının seçebileceği en fazla gün', hint: 'Varsayılan 30.', kind: 'number' },
      { key: 'draw_delay_hours', label: 'Gün seçilmemiş ilanlarda: biletler tükendikten kaç saat sonra', hint: '0 ile 720 arası tam sayı.', kind: 'number' },
      {
        key: 'listing_expiry_days',
        label: 'İlan süresi (gün)',
        hint: 'Bu süre içinde tüm biletler satılmazsa ilan kapanır ve ödemeler iade edilir. Yeni ilanlara uygulanır.',
        kind: 'number'
      }
    ]
  },
  {
    title: 'Kazanan mesajı',
    note: 'Çekilişi kazanan kişiye giden bildirim. Metinde {urun} yazan yere ürün adı, {bilet} yazan yere kazanan bilet numarası otomatik yazılır.',
    fields: [
      { key: 'winner_title', label: 'Bildirim başlığı' },
      { key: 'winner_message', label: 'Bildirim metni', multiline: true }
    ]
  },
  {
    title: 'Komisyon',
    note: 'Ana sayfada, banner altında gösterilen komisyon duyurusu. Metinde {percent} yazan yere oran otomatik yazılır.',
    fields: [
      { key: 'commission_percent', label: 'Komisyon oranı (%)', hint: '0 ile 100 arası. Örn. 10 ya da 15.', kind: 'number' },
      { key: 'commission_notice', label: 'Komisyon duyurusu', hint: 'Boş bırakırsanız ana sayfada gösterilmez.', multiline: true }
    ]
  },
  {
    title: 'Bakım modu',
    note: 'Açıkken kullanıcılar bilet satın alamaz; ana sayfada mesaj görünür.',
    fields: [
      { key: 'maintenance_mode', label: 'Bilet satışını durdur', kind: 'switch' },
      { key: 'maintenance_message', label: 'Bakım mesajı', multiline: true }
    ]
  },
  { title: 'İletişim', fields: [{ key: 'contact_email', label: 'İletişim e-postası', hint: 'Yardım > İletişim sayfasında görünür.' }] },
  {
    title: 'Ana sayfa',
    fields: [
      { key: 'home_banner_visible', label: "Banner'ı göster", kind: 'switch', hint: 'Kapalıyken ana sayfada banner görünmez; aşağıdaki başlık, metin ve görsel saklanır.' },
      { key: 'home_banner_title', label: 'Banner başlığı' },
      { key: 'home_banner_text', label: 'Banner alt metni' },
      { key: 'home_banner_image_url', label: 'Banner görseli', kind: 'image', folder: 'banner', aspect: [3, 2], hint: 'Boş = varsayılan görsel.' },
      { key: 'home_logo_url', label: 'Üst bant logosu', kind: 'image', folder: 'logo', aspect: [5, 1], hint: 'Boş = "Çekilişle Sat" yazısı.' }
    ]
  },
  {
    title: 'Açılış uyarısı',
    note: '"Bir daha gösterme" diyen kullanıcılar yeni metni görmez.',
    fields: [
      { key: 'warning_title', label: 'Başlık' },
      { key: 'warning_message', label: 'Metin', multiline: true }
    ]
  },
  {
    title: 'İlan verme koşulları',
    note: 'Satıcı "Ürün Ekle" son adımında bu metinleri görür ve onay kutusunu işaretler. Paragraf alanını boş bırakırsanız o paragraf gösterilmez.',
    fields: [
      { key: 'listing_terms_title', label: 'Başlık' },
      { key: 'listing_terms_1', label: '1. paragraf', multiline: true },
      { key: 'listing_terms_2', label: '2. paragraf (komisyon koşulu)', multiline: true },
      { key: 'listing_terms_accept', label: 'Onay kutusu yazısı' }
    ]
  },
  {
    title: 'Sayfa metinleri',
    note: 'Boş bırakırsanız uygulamadaki yerleşik metin gösterilir. Paragrafları boş satırla ayırın.',
    fields: [
      { key: 'page_how', label: 'Nasıl çalışır?', multiline: true },
      { key: 'page_privacy', label: 'Gizlilik politikası', multiline: true },
      { key: 'page_terms', label: 'Kullanım koşulları', multiline: true },
      { key: 'page_about', label: 'Hakkımızda', multiline: true }
    ]
  }
];

function validate(key: SettingKey, value: string): string | null {
  if (key === 'fx_margin_percent') {
    const n = Number(value.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 20) return 'Kur güvenlik payı 0 ile 20 arasında olmalı';
  }
  if (key === 'max_tickets_per_order' && (!/^\d{1,8}$/.test(value) || Number(value) < 1 || Number(value) > 10000000))
    return 'Bilet sınırı 1 ile 10.000.000 arasında tam sayı olmalı';
  if (key === 'draw_delay_hours' && (!/^\d{1,3}$/.test(value) || Number(value) > 720)) return 'Çekiliş gecikmesi 0 ile 720 arasında tam saat olmalı';
  if (key === 'draw_hour' && (!/^\d{1,2}$/.test(value) || Number(value) > 23)) return 'Çekiliş saati 0 ile 23 arasında tam sayı olmalı';
  if ((key === 'draw_days_min' || key === 'draw_days_max') && (!/^\d{1,3}$/.test(value) || Number(value) > 365)) return 'Gün sayısı 0 ile 365 arasında tam sayı olmalı';
  if (key === 'listing_expiry_days' && (!/^\d{1,3}$/.test(value) || Number(value) < 1 || Number(value) > 365)) return 'İlan süresi 1 ile 365 gün arasında olmalı';
  if (key === 'draw_timezone' && value.trim() !== '' && !/^[A-Za-z_]+\/[A-Za-z_/+-]+$/.test(value.trim())) return 'Saat dilimi Bölge/Şehir biçiminde olmalı (ör. Europe/Istanbul)';
  if (key === 'commission_percent') {
    const n = Number(value.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 100) return 'Komisyon oranı 0 ile 100 arasında olmalı';
  }
  if ((key === 'home_banner_image_url' || key === 'home_logo_url') && value.trim() !== '' && !/^https:\/\/\S+$/i.test(value.trim())) return 'Görsel adresi https:// ile başlamalı';
  if (key === 'contact_email' && value.trim() !== '' && !/^\S+@\S+\.\S+$/.test(value.trim())) return 'Geçerli bir e-posta adresi girin';
  return null;
}

export default function AppSettings() {
  const { user } = useCs();
  const dialog = useDialog();
  const [values, setValues] = useState<Settings>({ ...SETTING_DEFAULTS });
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings()
      .then(setValues)
      .catch((e) => dialog.alert('Ayarlar okunamadı', `${describeError(e)}\n\nsupabase/migrations/006_app_settings.sql çalıştırıldı mı?`))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (section: SectionSpec) => {
    const payload: Partial<Record<SettingKey, string>> = {};
    for (const field of section.fields) {
      const raw = field.kind === 'number' ? values[field.key].replace(',', '.').trim() : field.key.endsWith('_url') ? values[field.key].trim() : values[field.key];
      const problem = validate(field.key, raw);
      if (problem) return dialog.alert('Hatalı değer', problem);
      payload[field.key] = raw;
    }
    setSavingSection(section.title);
    try {
      await saveSettings(payload, user.id);
      dialog.alert('Kaydedildi', `${section.title} güncellendi.`);
    } catch (e) {
      dialog.alert('Kaydedilemedi', `${describeError(e)}\n\nsupabase/migrations/006_app_settings.sql çalıştırıldı mı?`);
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <>
      <PageTitle title="Uygulama Ayarları" hint="Kullanıcı uygulaması bir sonraki açılışta ya da ana sayfa yenilemesinde yeni değeri kullanır." />
      {loading && <p className="text-sm text-cs-muted mb-3">Yükleniyor...</p>}
      <div className="space-y-4">
        {SECTIONS.map((section) => (
          <Card key={section.title} className="space-y-3">
            <h2 className="font-bold text-cs-navy">{section.title}</h2>
            {section.note && <p className="text-xs text-cs-muted whitespace-pre-line leading-relaxed">{section.note}</p>}
            {section.fields.map((field) => (
              <div key={field.key}>
                {field.kind === 'image' ? (
                  <ImageField
                    label={field.label}
                    value={values[field.key]}
                    onChange={(url) => setValues({ ...values, [field.key]: url })}
                    folder={field.folder ?? 'banner'}
                    aspect={field.aspect ?? [3, 2]}
                    emptyHint={field.hint}
                  />
                ) : field.kind === 'switch' ? (
                  <>
                    <Toggle label={field.label} checked={values[field.key] === '1'} onChange={(on) => setValues({ ...values, [field.key]: on ? '1' : '0' })} />
                    {field.hint && <p className="text-xs text-cs-muted mt-1">{field.hint}</p>}
                  </>
                ) : (
                  <Field label={field.label} hint={field.hint}>
                    {field.multiline ? (
                      <textarea
                        className={`${inputCls} min-h-[110px]`}
                        value={values[field.key]}
                        onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                        placeholder="Boş = yerleşik metin"
                      />
                    ) : (
                      <input
                        className={inputCls}
                        inputMode={field.kind === 'number' ? 'decimal' : undefined}
                        value={values[field.key]}
                        onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                      />
                    )}
                  </Field>
                )}
              </div>
            ))}
            <Button loading={savingSection === section.title} onClick={() => save(section)}>
              Kaydet
            </Button>
          </Card>
        ))}
      </div>
    </>
  );
}
