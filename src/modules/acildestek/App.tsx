import { useEffect, useRef } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { projectById } from '../../shell/projects';
import { getSharedCredentials } from '../../shell/auth';

// Acil Destek'in yönetimi Laravel web panelidir (Supabase değil). Panel kendi giriş sayfasıyla açılır;
// masaüstünde uygulamanın içinde ayrı bir oturum bölmesinde (webview), telefonda tarayıcıda çalışır.
const URL = projectById('ad').web!;
const isElectron = typeof navigator !== 'undefined' && /Electron\//.test(navigator.userAgent);

export default function AcilDestekModule() {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isElectron || !host.current) return;
    const wv = document.createElement('webview') as HTMLElement & { reload: () => void };
    wv.setAttribute('src', URL);
    wv.setAttribute('partition', 'persist:acildestek'); // oturum bu bölmede kalır, diğer panellerden ayrıdır
    wv.style.cssText = 'width:100%;height:100%;border:0;background:#fff';
    // Panelin giriş sayfası açılınca ortak girişteki e-posta/şifre forma yazılıp gönderilir (en fazla bir kez, yalnızca panelin kendi adresinde).
    let tried = false;
    const autoLogin = () => {
      const c = getSharedCredentials();
      const w = wv as unknown as { getURL: () => string; executeJavaScript: (code: string) => Promise<unknown> };
      if (tried || !c) return;
      const u = new window.URL(w.getURL());
      if (u.origin !== new window.URL(URL).origin || !/\/(auth\/)?login\/?$/.test(u.pathname)) return;
      tried = true;
      const code = `(() => {
        const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
        const pw = document.querySelector('input[type=password]');
        const em = document.querySelector('input[type=email], input[name=email], input[name=username], input[type=text]');
        if (!pw || !em) return false;
        set(em, ${JSON.stringify(c.email)}); set(pw, ${JSON.stringify(c.password)});
        const f = pw.form; if (!f) return false;
        f.requestSubmit ? f.requestSubmit() : f.submit();
        return true;
      })()`;
      void w.executeJavaScript(code).catch(() => undefined);
    };
    wv.addEventListener('dom-ready', autoLogin);
    host.current.appendChild(wv);
    view.current = wv;
    return () => {
      wv.remove();
      view.current = null;
    };
  }, []);

  if (!isElectron) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-org-50">
        <div className="max-w-sm text-center space-y-4">
          <h1 className="text-xl font-semibold text-org-900">Acil Destek yönetimi</h1>
          <p className="text-sm text-org-500">Bu panel kendi web sayfasında çalışır. Giriş yaptıktan sonra yönetim ekranı açılır.</p>
          <a
            href={URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-org-900 text-white font-medium"
          >
            Paneli aç <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="shrink-0 flex items-center justify-end px-3 h-9 bg-org-50 border-b border-org-100">
        <button
          onClick={() => (view.current as unknown as { reload: () => void } | null)?.reload()}
          className="flex items-center gap-1.5 text-xs text-org-500 hover:text-org-900"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Yenile
        </button>
      </div>
      <div ref={host} className="flex-1 min-h-0" />
    </div>
  );
}
