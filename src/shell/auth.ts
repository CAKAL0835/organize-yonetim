import { PROJECTS, projectById, type ProjectId } from './projects';

export type SignInResult = { id: ProjectId; ok: boolean; message?: string };

/**
 * Tek giriş: aynı e-posta ve şifreyle üç Supabase projesine birden oturum açar (kod adımı yok).
 * Yönetici yetkisi her projede kendi kurallarıyla (RLS / rol) ayrıca denetlenir;
 * bir projede giriş başarısız olursa o projenin modülü kendi giriş formunu gösterir.
 */
export async function signInAll(email: string, password: string): Promise<SignInResult[]> {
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
  const sessions = await Promise.all(PROJECTS.map((p) => p.client.auth.getSession().then((r) => r.data.session).catch(() => null)));
  return sessions.some(Boolean);
}

export async function signOutAll(): Promise<void> {
  // WillToYou kaynak paneliyle aynı: çıkışta sunucudaki oturum kaydı da kapatılır (işlev yoksa sessizce geçilir).
  try {
    await projectById('wty').client.rpc('admin_forget_session');
  } catch {
    /* oturum zaten kapalı olabilir */
  }
  await Promise.allSettled(PROJECTS.map((p) => p.client.auth.signOut()));
}
