import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Host } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Table, Td, Toggle, errorMessage, unwrap, useLoad } from '../ui';

type HostDraft = Omit<Host, 'id' | 'profiles'> & { id?: string; account_email: string };
const emptyHost = (): HostDraft => ({ name: '', link: '', location: '', is_active: true, is_tomorrow: false, sort_order: 0, user_id: null, account_email: '' });

const HostsPage = () => {
  const { data, error, reload, setError } = useLoad(async () => unwrap(await supabase.from('hosts').select('*, profiles(name, email)').order('sort_order').order('name')) as Host[]);
  const [draft, setDraft] = useState<HostDraft | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!draft?.name.trim()) {
      setError('Sunucu adı zorunlu.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { id, account_email, ...row } = draft;
      // Sunucu paneli için bağlı hesap: yarışmacı uygulamasına bu e-postayla giren kişi panele geçebilir
      let user_id: string | null = null;
      const email = account_email.trim();
      if (email) {
        const found = unwrap(await supabase.from('profiles').select('id').ilike('email', email.replace(/[\\%_]/g, c => '\\' + c)).limit(1)) as { id: string }[];
        if (!found.length) {
          setError(`${email} ile kayıtlı kullanıcı yok. Sunucu önce yarışmacı uygulamasından kayıt olmalı.`);
          return;
        }
        user_id = found[0].id;
        // Bir hesap yalnızca bir sunucuya bağlanabilir
        const taken = (data ?? []).find(h => h.user_id === user_id && h.id !== id);
        if (taken) {
          setError(`${email} zaten “${taken.name}” sunucusuna bağlı. Önce o sunucudan kaldırın ya da başka bir e-posta yazın.`);
          return;
        }
      }
      const payload = { ...row, user_id, link: row.link || null, location: row.location || null };
      unwrap(id ? await supabase.from('hosts').update(payload).eq('id', id).select() : await supabase.from('hosts').insert(payload).select());
      setDraft(null);
      setError(null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const closeForm = () => {
    setDraft(null);
    setError(null);
  };

  const quickToggle = async (h: Host, field: 'is_active' | 'is_tomorrow') => {
    try {
      unwrap(await supabase.from('hosts').update({ [field]: !h[field] }).eq('id', h.id).select());
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (h: Host) => {
    if (!confirm(`${h.name} silinsin mi?`)) return;
    try {
      unwrap(await supabase.from('hosts').delete().eq('id', h.id).select());
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Sunucular"
        subtitle="Yayındaki sunucular yarışma ekranında, “yarının sunucuları” ana sayfada görünür."
        actions={<Button icon="add" onClick={() => setDraft(emptyHost())}>Yeni Sunucu</Button>}
      />
      <ErrorBanner error={error} />
      <Card>
        {!data?.length ? (
          <EmptyState icon="mic" text="Henüz sunucu eklenmedi." />
        ) : (
          <Table head={['Ad', 'Konum', 'Panel hesabı', 'Bağlantı', 'Bugün yayında', 'Yarın', '']}>
            {data.map(h => (
              <tr key={h.id}>
                <Td className="font-semibold">{h.name}</Td>
                <Td>{h.location || '—'}</Td>
                <Td>{h.profiles?.email ? <Badge tone="green">{h.profiles.email}</Badge> : <span className="text-on-surface-variant">Bağlı değil</span>}</Td>
                <Td>{h.link ? <a href={h.link} target="_blank" rel="noopener noreferrer" className="text-primary underline">Profil</a> : '—'}</Td>
                <Td><button type="button" onClick={() => quickToggle(h, 'is_active')}><Badge tone={h.is_active ? 'orange' : 'neutral'}>{h.is_active ? 'Yayında' : 'Kapalı'}</Badge></button></Td>
                <Td><button type="button" onClick={() => quickToggle(h, 'is_tomorrow')}><Badge tone={h.is_tomorrow ? 'gold' : 'neutral'}>{h.is_tomorrow ? 'Duyuruldu' : '—'}</Badge></button></Td>
                <Td>
                  <div className="flex gap-1 justify-end">
                    <Button variant="ghost" icon="edit" onClick={() => { const { profiles, ...rest } = h; setDraft({ ...rest, account_email: profiles?.email ?? '' }); }} />
                    <Button variant="ghost" icon="delete" onClick={() => remove(h)} />
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {draft && (
        <Modal
          title={draft.id ? 'Sunucuyu Düzenle' : 'Yeni Sunucu'}
          error={error}
          onClose={closeForm}
          footer={<><Button variant="secondary" onClick={closeForm}>Vazgeç</Button><Button icon="save" onClick={save} disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button></>}
        >
          <Field label="Ad Soyad"><Input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Konum (örn. İstanbul, Londra)"><Input value={draft.location ?? ''} onChange={e => setDraft({ ...draft, location: e.target.value })} /></Field>
            <Field label="Sıra"><Input type="number" value={draft.sort_order} onChange={e => setDraft({ ...draft, sort_order: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Sunucu paneli hesabı (e-posta)" hint="Sunucu, yarışmacı uygulamasına bu e-postayla girince Profil’de “Sunucu Paneline Geç” butonunu görür. Boş: panel yok.">
            <Input type="email" value={draft.account_email} onChange={e => setDraft({ ...draft, account_email: e.target.value })} placeholder="sunucu@ornek.com" />
          </Field>
          <Field label="Sosyal medya bağlantısı"><Input type="url" value={draft.link ?? ''} onChange={e => setDraft({ ...draft, link: e.target.value })} placeholder="https://" /></Field>
          <Toggle checked={draft.is_active} onChange={v => setDraft({ ...draft, is_active: v })} label="Bugünkü yayında" />
          <Toggle checked={draft.is_tomorrow} onChange={v => setDraft({ ...draft, is_tomorrow: v })} label="Yarının sunucusu olarak duyur" />
        </Modal>
      )}
    </>
  );
};

export default HostsPage;
