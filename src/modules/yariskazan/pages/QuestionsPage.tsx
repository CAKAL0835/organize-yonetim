import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Contest, Question } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Select, Textarea, errorMessage, unwrap, useLoad } from '../ui';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Draft {
  id?: string;
  text: string;
  options: string[];
  correct: number;
  time_limit: number;
  sort_order: number;
  contest_id: string;
}

const emptyDraft = (contestId = ''): Draft => ({ text: '', options: ['', '', '', ''], correct: 0, time_limit: 10, sort_order: 0, contest_id: contestId });

export const QUESTION_STATUS: Record<Question['status'], { label: string; tone: 'neutral' | 'orange' | 'green' }> = {
  draft: { label: 'Taslak', tone: 'neutral' },
  live: { label: 'Yayında', tone: 'orange' },
  closed: { label: 'Kapandı', tone: 'green' },
};

const QuestionsPage = () => {
  const [contestFilter, setContestFilter] = useState('all');
  const { data, error, reload, setError } = useLoad(async () => {
    const [questions, contests] = await Promise.all([
      supabase.from('questions').select('*, question_keys(correct_answer)').order('sort_order').order('created_at').then(unwrap),
      supabase.from('contests').select('*').order('contest_date', { ascending: false }).then(unwrap),
    ]);
    return { questions: questions as Question[], contests: contests as Contest[] };
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const contestName = (id: string | null) => (id ? data?.contests.find(c => c.id === id)?.title ?? 'Yarışma' : 'Havuz');
  const questions = (data?.questions ?? []).filter(q =>
    contestFilter === 'all' ? true : contestFilter === 'pool' ? !q.contest_id : q.contest_id === contestFilter
  );

  const edit = (q: Question) =>
    setDraft({
      id: q.id,
      text: q.text,
      options: [...q.options],
      correct: q.question_keys?.correct_answer ?? 0,
      time_limit: q.time_limit,
      sort_order: q.sort_order,
      contest_id: q.contest_id ?? '',
    });

  const save = async () => {
    if (!draft) return;
    if (!draft.text.trim() || draft.options.some(o => !o.trim())) {
      setError('Soru metni ve dört şıkkın hepsi doldurulmalı.');
      return;
    }
    setBusy(true);
    try {
      const row = {
        text: draft.text.trim(),
        options: draft.options.map(o => o.trim()),
        time_limit: draft.time_limit,
        sort_order: draft.sort_order,
        contest_id: draft.contest_id || null,
      };
      const saved = unwrap(
        draft.id
          ? await supabase.from('questions').update(row).eq('id', draft.id).select().single()
          : await supabase.from('questions').insert(row).select().single()
      ) as Question;
      unwrap(await supabase.from('question_keys').upsert({ question_id: saved.id, correct_answer: draft.correct }).select());
      setDraft(null);
      setError(null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (q: Question) => {
    if (!confirm(`"${q.text}" sorusu silinsin mi? Bu soruya verilmiş cevaplar da silinir.`)) return;
    try {
      unwrap(await supabase.from('questions').delete().eq('id', q.id).select());
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Soru Havuzu"
        subtitle="Soruları hazırlayın ve yarışmalara atayın. Doğru cevabı yalnızca yöneticiler görebilir."
        actions={<Button icon="add" onClick={() => setDraft(emptyDraft(contestFilter !== 'all' && contestFilter !== 'pool' ? contestFilter : ''))}>Yeni Soru</Button>}
      />
      <ErrorBanner error={error} />
      <div className="mb-4 max-w-xs">
        <Select value={contestFilter} onChange={e => setContestFilter(e.target.value)}>
          <option value="all">Tüm sorular</option>
          <option value="pool">Yalnızca havuz (atanmamış)</option>
          {data?.contests.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
      </div>
      {questions.length === 0 ? (
        <Card><EmptyState icon="quiz" text="Henüz soru yok. “Yeni Soru” ile ekleyin." /></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {questions.map(q => (
            <Card key={q.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={QUESTION_STATUS[q.status].tone}>{QUESTION_STATUS[q.status].label}</Badge>
                    <Badge>{contestName(q.contest_id)}</Badge>
                    <Badge>Sıra {q.sort_order}</Badge>
                    <Badge>{q.time_limit} sn</Badge>
                  </div>
                  <p className="text-headline-sm font-headline-sm mt-1">{q.text}</p>
                </div>
                {q.status === 'draft' && (
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" icon="edit" onClick={() => edit(q)}>Düzenle</Button>
                    <Button variant="ghost" icon="delete" onClick={() => remove(q)} />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {q.options.map((o, i) => {
                  const correct = q.question_keys?.correct_answer === i;
                  return (
                    <div key={i} className={`flex items-center gap-2 px-3 py-2 rounded-lg ${correct ? 'bg-tertiary-container/20 text-tertiary' : 'bg-surface-container-high'}`}>
                      <span className="font-label-currency font-bold">{LETTERS[i]}</span>
                      <span>{o}</span>
                      {correct && <span className="material-symbols-outlined text-[18px] ml-auto">check</span>}
                    </div>
                  );
                })}
              </div>
              {!q.question_keys && <p className="text-body-sm text-error">Bu sorunun doğru cevabı tanımlı değil.</p>}
            </Card>
          ))}
        </div>
      )}

      {draft && (
        <Modal
          title={draft.id ? 'Soruyu Düzenle' : 'Yeni Soru'}
          error={error}
          onClose={() => setDraft(null)}
          footer={<><Button variant="secondary" onClick={() => setDraft(null)}>Vazgeç</Button><Button icon="save" onClick={save} disabled={busy}>Kaydet</Button></>}
        >
          <Field label="Soru"><Textarea value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} /></Field>
          {draft.options.map((o, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label={`${LETTERS[i]} şıkkı`}>
                <Input value={o} onChange={e => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? e.target.value : x)) })} />
              </Field>
              <label className="flex items-center gap-1.5 pb-3 text-body-sm whitespace-nowrap cursor-pointer">
                <input type="radio" name="correct" checked={draft.correct === i} onChange={() => setDraft({ ...draft, correct: i })} />
                Doğru
              </label>
            </div>
          ))}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Süre (sn)"><Input type="number" min={5} max={120} value={draft.time_limit} onChange={e => setDraft({ ...draft, time_limit: Number(e.target.value) })} /></Field>
            <Field label="Sıra"><Input type="number" value={draft.sort_order} onChange={e => setDraft({ ...draft, sort_order: Number(e.target.value) })} /></Field>
            <Field label="Yarışma">
              <Select value={draft.contest_id} onChange={e => setDraft({ ...draft, contest_id: e.target.value })}>
                <option value="">Havuz</option>
                {data?.contests.filter(c => c.status !== 'finished').map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            </Field>
          </div>
        </Modal>
      )}
    </>
  );
};

export default QuestionsPage;
