import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { ReviewStatus, Task, TaskSubmission } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Select, Table, Td, Textarea, Toggle, errorMessage, formatDate, formatTL, todayISO, unwrap, useLoad } from '../ui';

const SUB_STATUS: Record<ReviewStatus, { label: string; tone: 'gold' | 'green' | 'red' }> = {
  pending: { label: 'Bekliyor', tone: 'gold' },
  approved: { label: 'Onaylandı', tone: 'green' },
  rejected: { label: 'Reddedildi', tone: 'red' },
};
const METHOD = { card: 'Kart', wallet: 'Cüzdan', transfer: 'Havale' } as const;

type TaskDraft = Omit<Task, 'id' | 'created_at'> & { id?: string };
const emptyTask = (): TaskDraft => ({ title: '', description: '', organization: '', amount: null, task_date: todayISO(), deadline: null, is_published: true });

const TasksPage = () => {
  const [tab, setTab] = useState<'tasks' | 'reviews'>('reviews');
  const [subFilter, setSubFilter] = useState<ReviewStatus | 'all'>('pending');
  const { data, error, reload, setError } = useLoad(async () => {
    const [tasks, subs] = await Promise.all([
      supabase.from('tasks').select('*').order('task_date', { ascending: false }).then(unwrap),
      supabase.from('task_submissions').select('*, profiles!task_submissions_user_id_fkey(name, email, phone), tasks(title, amount)').order('created_at', { ascending: false }).then(unwrap),
    ]);
    return { tasks: tasks as Task[], subs: subs as TaskSubmission[] };
  });
  const [draft, setDraft] = useState<TaskDraft | null>(null);

  const saveTask = async () => {
    if (!draft?.title.trim()) {
      setError('Görev başlığı zorunlu.');
      return;
    }
    try {
      const { id, ...row } = draft;
      const payload = { ...row, organization: row.organization || null, deadline: row.deadline || null };
      unwrap(id ? await supabase.from('tasks').update(payload).eq('id', id).select() : await supabase.from('tasks').insert(payload).select());
      setDraft(null);
      setError(null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const removeTask = async (t: Task) => {
    if (!confirm(`"${t.title}" görevi ve bu göreve ait tüm teslimler silinsin mi?`)) return;
    try {
      unwrap(await supabase.from('tasks').delete().eq('id', t.id).select());
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const review = async (s: TaskSubmission, status: ReviewStatus) => {
    const note = status === 'rejected' ? prompt('Ret nedeni (kullanıcıya gösterilir):') ?? '' : null;
    try {
      const { data: auth } = await supabase.auth.getUser();
      unwrap(
        await supabase
          .from('task_submissions')
          .update({ status, review_note: note, reviewed_at: new Date().toISOString(), reviewed_by: auth.user?.id })
          .eq('id', s.id)
          .select()
      );
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const openReceipt = async (path: string) => {
    const { data: signed, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);
    if (error) setError(error.message);
    else window.open(signed.signedUrl, '_blank', 'noopener');
  };

  const subs = (data?.subs ?? []).filter(s => subFilter === 'all' || s.status === subFilter);
  const pendingCount = data?.subs.filter(s => s.status === 'pending').length ?? 0;

  const tabClass = (active: boolean) => `px-4 py-2 rounded-lg font-label-md text-label-md font-bold ${active ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:text-on-surface'}`;

  return (
    <>
      <PageHeader
        title="Görevler & Onaylar"
        subtitle="Ödül için zorunlu sosyal sorumluluk görevleri ve kullanıcı teslimleri"
        actions={<Button icon="add" onClick={() => { setTab('tasks'); setDraft(emptyTask()); }}>Yeni Görev</Button>}
      />
      <ErrorBanner error={error} />
      <div className="flex gap-2 mb-4">
        <button type="button" className={tabClass(tab === 'reviews')} onClick={() => setTab('reviews')}>Onay Kuyruğu {pendingCount > 0 && <Badge tone="gold">{pendingCount}</Badge>}</button>
        <button type="button" className={tabClass(tab === 'tasks')} onClick={() => setTab('tasks')}>Görevler</button>
      </div>

      {tab === 'reviews' && (
        <Card>
          <div className="mb-4 max-w-[220px]">
            <Select value={subFilter} onChange={e => setSubFilter(e.target.value as ReviewStatus | 'all')}>
              <option value="pending">Bekleyenler</option>
              <option value="approved">Onaylananlar</option>
              <option value="rejected">Reddedilenler</option>
              <option value="all">Tümü</option>
            </Select>
          </div>
          {subs.length === 0 ? (
            <EmptyState icon="inbox" text="Bu durumda teslim yok." />
          ) : (
            <Table head={['Kullanıcı', 'Görev', 'Yöntem', 'Tarih', 'Durum', '']}>
              {subs.map(s => (
                <tr key={s.id}>
                  <Td>
                    <p className="font-semibold">{s.profiles?.name || '—'}</p>
                    <p className="text-body-sm text-on-surface-variant">{s.profiles?.phone || s.profiles?.email}</p>
                  </Td>
                  <Td>
                    <p>{s.tasks?.title}</p>
                    <p className="text-body-sm text-on-surface-variant">{formatTL(s.tasks?.amount)}</p>
                  </Td>
                  <Td>
                    {METHOD[s.method]}
                    {s.receipt_path && <button type="button" className="block text-body-sm text-primary underline" onClick={() => openReceipt(s.receipt_path!)}>Dekontu gör</button>}
                  </Td>
                  <Td className="text-on-surface-variant">{formatDate(s.created_at, true)}</Td>
                  <Td>
                    <Badge tone={SUB_STATUS[s.status].tone}>{SUB_STATUS[s.status].label}</Badge>
                    {s.review_note && <p className="text-body-sm text-on-surface-variant mt-1">{s.review_note}</p>}
                  </Td>
                  <Td>
                    <div className="flex gap-1 justify-end">
                      {s.status !== 'approved' && <Button variant="success" icon="check" onClick={() => review(s, 'approved')}>Onayla</Button>}
                      {s.status !== 'rejected' && <Button variant="ghost" icon="close" onClick={() => review(s, 'rejected')}>Reddet</Button>}
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {tab === 'tasks' && (
        <Card>
          {!data?.tasks.length ? (
            <EmptyState icon="volunteer_activism" text="Henüz görev yok. Her yarışma günü için bir görev tanımlayın." />
          ) : (
            <Table head={['Gün', 'Görev', 'Kurum', 'Tutar', 'Teslim', 'Durum', '']}>
              {data.tasks.map(t => {
                const taskSubs = data.subs.filter(s => s.task_id === t.id);
                return (
                  <tr key={t.id}>
                    <Td className="whitespace-nowrap">{formatDate(t.task_date)}</Td>
                    <Td><p className="font-semibold">{t.title}</p><p className="text-body-sm text-on-surface-variant line-clamp-1">{t.description}</p></Td>
                    <Td>{t.organization || '—'}</Td>
                    <Td>{formatTL(t.amount)}</Td>
                    <Td>{taskSubs.filter(s => s.status === 'approved').length} / {taskSubs.length}</Td>
                    <Td><Badge tone={t.is_published ? 'green' : 'neutral'}>{t.is_published ? 'Yayında' : 'Gizli'}</Badge></Td>
                    <Td>
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" icon="edit" onClick={() => setDraft({ ...t })} />
                        <Button variant="ghost" icon="delete" onClick={() => removeTask(t)} />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {draft && (
        <Modal
          title={draft.id ? 'Görevi Düzenle' : 'Yeni Görev'}
          error={error}
          onClose={() => setDraft(null)}
          footer={<><Button variant="secondary" onClick={() => setDraft(null)}>Vazgeç</Button><Button icon="save" onClick={saveTask}>Kaydet</Button></>}
        >
          <Field label="Başlık"><Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Örn. Engelliler Vakfı'na 50 TL bağış" /></Field>
          <Field label="Açıklama"><Textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kurum"><Input value={draft.organization ?? ''} onChange={e => setDraft({ ...draft, organization: e.target.value })} /></Field>
            <Field label="Tutar (TL)"><Input type="number" min={0} value={draft.amount ?? ''} onChange={e => setDraft({ ...draft, amount: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
            <Field label="Yarışma günü"><Input type="date" value={draft.task_date} onChange={e => setDraft({ ...draft, task_date: e.target.value })} /></Field>
            <Field label="Son teslim (isteğe bağlı)"><Input type="datetime-local" value={draft.deadline?.slice(0, 16) ?? ''} onChange={e => setDraft({ ...draft, deadline: e.target.value ? new Date(e.target.value).toISOString() : null })} /></Field>
          </div>
          <Toggle checked={draft.is_published} onChange={v => setDraft({ ...draft, is_published: v })} label="Kullanıcılara göster" />
        </Modal>
      )}
    </>
  );
};

export default TasksPage;
