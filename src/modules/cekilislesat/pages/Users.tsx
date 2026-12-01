import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { describeError } from '../lib/data';
import { Badge, Button, Card, Chip, EmptyState, PageTitle, useDialog } from '../ui';
import { useCs } from '../App';

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  active: boolean;
  role: 'user' | 'admin';
}
type Filter = 'all' | 'active' | 'suspended';

// Kullanıcı yönetimi: arama, filtre ve hesabı askıya alma / yeniden etkinleştirme.
export default function UsersPage() {
  const { user: me } = useCs();
  const dialog = useDialog();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    let active = true;
    supabase
      .from('profiles')
      .select('id, full_name, email, phone, role, is_active, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) dialog.alert('Hata', describeError(error));
        else
          setUsers(
            (data ?? []).map((p) => ({
              id: p.id,
              name: p.full_name || '(isimsiz)',
              email: p.email ?? '',
              phone: p.phone ?? '-',
              createdAt: p.created_at,
              active: p.is_active,
              role: p.role
            }))
          );
        setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async (u: UserRow) => {
    if (u.id === me.id) return dialog.alert('Hata', 'Kendi hesabınızı askıya alamazsınız');
    const suspend = u.active;
    const ok = await dialog.confirm(suspend ? 'Hesabı Askıya Al' : 'Hesabı Etkinleştir', `${u.name} için işlem yapılsın mı?`, { confirmLabel: 'Evet', danger: suspend });
    if (!ok) return;
    const { error } = await supabase.from('profiles').update({ is_active: !suspend }).eq('id', u.id);
    if (error) return dialog.alert('Hata', describeError(error));
    setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, active: !suspend } : x)));
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      const matches = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.phone.includes(q);
      const byFilter = filter === 'all' || (filter === 'active' ? u.active : !u.active);
      return matches && byFilter;
    });
  }, [users, query, filter]);

  return (
    <>
      <PageTitle title="Kullanıcılar" />
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-cs-muted absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ad, e-posta veya telefon ara..."
          className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-cs-border text-sm focus:outline-none focus:ring-2 focus:ring-cs-orange/50"
        />
      </div>
      <div className="flex gap-2 mb-2">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          Tümü
        </Chip>
        <Chip active={filter === 'active'} onClick={() => setFilter('active')}>
          Aktif
        </Chip>
        <Chip active={filter === 'suspended'} onClick={() => setFilter('suspended')}>
          Askıda
        </Chip>
      </div>
      <p className="text-xs text-cs-muted mb-3">{shown.length} kullanıcı</p>
      {loading && <EmptyState text="Yükleniyor..." />}
      {!loading && shown.length === 0 && <EmptyState text="Kullanıcı bulunamadı" />}
      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((u) => (
          <Card key={u.id} className="space-y-3">
            <div className="flex gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-cs-navy">{u.name}</p>
                <p className="text-sm text-cs-muted truncate">{u.email}</p>
                <p className="text-sm text-cs-muted">
                  {u.phone} · Kayıt: {new Date(u.createdAt).toLocaleDateString('tr-TR')}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {u.role === 'admin' && <Badge tone="navy">Yönetici</Badge>}
                <Badge tone={u.active ? 'success' : 'muted'}>{u.active ? 'Aktif' : 'Askıda'}</Badge>
              </div>
            </div>
            {u.id !== me.id && (
              <Button variant="secondary" className="w-full" onClick={() => toggle(u)}>
                {u.active ? 'Askıya Al' : 'Etkinleştir'}
              </Button>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
