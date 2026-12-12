import { useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail } from 'lucide-react';
import { PROJECTS } from './projects';
import { signInAll, type SignInResult } from './auth';

// Ortak giriş: aynı e-posta/şifreyle üç projeye birden oturum açılır.
// Üç kaynak panelde de giriş yalnızca e-posta + şifredir (kod adımı yok).
export default function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<SignInResult[] | null>(null);
  const [error, setError] = useState('');
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const cardRef = useRef<HTMLFormElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < lockedUntil) return;
    setBusy(true);
    setError('');
    setResults(null);
    const r = await signInAll(email, password);
    setBusy(false);
    if (r.some((x) => x.ok)) {
      onDone();
      return;
    }
    const n = fails + 1;
    setFails(n);
    setLockedUntil(Date.now() + Math.min(n * 2000, 15000)); // her hatada bekleme süresi uzar
    setResults(r);
    setError('Hiçbir projeye giriş yapılamadı. E-posta ve şifreyi kontrol edin.');
  };

  // Fareyle kart hafifçe 3B eğilir (yalnızca fareli cihazlarda; dokunmatikte sabit kalır)
  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card || e.pointerType !== 'mouse') return;
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    card.style.transform = `perspective(1200px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
  };

  return (
    <div className="org-login relative h-full overflow-y-auto overflow-x-hidden" onPointerMove={tilt}>
      <Backdrop />

      <div className="relative z-10 min-h-full flex flex-col items-center justify-center px-5 py-8 md:py-12">
        <OrbScene />

        <div className="org-rise text-center mt-2 mb-6 md:mb-8" style={{ animationDelay: '0.15s' }}>
          <h1 className="org-title text-3xl md:text-5xl font-extrabold tracking-tight">Organize Yönetim</h1>
          <p className="text-sm md:text-lg text-[#aab3d6] mt-2">Tek girişle tüm projelerin yönetimi</p>
        </div>

        <form
          ref={cardRef}
          onSubmit={submit}
          autoComplete="off"
          className="org-glass org-rise relative w-full max-w-[27rem] md:max-w-[34rem] rounded-3xl p-6 sm:p-8 md:p-10 space-y-4 md:space-y-5"
          style={{ animationDelay: '0.3s' }}
        >
          <div className="org-sheen" />

          {error && (
            <div className="relative bg-red-500/10 border border-red-400/30 text-red-200 text-sm md:text-base rounded-xl p-3">{error}</div>
          )}
          {results && (
            <ul className="relative text-xs md:text-sm text-[#aab3d6] space-y-1">
              {results.map((r) => (
                <li key={r.id} className="flex gap-2">
                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${r.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />
                  <span>
                    {PROJECTS.find((p) => p.id === r.id)!.name}: {r.ok ? 'giriş yapıldı' : r.message}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <label className="relative block">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8f9ac4] pointer-events-none" />
            <input
              type="email"
              required
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-posta"
              className="org-input w-full py-3.5 md:py-4 pl-12 pr-4 rounded-xl text-base md:text-lg"
            />
          </label>

          <label className="relative block">
            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8f9ac4] pointer-events-none" />
            <input
              type={show ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifre"
              className="org-input w-full py-3.5 md:py-4 pl-12 pr-12 rounded-xl text-base md:text-lg"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#8f9ac4] hover:text-white"
            >
              {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </label>

          <button
            type="submit"
            disabled={busy || Date.now() < lockedUntil}
            className="org-btn relative w-full py-3.5 md:py-4 rounded-xl text-white text-base md:text-lg font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Giriş yapılıyor...
              </>
            ) : (
              <>
                Giriş yap <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>

          <p className="relative text-xs md:text-sm text-[#8f9ac4] text-center leading-relaxed">
            Hangi projede hesabınız yönetici ise o projenin paneli açılır. Kod gerekmez, e-posta ve şifre yeterlidir.
          </p>
        </form>

        <div className="org-rise flex items-center gap-2 mt-6 text-[11px] md:text-xs text-[#6f7aa6]" style={{ animationDelay: '0.5s' }}>
          <Lock className="w-3.5 h-3.5" /> Uçtan uca şifreli bağlantı · {PROJECTS.map((p) => p.short).join(' · ')}
        </div>
      </div>
    </div>
  );
}

/** Arka plan: hareketli ışık bulutları, perspektifli ızgara zemin, uçuşan parçacıklar */
function Backdrop() {
  const particles = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 97.13 + n * 13.7) + 1) / 2); // sabit sözde rastgele
        return {
          left: `${r(1) * 100}%`,
          top: `${55 + r(2) * 45}%`,
          size: 1 + r(3) * 2.5,
          dur: 9 + r(4) * 10,
          delay: -r(5) * 18,
          dx: `${(r(6) - 0.5) * 120}px`
        };
      }),
    []
  );
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="org-aurora" style={{ width: '55vmax', height: '55vmax', left: '-18vmax', top: '-20vmax', background: '#2f7f9a' }} />
      <div
        className="org-aurora"
        style={{ width: '50vmax', height: '50vmax', right: '-20vmax', top: '5vmax', background: '#ff6b00', opacity: 0.32, animationDelay: '-7s' }}
      />
      <div
        className="org-aurora"
        style={{ width: '60vmax', height: '45vmax', left: '10vmax', bottom: '-25vmax', background: '#3b3fd8', opacity: 0.45, animationDelay: '-13s' }}
      />
      <div className="org-floor" />
      {particles.map((p, i) => (
        <span
          key={i}
          className="org-particle"
          style={
            {
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              '--dx': p.dx
            } as React.CSSProperties
          }
        />
      ))}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.65) 100%)' }} />
    </div>
  );
}

/** 3B sahne: parlayan çekirdek, eğik halkalar ve çekirdeğin etrafında dönen üç proje logosu */
function OrbScene() {
  return (
    <div className="org-orb-scene org-rise relative w-56 h-56 md:w-80 md:h-80 mb-2" aria-hidden>
      <div className="org-ring" style={{ inset: '6%' }} />
      <div className="org-ring" style={{ inset: '-4%', animationDuration: '16s', animationDirection: 'reverse', opacity: 0.6 }} />
      <div className="org-core absolute left-1/2 top-1/2 w-20 h-20 md:w-28 md:h-28 rounded-full flex items-center justify-center">
        <Lock className="w-8 h-8 md:w-11 md:h-11 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]" />
      </div>
      <div className="org-orbit">
        <div className="org-orbit-spin">
          {PROJECTS.map((p, i) => (
            <div key={p.id} className="org-orbit-item" style={{ '--a': `${i * (360 / PROJECTS.length)}deg`, '--r': 'var(--orbit-r)' } as React.CSSProperties}>
              <div
                className="org-orbit-face w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white p-1.5 border border-white/40"
                style={{ '--a': `${i * (360 / PROJECTS.length)}deg`, boxShadow: `0 0 26px 2px ${p.accent}aa, 0 8px 20px rgba(0,0,0,0.5)` } as React.CSSProperties}
              >
                <img src={p.logo} alt="" className="w-full h-full object-contain rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
