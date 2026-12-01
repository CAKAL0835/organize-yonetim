import { Capacitor, registerPlugin } from '@capacitor/core';
import { BiometricAuth, BiometryType } from '@aparajita/capacitor-biometric-auth';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

// "Bu cihazı hatırla": oturum yenileme anahtarı Android Keystore'da (SecureStorage) şifreli durur.
// Uygulama her açıldığında parmak izi / yüz / ekran kilidi ile açılır; Authenticator kodu yeniden istenmez.
// Cihaz kilitli ya da anahtar süresi dolmuşsa normal giriş (şifre + kod) istenir.

// Parmak izi donanımı olmayan cihazlarda (ör. tabletler) Android'in kendi ekran kilidi penceresi
const DeviceCredential = registerPlugin<{
  isSecure(): Promise<{ secure: boolean }>;
  confirm(o: { title?: string; description?: string }): Promise<void>;
}>('DeviceCredential');

const KEY = 'wty-admin-device-session';
const DECLINED = 'wty-admin-device-declined';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 günde bir tam giriş

export type UnlockMethod = 'biometric' | 'credential';
export interface MethodOption {
  id: UnlockMethod;
  label: string;
  hint: string;
}

interface Stored {
  refreshToken: string;
  enrolledAt: number;
  method: UnlockMethod;
}

export const withTimeout = <T,>(p: Promise<T>, ms: number, what = 'Doğrulama penceresi'): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${what} yanıt vermedi.`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });

export const isNative = Capacitor.isNativePlatform();

const read = async (): Promise<Stored | null> => {
  try {
    const raw = await SecureStorage.get(KEY);
    if (typeof raw !== 'string') return null;
    const v = JSON.parse(raw) as Stored;
    return v && typeof v.refreshToken === 'string' && typeof v.enrolledAt === 'number' ? { ...v, method: v.method === 'credential' ? 'credential' : 'biometric' } : null;
  } catch {
    return null;
  }
};

export const deviceUnlock = {
  /** Cihazda ekran kilidi/biyometri var mı? Yoksa özellik sunulmaz. */
  async supported(): Promise<boolean> {
    if (!isNative) return false;
    try {
      const r = await BiometricAuth.checkBiometry();
      if (r.isAvailable || r.deviceIsSecure) return true;
    } catch {
      /* eklenti yanıt vermedi: yedeğe bak */
    }
    try {
      return (await DeviceCredential.isSecure()).secure;
    } catch {
      return false;
    }
  },

  async isEnabled(): Promise<boolean> {
    if (!isNative) return false;
    return (await read()) !== null;
  },

  declined(): boolean {
    try {
      return localStorage.getItem(DECLINED) === '1';
    } catch {
      return false;
    }
  },
  setDeclined(v: boolean) {
    try {
      if (v) localStorage.setItem(DECLINED, '1');
      else localStorage.removeItem(DECLINED);
    } catch {
      /* yok say */
    }
  },

  /** Cihazın sunduğu kilit yöntemlerini algıla: parmak izi / yüz (kayıtlıysa) ve ekran kilidi (PIN, desen, parola). */
  async methods(): Promise<MethodOption[]> {
    const out: MethodOption[] = [];
    try {
      const r = await BiometricAuth.checkBiometry();
      if (r.isAvailable) {
        const names: string[] = [];
        if (r.biometryTypes.includes(BiometryType.fingerprintAuthentication)) names.push('Parmak izi');
        if (r.biometryTypes.includes(BiometryType.faceAuthentication)) names.push('Yüz tanıma');
        if (r.biometryTypes.includes(BiometryType.irisAuthentication)) names.push('İris');
        out.push({ id: 'biometric', label: names.length ? names.join(' / ') : 'Biyometrik doğrulama', hint: 'Telefonunuza kayıtlı biyometriyi kullanır' });
      }
    } catch {
      /* biyometri sorgulanamadı: yalnızca ekran kilidi sunulur */
    }
    try {
      if ((await DeviceCredential.isSecure()).secure) out.push({ id: 'credential', label: 'Ekran kilidi', hint: 'PIN, desen ya da parola' });
    } catch {
      /* ekran kilidi sorgulanamadı */
    }
    return out;
  },

  /** Seçilen yöntemle doğrulama. Başarılıysa boş metin, değilse hatanın nedeni. */
  async verify(reason: string, method: UnlockMethod): Promise<string> {
    try {
      if (method === 'credential') {
        await withTimeout(DeviceCredential.confirm({ title: 'WillToYou Yönetim', description: reason }), 120_000);
      } else {
        await withTimeout(
          BiometricAuth.authenticate({
            reason,
            cancelTitle: 'Vazgeç',
            allowDeviceCredential: false,
            androidTitle: 'WillToYou Yönetim',
            androidSubtitle: reason,
            androidConfirmationRequired: false
          }),
          120_000
        );
      }
      return '';
    } catch (e) {
      const err = e as { code?: string; message?: string };
      if (err.code === 'cancelled' || err.code === 'userCancel' || err.code === 'systemCancel' || err.code === 'appCancel') return 'Doğrulama iptal edildi.';
      if (err.code === 'notSecure') return 'Bu cihazda ekran kilidi tanımlı değil. Ayarlar > Güvenlik bölümünden PIN, desen ya da parola belirleyin.';
      return `Doğrulama başarısız (${err.code ?? 'bilinmiyor'}): ${err.message ?? ''}`.trim();
    }
  },

  async enable(refreshToken: string, method: UnlockMethod): Promise<void> {
    await SecureStorage.set(KEY, JSON.stringify({ refreshToken, enrolledAt: Date.now(), method } satisfies Stored));
    deviceUnlock.setDeclined(false);
  },

  /** Oturum yenilendikçe (anahtar her seferinde değişir) en güncel anahtarı sakla. */
  async update(refreshToken: string): Promise<void> {
    const prev = await read();
    if (!prev) return;
    await SecureStorage.set(KEY, JSON.stringify({ refreshToken, enrolledAt: prev.enrolledAt, method: prev.method } satisfies Stored));
  },

  /** Kilidi aç: önce kimlik doğrula, sonra saklı anahtarı ver. Süre dolduysa null. */
  async restore(): Promise<{ ok: true; token: string } | { ok: false; reason: 'cancelled' | 'expired'; message?: string }> {
    const s = await read();
    if (!s || Date.now() - s.enrolledAt > MAX_AGE_MS) {
      await deviceUnlock.disable();
      return { ok: false, reason: 'expired' };
    }
    const bad = await deviceUnlock.verify('Yönetim uygulamasını açın', s.method);
    if (bad) return { ok: false, reason: 'cancelled', message: bad };
    return { ok: true, token: s.refreshToken };
  },

  async disable(): Promise<void> {
    try {
      await SecureStorage.remove(KEY);
    } catch {
      /* zaten yok */
    }
  }
};
