import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import { supabase } from './lib/supabase';
import { api } from './lib/api';
import { deviceUnlock, isNative, withTimeout, type MethodOption, type UnlockMethod } from './lib/device';
import { Button, ErrorBox, inputCls } from './ui';

type Phase = 'loading' | 'locked' | 'signed_out' | 'ready';
const IDLE_MS = 15 * 60 * 1000;
const BACKGROUND_LOCK_MS = 60 * 1000; // uygulama 1 dakikadan uzun arka planda kalırsa kilitlenir

interface AdminCtx {
  email: string;
  signOut: () => Promise<void>;
  deviceLock: { available: boolean; enabled: boolean; toggle: () => Promise<void> };
}
const Ctx = createContext<AdminCtx | null>(null);
export const useAdmin = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin must be inside AuthGate');
  return c;
};

const Shell = ({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) => (
  <div className="min-h-screen bg-ink-900 flex items-center justify-center p-4">
    <div className="w-full max-w-sm">
      <div className="flex justify-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-brand-600/20 border border-brand-500/40 flex items-center justify-center">
          <Lock className="w-6 h-6 text-brand-400" />
        </div>
      </div>
      <div className="bg-white rounded-2xl p-8 shadow-2xl">
        <h1 className="text-lg font-semibold text-ink-800 text-center">{title}</h1>
        {subtitle && <p className="text-sm text-ink-400 text-center mt-1 mb-6">{subtitle}</p>}
        {!subtitle && <div className="mb-6" />}
        {children}
      </div>
    </div>
  </div>
);

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [deviceAvail, setDeviceAvail] = useState(false);
  const [deviceOn, setDeviceOn] = useState(false);
  const [offer, setOffer] = useState(false);
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerError, setOfferError] = useState('');
  const [options, setOptions] = useState<MethodOption[] | null>(null);
  const [choice, setChoice] = useState<UnlockMethod | ''>('');
  const idleTimer = useRef<number | null>(null);
  // Kilitliyken (ya da başlangıçta karar verilene dek) Supabase olayları arayüzü değiştirmesin
  const live = useRef(false);
  const deviceOnRef = useRef(false);
  const hiddenAt = useRef(0);

  const setDevice = (on: boolean) => {
    deviceOnRef.current = on;
    setDeviceOn(on);
  };

  const signOut = useCallback(async () => {
    // Açık çıkış: bu cihazın kaydı da silinir, sunucudaki oturum kapatılır
    await deviceUnlock.disable();
    setDevice(false);
    try {
      await supabase.rpc('admin_forget_session');
    } catch {
      /* oturum zaten kapanıyor */
    }
    await supabase.auth.signOut();
    setPhase('signed_out');
  }, []);

  /** Kilitle: yerel oturumu sil, saklı cihaz anahtarı kalsın (sunucudaki oturum açık kalır). */
  const lockNow = useCallback(async () => {
    live.current = false;
    await supabase.auth.signOut({ scope: 'local' });
    setPhase('locked');
  }, []);

  const evaluate = useCallback(async () => {
    const {
      data: { session }
    } = await supabase.auth.getSession();
    if (!session) {
      setPhase('signed_out');
      return;
    }
    setEmail(session.user.email ?? '');
    try {
      const who = await api.whoami();
      if (who.role !== 'admin') {
        // Yönetici olmayan hesap: neden reddedildiğini sızdırmayan genel mesaj.
        await supabase.auth.signOut();
        setNotice('E-posta veya şifre hatalı.');
        setPhase('signed_out');
        return;
      }
    } catch {
      await supabase.auth.signOut();
      setPhase('signed_out');
      return;
    }
    // E-posta + şifre yeterli (e-posta kodu adımı kaldırıldı)
    setPhase('ready');
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (isNative) {
        const [avail, on] = await Promise.all([deviceUnlock.supported(), deviceUnlock.isEnabled()]);
        if (cancelled) return;
        setDeviceAvail(avail);
        setDevice(on);
        if (on) {
          // Uygulama her yeni açılışta kilitli başlar: ham oturum kalıntısı varsa sil
          await supabase.auth.signOut({ scope: 'local' });
          setPhase('locked');
          return;
        }
      }
      live.current = true;
      evaluate();
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!live.current) return;
      // En güncel yenileme anahtarını cihaz kasasında tut (her yenilemede değişir)
      if (session && deviceOnRef.current && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN' || event === 'MFA_CHALLENGE_VERIFIED')) {
        deviceUnlock.update(session.refresh_token);
      }
      // Supabase geri çağrısının içinde istek yapmamak için ertele
      setTimeout(() => evaluate(), 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [evaluate]);

  // Hareketsizlikte: cihaz kaydı varsa kilitle (parmak izi yeter), yoksa çıkış yap (şifre + kod)
  useEffect(() => {
    if (phase !== 'ready') return;
    const reset = () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        if (deviceOnRef.current) {
          lockNow();
        } else {
          setNotice('Hareketsizlik nedeniyle oturum kapatıldı.'); // yeniden e-posta + şifre
          signOut();
        }
      }, IDLE_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      events.forEach((e) => window.removeEventListener(e, reset));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [phase, signOut, lockNow]);

  // Uygulama arka plandan uzun süre sonra dönerse kilitle
  useEffect(() => {
    if (!isNative) return;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > BACKGROUND_LOCK_MS && deviceOnRef.current && live.current) {
        lockNow();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [lockNow]);

  // Giriş tamamlandı ve cihaz kaydı yoksa bir kez teklif et
  useEffect(() => {
    if (phase === 'ready' && deviceAvail && !deviceOn && !deviceUnlock.declined()) setOffer(true);
  }, [phase, deviceAvail, deviceOn]);

  // Teklif açılınca cihazın sunduğu kilit yöntemlerini algıla
  useEffect(() => {
    if (!offer) return;
    let cancelled = false;
    setOptions(null);
    setOfferError('');
    deviceUnlock.methods().then((m) => {
      if (cancelled) return;
      setOptions(m);
      setChoice(m.length === 1 ? m[0].id : '');
    });
    return () => {
      cancelled = true;
    };
  }, [offer]);

  const enableDevice = useCallback(async (method: UnlockMethod): Promise<string> => {
    const bad = await deviceUnlock.verify('Bu cihazı hatırlamak için doğrulayın', method);
    if (bad) return `1/3 ${bad}`;
    let token = '';
    try {
      const {
        data: { session }
      } = await withTimeout(supabase.auth.getSession(), 15_000, 'Oturum okuma');
      if (!session) return '2/3 Oturum bulunamadı. Çıkış yapıp yeniden girin.';
      token = session.refresh_token;
    } catch (e) {
      return `2/3 ${(e as Error).message ?? e}`;
    }
    try {
      await withTimeout(deviceUnlock.enable(token, method), 20_000, 'Cihaz kasası');
    } catch (e) {
      return `3/3 Cihaz kasasına yazılamadı: ${(e as Error).message ?? e}`;
    }
    setDevice(true);
    setOffer(false);
    return '';
  }, []);

  const toggleDevice = useCallback(async () => {
    if (deviceOnRef.current) {
      await deviceUnlock.disable();
      setDevice(false);
      deviceUnlock.setDeclined(true); // bilerek kapatıldı: kendiliğinden yeniden sorma
    } else {
      deviceUnlock.setDeclined(false);
      setOffer(true);
    }
  }, []);

  const unlock = useCallback(async (): Promise<string> => {
    const r = await deviceUnlock.restore();
    if (!r.ok) {
      if (r.reason === 'expired') {
        setDevice(false);
        live.current = true;
        setNotice('Cihaz kaydının süresi doldu. Lütfen yeniden giriş yapın.');
        setPhase('signed_out');
        return '';
      }
      return r.message || 'Doğrulama yapılamadı.';
    }
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: r.token });
    live.current = true;
    if (error || !data.session) {
      // Anahtar geçersiz (başka yerden çıkış yapılmış olabilir): cihaz kaydını sil, tam giriş iste
      await deviceUnlock.disable();
      setDevice(false);
      setNotice('Oturum sona ermiş. Lütfen yeniden giriş yapın.');
      setPhase('signed_out');
      return '';
    }
    // Yenileme anahtarı her seferinde değişir: yenisini hemen kasaya yaz
    await deviceUnlock.update(data.session.refresh_token);
    evaluate();
    return '';
  }, [evaluate]);

  if (phase === 'loading') return <div className="min-h-screen bg-ink-900" />;
  if (phase === 'locked')
    return (
      <Locked
        onUnlock={unlock}
        onFullLogin={() => {
          live.current = true;
          setPhase('signed_out');
        }}
      />
    );
  if (phase === 'signed_out') return <Login notice={notice} onDone={() => setNotice('')} />;
  return (
    <Ctx.Provider value={{ email, signOut, deviceLock: { available: deviceAvail, enabled: deviceOn, toggle: toggleDevice } }}>
      {children}
      {offer && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex justify-center mb-3">
              <Fingerprint className="w-10 h-10 text-brand-600" />
            </div>
            <h2 className="text-lg font-semibold text-ink-800 text-center">Bu cihazı hatırlayalım mı?</h2>
            <p className="text-sm text-ink-500 text-center mt-2">
              Bir dahaki sefere şifre yerine aşağıdan seçeceğiniz kilit yeterli olur. Kayıt yalnızca bu cihazda, şifreli saklanır ve 30 günde bir tam giriş istenir.
            </p>
            <div className="mt-4 space-y-2">
              {options === null && <p className="text-sm text-ink-400 text-center">Cihazınızın kilitleri aranıyor...</p>}
              {options !== null && options.length === 0 && (
                <p className="text-sm text-red-600 text-center">Bu cihazda parmak izi, yüz tanıma ya da ekran kilidi bulunamadı. Ayarlar &gt; Güvenlik bölümünden bir ekran kilidi (PIN, desen, parola) belirleyin.</p>
              )}
              {options?.map((o) => (
                <label key={o.id} className={`flex items-center gap-3 border rounded-xl p-3 cursor-pointer ${choice === o.id ? 'border-brand-600 bg-brand-50' : 'border-ink-200'}`}>
                  <input type="radio" name="unlock-method" checked={choice === o.id} onChange={() => setChoice(o.id)} />
                  <span>
                    <span className="block text-sm font-medium text-ink-800">{o.label}</span>
                    <span className="block text-xs text-ink-400">{o.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              <ErrorBox message={offerError} />
              <Button
                className="w-full py-2.5"
                disabled={offerBusy || !choice}
                onClick={async () => {
                  if (!choice) return;
                  setOfferBusy(true);
                  setOfferError('');
                  try {
                    const msg = await enableDevice(choice);
                    if (msg) setOfferError(msg);
                  } catch (e) {
                    setOfferError(`Beklenmeyen hata: ${(e as Error).message ?? e}`);
                  } finally {
                    setOfferBusy(false);
                  }
                }}
              >
                {offerBusy ? 'Doğrulanıyor...' : 'Bu cihazı hatırla'}
              </Button>
              <button
                className="w-full text-sm text-ink-400 hover:text-ink-600 py-2"
                onClick={() => {
                  deviceUnlock.setDeclined(true);
                  setOffer(false);
                }}
              >
                Şimdi değil
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

// ───────── 0) Cihaz kilidi: parmak izi / yüz / ekran kilidi ─────────
function Locked({ onUnlock, onFullLogin }: { onUnlock: () => Promise<string>; onFullLogin: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const go = useCallback(async () => {
    setBusy(true);
    setError('');
    const msg = await onUnlock();
    setBusy(false);
    if (msg) setError(msg);
  }, [onUnlock]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    go();
  }, [go]);

  return (
    <Shell title="Yönetim kilitli" subtitle="Devam etmek için kimliğinizi doğrulayın">
      <div className="space-y-3">
        <ErrorBox message={error} />
        <Button disabled={busy} className="w-full py-2.5" onClick={go}>
          <Fingerprint className="w-4 h-4 inline mr-1 -mt-0.5" /> Parmak iziyle / ekran kilidiyle aç
        </Button>
        <button type="button" onClick={onFullLogin} className="w-full text-sm text-ink-400 hover:text-ink-600">
          E-posta ve şifreyle giriş yap
        </button>
      </div>
    </Shell>
  );
}

// ───────── 1) E-posta + şifre ─────────
function Login({ notice, onDone }: { notice: string; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < lockedUntil) return;
    setBusy(true);
    setError('');
    onDone();
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      const n = fails + 1;
      setFails(n);
      setLockedUntil(Date.now() + Math.min(n * 2000, 15000)); // her hatada bekleme süresi uzar
      setError('E-posta veya şifre hatalı.');
    }
  };

  return (
    <Shell title="Yönetim girişi" subtitle="Yetkili personel için">
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        {(notice || error) && <ErrorBox message={error || notice} />}
        <input type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta" className={inputCls} />
        <input type="password" required autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Şifre" className={inputCls} />
        <Button disabled={busy || Date.now() < lockedUntil} className="w-full py-2.5" type="submit">
          {busy ? 'Kontrol ediliyor...' : 'Devam'}
        </Button>
      </form>
    </Shell>
  );
}
