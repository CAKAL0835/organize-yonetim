import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Profile } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Select, Table, Td, Toggle, errorMessage, formatDate, unwrap, useLoad } from '../ui';

const UsersPage = ({ currentAdminId }: { currentAdminId: string }) => {
  const { data, error, reload, setError } = useLoad(async () => {
    const [profiles, referrals] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).then(unwrap),
      supabase.from('profile_referral_counts').select('*').then(unwrap),
    ]);
    const refMap = new Map((referrals as { id: string; referral_count: number }[]).map(r => [r.id, r.referral_count]));
    return (profiles as Profile[]).map(p => ({ ...p, referral_count: refMap.get(p.id) ?? 0 }));
  });
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [editing, setEditing] = useState<Profile | null>(null);

  const cities = useMemo(() => [...new Set((data ?? []).map(u => u.city).filter(Boolean))].sort() as string[], [data]);
  const filtered = (data ?? []).filter(u => {
    const q = search.toLocaleLowerCase('tr');
    const matches = !q || [u.name, u.email, u.phone, u.referral_code].some(v => v?.toLocaleLowerCase('tr').includes(q));
    return matches && (!city || u.city === city);
  });

  const save = async () => {
    if (!editing) return;
    try {
      const { name, phone, city, age, is_phone_verified, is_banned, is_admin } = editing;
      unwrap(await supabase.from('profiles').update({ name, phone, city, age, is_phone_verified, is_banned, is_admin }).eq('id', editing.id).select());
      setEditing(null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader title="Kullanıcılar" subtitle={`${data?.length ?? 0} kayıtlı kullanıcı`} />
      <ErrorBanner error={error} />
      <Card>
        <div className="flex flex-wrap gap-3 mb-4">
          <Input placeholder="Ad, e-posta, telefon veya davet kodu ara" value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
          <Select value={city} onChange={e => setCity(e.target.value)} className="max-w-[200px]">
            <option value="">Tüm şehirler</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon="person_search" text="Kullanıcı bulunamadı." />
        ) : (
          <Table head={['Ad', 'İletişim', 'Şehir', 'Davet', 'Durum', 'Kayıt', '']}>
            {filtered.map(u => (
              <tr key={u.id}>
                <Td>
                  <p className="font-semibold">{u.name || '—'}</p>
                  <p className="text-body-sm text-on-surface-variant font-label-currency">{u.referral_code}</p>
                </Td>
                <Td>
                  <p>{u.email}</p>
                  <p className="text-body-sm text-on-surface-variant">{u.phone || '—'}</p>
                </Td>
                <Td>{u.city || '—'}</Td>
                <Td>{u.referral_count}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {u.is_admin && <Badge tone="orange">Yönetici</Badge>}
                    {u.is_banned && <Badge tone="red">Engelli</Badge>}
                    <Badge tone={u.is_phone_verified ? 'green' : 'gold'}>{u.is_phone_verified ? 'Telefon onaylı' : 'Telefon onaysız'}</Badge>
                  </div>
                </Td>
                <Td className="text-on-surface-variant">{formatDate(u.created_at)}</Td>
                <Td><Button variant="ghost" icon="edit" onClick={() => setEditing(u)}>Düzenle</Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {editing && (
        <Modal
          title="Kullanıcıyı Düzenle"
          error={error}
          onClose={() => setEditing(null)}
          footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Vazgeç</Button><Button icon="save" onClick={save}>Kaydet</Button></>}
        >
          <Field label="Ad Soyad"><Input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
          <Field label="Telefon"><Input value={editing.phone ?? ''} onChange={e => setEditing({ ...editing, phone: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Şehir"><Input value={editing.city ?? ''} onChange={e => setEditing({ ...editing, city: e.target.value })} /></Field>
            <Field label="Yaş"><Input type="number" value={editing.age ?? ''} onChange={e => setEditing({ ...editing, age: e.target.value ? Number(e.target.value) : null })} /></Field>
          </div>
          <Toggle checked={editing.is_phone_verified} onChange={v => setEditing({ ...editing, is_phone_verified: v })} label="Telefon doğrulandı" />
          <Toggle checked={editing.is_banned} onChange={v => setEditing({ ...editing, is_banned: v })} label="Hesabı engelle (yarışmaya katılamaz)" />
          {editing.id !== currentAdminId && (
            <Toggle checked={editing.is_admin} onChange={v => setEditing({ ...editing, is_admin: v })} label="Yönetici yetkisi" />
          )}
        </Modal>
      )}
    </>
  );
};

export default UsersPage;
