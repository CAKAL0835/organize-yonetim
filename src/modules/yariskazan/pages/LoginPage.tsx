import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button, ErrorBanner, Field, Input } from '../ui';
import logo from '../../../assets/yk-logo.png';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    setError(error ? (error.message === 'Invalid login credentials' ? 'E-posta veya şifre hatalı.' : error.message) : null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[32rem] h-[32rem] bg-primary-container/15 rounded-full blur-3xl pointer-events-none" />
      <form onSubmit={handleSubmit} className="relative w-full max-w-sm rounded-xl bg-surface-container/80 backdrop-blur-xl p-8 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center gap-3 mb-2">
          <img src={logo} alt="Yarış Kazan" className="w-12 h-12 rounded-lg" />
          <div>
            <h1 className="text-headline-md font-headline-md">Yarış Kazan Yönetim</h1>
            <p className="text-body-sm text-on-surface-variant">Yalnızca yetkili yöneticiler</p>
          </div>
        </div>
        <ErrorBanner error={error} />
        <Field label="E-posta">
          <Input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Şifre">
          <Input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        <Button type="submit" icon="login" disabled={busy} className="py-3">
          {busy ? 'Giriş yapılıyor...' : 'Giriş Yap'}
        </Button>
      </form>
    </div>
  );
};

export default LoginPage;
