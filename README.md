# Organize Yönetim

WillToYou, Yarış Kazan ve Çekilişle Sat yönetim panellerini **tek uygulamada** birleştirir.
Aynı kod hem **Windows masaüstü uygulaması** (Electron) hem **Android uygulaması** (Capacitor) olarak paketlenir.

## Nasıl çalışır

- **Tek giriş:** E-posta ve şifre bir kez girilir; uygulama üç projenin Supabase'ine birden oturum açar.
  Hangi projede hesap yöneticiyse o projenin paneli açılır. Giriş başarısız olan projenin sekmesinde o projenin kendi giriş formu çıkar.
- **Üst çubuk:** Genel bakış · WillToYou · Yarış Kazan · Çekilişle Sat · Çıkış (üç projeden birden).
  Bir kez açılan proje arka planda açık kalır; sekmeler arasında geçişte sayfa durumu ve canlı bağlantılar korunur.
- **Genel bakış:** Her projenin oturum durumu ve bekleyen işler (onay bekleyen ilan/görev, bekleyen ödemeler, canlı yayın, uyarıdaki kullanıcılar…).
- **Güvenlik her projede aynen korunur:**
  - WillToYou: yalnızca e-posta + şifre (kod adımı kaldırıldı), 15 dk hareketsizlikte çıkış, oturum yalnızca pencere açıkken yaşar, Android'de parmak izi/ekran kilidiyle "bu cihazı hatırla".
  - Yarış Kazan: yönetici yetkisi RLS ile (`profiles.is_admin`).
  - Çekilişle Sat: `profiles.role = 'admin'` ve hesap aktif olmalı.
  - Hiçbir yerde service role anahtarı yoktur; yalnızca anon/publishable anahtarlar kullanılır.

## FastBird sekmesi

`src/modules/fastbird/`: canlı kurye takibi (OpenStreetMap), slider (görsel yükleme: `media` deposu), kampanya, kullanıcılar, kurye belgeleri, VIP ve yatırım talepleri, fırsat turları,
ödemeler (salt okunur) ve uygulama ayarları. Yetki: `profiles.user_type = 'admin'` (RLS). `.env` içinde
`VITE_FB_SUPABASE_URL` ve `VITE_FB_SUPABASE_ANON_KEY` gerekir.

## Benimlesin sekmesi

`src/modules/benimlesin/`: ilan onayı/reddi, etkinlik iptali ve iade, kullanıcı engelleme, ödemeler (salt okunur) ve komisyon/puan ayarları.
Yetki: `profiles.role = 'admin'` (RLS). `.env` içinde `VITE_BL_SUPABASE_URL` ve `VITE_BL_SUPABASE_ANON_KEY` gerekir.

## Klasör yapısı

```
src/
  App.tsx                 Kabuk: ortak giriş, proje sekmeleri, modül çerçeveleri
  shell/                  Ortak giriş, genel bakış, proje tanımları
  modules/
    willtoyou/            ← Willtoyou/admin/src (birebir taşındı; yalnızca supabase.ts değişti)
    yariskazan/           ← Yarış Kazan/admin-panel/src (birebir; supabase.ts, logo ve tema sarmalayıcı değişti)
    cekilislesat/         ← Çekilişle Sat/app-admin (React Native'den web React'e çevrildi, aynı sorgular/RPC'ler)
electron/main.cjs         Masaüstü kabuğu
android/                  Capacitor Android projesi
native/android/           WillToYou'dan gelen DeviceCredential eklentisi (kaynak kopya)
```

## Kurulum

`.env` dosyası (`.env.example`'a bakın) üç projenin Supabase adresini ve anon anahtarını içerir:

```
VITE_WTY_SUPABASE_URL=...   VITE_WTY_SUPABASE_ANON_KEY=...
VITE_YK_SUPABASE_URL=...    VITE_YK_SUPABASE_ANON_KEY=...
VITE_CS_SUPABASE_URL=...    VITE_CS_SUPABASE_ANON_KEY=...
```

```bash
npm install
npm run dev            # tarayıcıda: http://localhost:5180
```

## Masaüstü (Windows)

```bash
npm run desktop        # derler ve Electron penceresinde açar
npm run dist:win       # release/ klasörüne taşınabilir .exe (kurulumsuz) üretir
```

**Akıllı Uygulama Denetimi:** Bu bilgisayarda Windows 11'in Akıllı Uygulama Denetimi açık; imzasız .exe'leri
("Uygulama Denetimi ilkesi bu dosyayı engelledi") çalıştırmaz. Bu yüzden masaüstündeki "Organize Yönetim" kısayolu
uygulamayı `node_modules\electron\dist\electron.exe` ile açar (bu bilgisayarda izinli). .exe'yi başka bilgisayarlara
dağıtmak için kod imzalama sertifikası gerekir (ör. Azure Trusted Signing ya da bir OV/EV sertifikası).

Not: NSIS kurulum dosyası, proje yolundaki Türkçe karakter ("Yönetim") yüzünden üretilemiyor. Kurulum dosyası
gerekirse klasörü geçici bir sürücüye bağlayıp oradan derleyin: `subst Y: "C:\Users\cakal\Desktop\Organize Ticaret\Organize Yönetim"`,
sonra `Y:` içinde `npm run dist:win`, iş bitince `subst Y: /D`.

## Android

```bash
npm run android:sync   # web derlemesini Android projesine kopyalar
cd android && gradlew.bat assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
npm run android:open   # Android Studio'da açar (imzalı sürüm / AAB için)
```

Yayın (imzalı) sürüm için `android/keystore.properties` ve bir `.jks` anahtarı gerekir (git'e eklenmez).

## Notlar

- Çekilişle Sat'ın canlı çekiliş ekranında mobil uygulamadaki çark animasyonu yerine sonuç ve "kendin doğrula" kanıtı gösterilir (doğrulama hesabı aynıdır).
- Çekilişle Sat görselleri (banner, logo, slider) artık dosya seçiciyle yüklenir; telefonda galeri açılır.
- Eski ayrı yönetim uygulamaları kendi klasörlerinde duruyor; bu uygulama onları değiştirmez, aynı veritabanlarına bağlanır.
