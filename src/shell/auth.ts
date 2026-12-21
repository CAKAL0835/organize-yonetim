import { PROJECTS as ALL_PROJECTS, SUPA_PROJECTS as PROJECTS, projectById, type ProjectId } from './projects';

export type SignInResult = { id: ProjectId; ok: boolean; message?: string };

/**
 * Tek giriş: aynı e-posta ve şifreyle üç Supabase projesine birden oturum açar (kod adımı yok).
 * Yönetici yetkisi her projede kendi kurallarıyla (RLS / rol) ayrıca denetlenir;
 * bir projede giriş başarısız olursa o projenin modülü kendi giriş formunu gösterir.
 */
/**
 * Ortak girişte yazılan bilgiler yalnızca bellekte tutulur (diske yazılmaz, adrese eklenmez).
 * Web panelli projelerin (Acil Destek) giriş formunu otomatik doldurmak için kullanılır; çıkışta silinir.
 */
const PROJECTS_HAVE_WEB = ALL_PROJECTS.some((p) => !!p.web);
let shared: { email: string; password: string } | null = null;
export const getSharedCredentials = () => shared;

export async function signInAll(email: string, password: string): Promise<SignInResult[]> {
  shared = { email: email.trim(), password };
  const results = await Promise.allSettled(
    PROJECTS.map((p) => p.client.auth.signInWithPassword({ email: email.trim(), password }))
  );
  return results.map((r, i) => {
    const id = PROJECTS[i].id;
    if (r.status === 'rejected') return { id, ok: false, message: 'Bağlantı hatası' };
    if (r.value.error) {
      const m = r.value.error.message;
      return { id, ok: false, message: m === 'Invalid login credentials' ? 'E-posta veya şifre hatalı' : m };
    }
    return { id, ok: true };
  });
}

export async function hasAnySession(): Promise<boolean> {
  // Masaüstünde web panelli bir proje (Acil Destek) varsa, formunu doldurmak için şifre gerekir; şifre diske yazılmadığı için
  // uygulama her açılışta ortak girişi bir kez ister.
  if (!shared && typeof navigator !== 'undefined' && /Electron\//.test(navigator.userAgent) && PROJECTS_HAVE_WEB) return false;
  const sessions = await Promise.all(PROJECTS.map((p) => p.client.auth.getSession().then((r) => r.data.session).catch(() => null)));
  return sessions.some(Boolean);
}

export async function signOutAll(): Promise<void> {
  shared = null;
  // WillToYou kaynak paneliyle aynı: çıkışta sunucudaki oturum kaydı da kapatılır (işlev yoksa sessizce geçilir).
  try {
    await projectById('wty').client!.rpc('admin_forget_session');
  } catch {
    /* oturum zaten kapalı olabilir */
  }
  await Promise.allSettled(PROJECTS.map((p) => p.client.auth.signOut()));
}
