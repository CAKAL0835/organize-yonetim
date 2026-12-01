import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { describeError } from '../lib/data';
import { Badge, Button, Card, EmptyState, PageTitle, inputCls, useDialog } from '../ui';
import { useCs } from '../App';

interface AdminRow {
  id: string;
  name: string;
  email: string;
}

// Yöneticiler: mevcut yöneticileri listeler; e-postayla kullanıcıya yönetici rolü verir veya kaldırır.
export default function Admins() {
  const { user: me } = useCs();
  const dialog = useDialog();
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('id, full_name, email').eq('role', 'admin').order('created_at');
    if (error) dialog.alert('Hata', describeError(error));
    else setAdmins((data ?? []).map((p) => ({ id: p.id, name: p.full_name || '(isimsiz)', email: p.email ?? '' })));
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setRole = async (profileId: string, role: 'admin' | 'user') => {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', profileId);
    if (error) {
      dialog.alert('Hata', describeError(error));
      return false;
    }
    await load();
    return true;
  };

  const add = async () => {
    const target = email.trim().toLowerCase();
    if (!target) return dialog.alert('Hata', 'E-posta adresini girin');
    setBusy(true);
    const { data, error } = await supabase.from('profiles').select('id, role').ilike('email', target).maybeSingle();
    if (error || !data) {
      setBusy(false);
      return dialog.alert('Bulunamadı', 'Bu e-postayla kayıtlı kullanıcı yok');
    }
    if (data.role === 'admin') {
      setBusy(false);
      return dialog.alert('Bilgi', 'Bu kullanıcı zaten yönetici');
    }
    const ok = await dialog.confirm('Yönetici yap', `${target} hesabına Çekilişle Sat yönetici yetkisi verilsin mi?`, { confirmLabel: 'Yönetici Yap' });
    if (!ok) return setBusy(false);
    const done = await setRole(data.id, 'admin');
    setBusy(false);
    if (done) setEmail('');
  };

  const remove = async (a: AdminRow) => {
    if (a.id === me.id) return dialog.alert('Hata', 'Kendi yönetici yetkinizi kaldıramazsınız');
    if (await dialog.confirm('Yetkiyi Kaldır', `${a.name} artık yönetici olmayacak. Emin misiniz?`, { confirmLabel: 'Kaldır', danger: true })) setRole(a.id, 'user');
  };

  return (
    <>
      <PageTitle title="Yöneticiler" />
      <Card className="space-y-3 mb-5 max-w-xl">
        <h2 className="font-bold text-cs-navy">Yönetici ekle</h2>
        <p className="text-sm text-cs-muted">Kullanıcı önce uygulamaya kayıt olmuş olmalı.</p>
        <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Kullanıcının e-posta adresi" />
        <Button loading={busy} onClick={add}>
          Yönetici Yap
        </Button>
      </Card>

      <h2 className="text-lg font-bold text-cs-navy mb-2">Mevcut Yöneticiler ({admins.length})</h2>
      {loading && <EmptyState text="Yükleniyor..." />}
      <div className="grid gap-3 md:grid-cols-2">
        {admins.map((a) => (
          <Card key={a.id} className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-bold text-cs-navy">{a.name}</p>
              <p className="text-sm text-cs-muted truncate">{a.email}</p>
            </div>
            {a.id === me.id ? (
              <Badge tone="navy">Siz</Badge>
            ) : (
              <Button variant="secondary" onClick={() => remove(a)}>
                Kaldır
              </Button>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
