import { useState } from 'react';
import { supabase } from './lib/supabase';
import { Button, inputCls } from './ui';
import logo from '../../assets/cs-logo.png';

// Yönetici girişi: e-posta + şifre. Rol sunucudaki profiles tablosundan okunur (CsGate);
// yönetici değilse ya da hesap askıdaysa oturum kapatılır.
export default function Login({ notice }: { notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'E-posta veya şifre hatalı.' : err.message);
  };

  return (
    <div className="cs-root min-h-screen flex items-center justify-center p-4 bg-cs-navy">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl p-7 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <img src={logo} alt="" className="w-12 h-12 rounded-xl object-contain" />
          <div>
            <h1 className="text-lg font-bold text-cs-navy">Yönetici girişi</h1>
            <p className="text-xs text-cs-muted">Çekilişle Sat — yalnızca yetkili yöneticiler</p>
          </div>
        </div>
        {(error || notice) && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3">{error || notice}</div>}
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta adresi" className={inputCls} autoComplete="username" />
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Şifre" className={inputCls} autoComplete="current-password" />
        <Button type="submit" loading={busy} className="w-full">
          Giriş Yap
        </Button>
      </form>
    </div>
  );
}
