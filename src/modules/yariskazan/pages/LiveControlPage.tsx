import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Contest, ContestStats, Participant, Question } from '../types';
import { CONTEST_STATUS } from './DashboardPage';
import { QUESTION_STATUS } from './QuestionsPage';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Icon, Input, Modal, PageHeader, Select, errorMessage, formatDate, todayISO, unwrap, useLoad } from '../ui';

const LETTERS = ['A', 'B', 'C', 'D'];
const POLL_MS = 3000;

// Yarışma formu: sponsor cevap linki ve değişken ödül (para veya ürün)
type ContestDraft = Pick<Contest, 'title' | 'contest_date' | 'sponsor_name' | 'answer_url' | 'prize_label' | 'prize_amount'> & { id?: string };

const blankContest = (): ContestDraft => ({
  title: `Yarış Kazan · ${formatDate(todayISO())}`,
  contest_date: todayISO(),
  sponsor_name: null,
  answer_url: null,
  prize_label: null,
  prize_amount: null,
});

const cleanDraft = (d: ContestDraft) => ({
  title: d.title.trim(),
  contest_date: d.contest_date,
  sponsor_name: d.sponsor_name?.trim() || null,
  answer_url: d.answer_url?.trim() || null,
  prize_label: d.prize_label?.trim() || null,
  prize_amount: d.prize_amount ?? null,
});

// Sponsorun sayfasına konacak cevap butonu (iframe) kodu
const embedSnippet = (webUrl: string) =>
  `<iframe src="${webUrl}/?embed=1" title="Yarış Kazan cevap butonu" style="width:100%;max-width:480px;height:640px;border:0;border-radius:16px" allow="clipboard-write"></iframe>`;

const LiveControlPage = () => {
  const contests = useLoad(async () => unwrap(await supabase.from('contests').select('*').order('contest_date', { ascending: false })) as Contest[]);
  const [contestId, setContestId] = useState<string>('');
  const [creating, setCreating] = useState<ContestDraft | null>(null);
  const webUrl = useLoad(async () => (unwrap(await supabase.from('settings').select('public_web_url').eq('id', 1).single()) as { public_web_url: string | null }).public_web_url);
  const [error, setError] = useState<string | null>(null);

  // İlk açılışta en güncel yarışmayı seç
  useEffect(() => {
    if (!contestId && contests.data?.length) setContestId(contests.data[0].id);
  }, [contests.data, contestId]);

  const contest = contests.data?.find(c => c.id === contestId);

  const createContest = async () => {
    if (!creating?.title.trim()) return;
    const url = creating.answer_url?.trim();
    if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
      setError('Cevap linki https:// ile (uygulama bağlantısıysa şema:// ile) başlamalı.');
      return;
    }
    try {
      const row = (
        creating.id
          ? unwrap(await supabase.from('contests').update(cleanDraft(creating)).eq('id', creating.id).select().single())
          : unwrap(await supabase.from('contests').insert(cleanDraft(creating)).select().single())
      ) as Contest;
      setCreating(null);
      await contests.reload();
      setContestId(row.id);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Canlı Yarışma"
        subtitle="Yayını başlatın, soruları sırayla yayınlayın, finalistleri ve kazananı belirleyin."
        actions={<Button icon="add" onClick={() => setCreating(blankContest())}>Yeni Yarışma</Button>}
      />
      <ErrorBanner error={error || contests.error} />
      {contests.data && contests.data.length === 0 && (
        <Card><EmptyState icon="live_tv" text="Henüz yarışma yok. “Yeni Yarışma” ile bugünün yarışmasını oluşturun." /></Card>
      )}
      {contests.data && contests.data.length > 0 && (
        <div className="mb-6 max-w-md">
          <Select value={contestId} onChange={e => setContestId(e.target.value)}>
            {contests.data.map(c => (
              <option key={c.id} value={c.id}>{c.title} · {CONTEST_STATUS[c.status].label}</option>
            ))}
          </Select>
        </div>
      )}
      {contest && (
        <ContestConsole
          key={contest.id}
          contest={contest}
          webUrl={webUrl.data ?? null}
          onEdit={() => setCreating({ ...contest })}
          onChanged={contests.reload}
          onError={setError}
        />
      )}

      {creating && (
        <Modal
          title={creating.id ? 'Yarışmayı Düzenle' : 'Yeni Yarışma'}
          error={error}
          onClose={() => setCreating(null)}
          footer={<><Button variant="secondary" onClick={() => setCreating(null)}>Vazgeç</Button><Button icon="save" onClick={createContest}>{creating.id ? 'Kaydet' : 'Oluştur'}</Button></>}
        >
          <Field label="Başlık"><Input value={creating.title} onChange={e => setCreating({ ...creating, title: e.target.value })} /></Field>
          <Field label="Yarışma günü" hint="Bu güne atanmış sosyal görevi onaylananlar ödüle hak kazanır.">
            <Input type="date" value={creating.contest_date} onChange={e => setCreating({ ...creating, contest_date: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Ödül (görünen metin)" hint="Örn. 1.000.000 TL veya Sıfır Otomobil. Boşsa Ayarlar’daki günlük ödül.">
              <Input value={creating.prize_label ?? ''} onChange={e => setCreating({ ...creating, prize_label: e.target.value })} placeholder="1.000.000 TL" />
            </Field>
            <Field label="Nakit tutar (TL)" hint="Ürün ödülse boş bırakın; kazanandan IBAN istenmez.">
              <Input type="number" min={0} value={creating.prize_amount ?? ''} onChange={e => setCreating({ ...creating, prize_amount: e.target.value === '' ? null : Number(e.target.value) })} />
            </Field>
            <Field label="Cevap platformu (sponsor)" hint="Örn. Acil Destek, X Firma Instagram">
              <Input value={creating.sponsor_name ?? ''} onChange={e => setCreating({ ...creating, sponsor_name: e.target.value })} placeholder="Acil Destek" />
            </Field>
            <Field label="Cevap linki" hint="“Yarışmaya Katıl” bu linke yönlendirir. Boşsa cevaplar uygulama içinde verilir.">
              <Input value={creating.answer_url ?? ''} onChange={e => setCreating({ ...creating, answer_url: e.target.value })} placeholder="https://..." />
            </Field>
          </div>
        </Modal>
      )}
    </>
  );
};

const ContestConsole = ({
  contest,
  webUrl,
  onEdit,
  onChanged,
  onError,
}: {
  contest: Contest;
  webUrl: string | null;
  onEdit: () => void;
  onChanged: () => void;
  onError: (e: string | null) => void;
}) => {
  const [eligible, setEligible] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [stats, setStats] = useState<ContestStats | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [distribution, setDistribution] = useState<number[]>([0, 0, 0, 0]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const liveQuestion = questions.find(q => q.status === 'live');
  const nextDraft = questions.find(q => q.status === 'draft');
  const active = contest.status === 'live' || contest.status === 'final';

  const refresh = useCallback(async () => {
    try {
      const qs = unwrap(
        await supabase.from('questions').select('*, question_keys(correct_answer)').eq('contest_id', contest.id).order('sort_order').order('created_at')
      ) as Question[];
      setQuestions(qs);
      const st = unwrap(await supabase.rpc('contest_stats', { p_contest: contest.id })) as ContestStats[];
      setStats(st[0] ?? null);
      if (contest.status === 'final' || contest.status === 'finished') {
        const ps = unwrap(
          await supabase.from('participants').select('*, profiles(name, city, phone)').eq('contest_id', contest.id).in('status', ['finalist', 'winner'])
        ) as Participant[];
        setParticipants(ps);
        // Ödül hakkı: yarışma gününün tüm görevleri onaylanmış olmalı (görev yoksa herkes hak sahibi)
        const tasks = unwrap(await supabase.from('tasks').select('id').eq('task_date', contest.contest_date).eq('is_published', true)) as { id: string }[];
        const approved =
          tasks.length && ps.length
            ? (unwrap(
                await supabase
                  .from('task_submissions')
                  .select('task_id, user_id')
                  .eq('status', 'approved')
                  .in('task_id', tasks.map(t => t.id))
                  .in('user_id', ps.map(p => p.user_id))
              ) as { task_id: string; user_id: string }[])
            : [];
        setEligible(Object.fromEntries(ps.map(p => [p.user_id, tasks.every(t => approved.some(a => a.task_id === t.id && a.user_id === p.user_id))])));
      }
      const live = qs.find(q => q.status === 'live');
      if (live) {
        const counts = await Promise.all(
          [0, 1, 2, 3].map(async i => {
            const { count, error } = await supabase.from('answers').select('*', { count: 'exact', head: true }).eq('question_id', live.id).eq('answer', i);
            if (error) throw new Error(error.message);
            return count ?? 0;
          })
        );
        setDistribution(counts);
      }
    } catch (e) {
      onError(errorMessage(e));
    }
  }, [contest.id, contest.status, onError]);

  useEffect(() => {
    refresh();
    if (!active) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh, active]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      onError(null);
      await refresh();
      onChanged();
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const setLive = async (isLive: boolean) =>
    unwrap(await supabase.from('settings').update({ is_live: isLive, updated_at: new Date().toISOString() }).eq('id', 1).select());

  const startContest = () =>
    run(async () => {
      unwrap(await supabase.from('contests').update({ status: 'live', started_at: new Date().toISOString() }).eq('id', contest.id).select());
      await setLive(true);
    });

  const publish = (q: Question) =>
    run(async () => {
      if (!q.question_keys) throw new Error('Bu sorunun doğru cevabı tanımlı değil; önce Soru Havuzu’ndan düzenleyin.');
      // Aynı anda tek soru yayında olabilir
      unwrap(await supabase.from('questions').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('contest_id', contest.id).eq('status', 'live').select());
      unwrap(await supabase.from('questions').update({ status: 'live', published_at: new Date().toISOString() }).eq('id', q.id).select());
      setDistribution([0, 0, 0, 0]);
    });

  const closeQuestion = useCallback(
    (q: Question) => run(async () => unwrap(await supabase.from('questions').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('id', q.id).eq('status', 'live').select())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contest.id]
  );

  const remaining = liveQuestion?.published_at
    ? Math.max(0, Math.ceil(liveQuestion.time_limit - (now - new Date(liveQuestion.published_at).getTime()) / 1000))
    : 0;

  // Süre dolunca soruyu otomatik kapat
  useEffect(() => {
    if (liveQuestion && remaining === 0 && !busy) closeQuestion(liveQuestion);
  }, [liveQuestion, remaining, busy, closeQuestion]);

  const selectFinalists = () => {
    if (!confirm('Kapanan tüm soruları doğru cevaplayanlar finalist, diğerleri elenmiş olarak işaretlenecek. Devam edilsin mi?')) return;
    run(async () => {
      const n = unwrap(await supabase.rpc('select_finalists', { p_contest: contest.id })) as number;
      alert(`${n} finalist belirlendi.`);
    });
  };

  const eliminate = (p: Participant) =>
    run(async () => unwrap(await supabase.from('participants').update({ status: 'eliminated' }).eq('contest_id', contest.id).eq('user_id', p.user_id).select()));

  const declareWinner = (p: Participant) => {
    const name = p.profiles?.name ?? 'Bu yarışmacı';
    const note =
      eligible[p.user_id] === false
        ? ' DİKKAT: Günün sosyal görevini tamamlamadığı için ödül alamaz; ödeme kaydı açılmayacak.'
        : ' Yarışma bitirilir ve ödeme kaydı açılır.';
    if (!confirm(`${name} kazanan olarak ilan edilsin mi?${note}`)) return;
    run(async () => {
      const payoutId = unwrap(await supabase.rpc('declare_winner', { p_contest: contest.id, p_user: p.user_id }));
      if (!payoutId) alert(`${name} yarışmayı kazandı ancak görevi tamamlamadığı için ödeme kaydı açılmadı.`);
    });
  };

  const copySnippet = async () => {
    if (!webUrl) return;
    try {
      await navigator.clipboard.writeText(embedSnippet(webUrl));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Kodu kopyalayın:', embedSnippet(webUrl));
    }
  };

  const totalAnswers = distribution.reduce((a, b) => a + b, 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 flex flex-col gap-6">
        {/* Durum ve ana aksiyon */}
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-headline-md font-headline-md">{contest.title}</h2>
              <Badge tone={CONTEST_STATUS[contest.status].tone}>{CONTEST_STATUS[contest.status].label}</Badge>
            </div>
            <p className="text-body-sm text-on-surface-variant">
              {formatDate(contest.contest_date)} · Ödül: {contest.prize_label || 'Ayarlar’daki günlük ödül'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {contest.status !== 'finished' && <Button variant="secondary" icon="edit" onClick={onEdit} disabled={busy}>Düzenle</Button>}
            {contest.status === 'scheduled' && <Button icon="play_arrow" onClick={startContest} disabled={busy}>Yayını Başlat</Button>}
            {contest.status === 'live' && <Button variant="secondary" icon="how_to_reg" onClick={selectFinalists} disabled={busy || !!liveQuestion}>Finalistleri Belirle</Button>}
            {active && <Button variant="danger" icon="stop" onClick={() => run(() => setLive(false))} disabled={busy}>Yayın Kapat</Button>}
          </div>
        </Card>

        {/* Yayındaki soru */}
        {liveQuestion && (
          <Card className="ring-2 ring-primary-container">
            <div className="flex items-center justify-between mb-3">
              <Badge tone="orange"><Icon name="sensors" className="text-[14px]" /> Yayında</Badge>
              <span className="text-label-timer font-label-timer text-primary">{remaining} sn</span>
            </div>
            <p className="text-headline-sm font-headline-sm mb-4">{liveQuestion.text}</p>
            <div className="flex flex-col gap-2">
              {liveQuestion.options.map((o, i) => {
                const pct = totalAnswers ? Math.round((distribution[i] / totalAnswers) * 100) : 0;
                const correct = liveQuestion.question_keys?.correct_answer === i;
                return (
                  <div key={i} className="relative overflow-hidden rounded-lg bg-surface-container-high px-3 py-2">
                    <div className={`absolute inset-y-0 left-0 ${correct ? 'bg-tertiary-container/30' : 'bg-primary-container/20'}`} style={{ width: `${pct}%` }} />
                    <div className="relative flex items-center justify-between">
                      <span><strong className="font-label-currency">{LETTERS[i]}</strong> {o} {correct && <Icon name="check" className="text-tertiary text-[16px] align-middle" />}</span>
                      <span className="font-label-currency">{distribution[i]} · %{pct}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between items-center mt-4">
              <span className="text-body-sm text-on-surface-variant">{totalAnswers} cevap · doğru şık yalnızca burada görünür</span>
              <Button variant="secondary" icon="lock" onClick={() => closeQuestion(liveQuestion)} disabled={busy}>Soruyu Kapat</Button>
            </div>
          </Card>
        )}

        {/* Soru akışı */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-headline-sm font-headline-sm">Soru Akışı</h3>
            {active && !liveQuestion && nextDraft && <Button icon="send" onClick={() => publish(nextDraft)} disabled={busy}>Sıradaki Soruyu Yayınla</Button>}
          </div>
          {questions.length === 0 ? (
            <EmptyState icon="quiz" text="Bu yarışmaya soru atanmadı. Soru Havuzu’ndan soru ekleyip bu yarışmayı seçin." />
          ) : (
            <div className="flex flex-col divide-y divide-surface-container-highest">
              {questions.map((q, i) => (
                <div key={q.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate"><span className="text-on-surface-variant mr-2">{i + 1}.</span>{q.text}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={QUESTION_STATUS[q.status].tone}>{QUESTION_STATUS[q.status].label}</Badge>
                    {active && q.status === 'draft' && !liveQuestion && <Button variant="ghost" icon="send" onClick={() => publish(q)} disabled={busy}>Yayınla</Button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Sağ sütun: cevap platformu, istatistikler ve finalistler */}
      <div className="flex flex-col gap-6">
        <Card>
          <h3 className="text-headline-sm font-headline-sm mb-2">Cevap Platformu</h3>
          {contest.answer_url ? (
            <p className="text-body-sm text-on-surface-variant break-all">
              “Yarışmaya Katıl” → <strong className="text-on-surface">{contest.sponsor_name || 'Sponsor'}</strong>
              <br />
              <a href={contest.answer_url} target="_blank" rel="noopener noreferrer" className="text-primary underline">{contest.answer_url}</a>
            </p>
          ) : (
            <p className="text-body-sm text-on-surface-variant">Cevap linki yok: yarışmacılar uygulama içinden cevap verir. Sponsor linki için “Düzenle”.</p>
          )}
          <div className="mt-4 pt-4 border-t border-surface-container-highest">
            <p className="text-body-sm font-semibold mb-1">Sponsor sayfası için cevap butonu</p>
            {webUrl ? (
              <>
                <p className="text-body-sm text-on-surface-variant mb-2">Bu kodu sponsorun web sayfasına ekleyin; yarışmacılar orada giriş yapıp cevap verir.</p>
                <pre className="text-[11px] bg-surface-container-lowest rounded-lg p-2 whitespace-pre-wrap break-all mb-2">{embedSnippet(webUrl)}</pre>
                <Button variant="secondary" icon="content_copy" onClick={copySnippet}>{copied ? 'Kopyalandı' : 'Kodu Kopyala'}</Button>
              </>
            ) : (
              <p className="text-body-sm text-on-surface-variant">Önce Ayarlar’dan “Cevap butonunun web adresi”ni girin.</p>
            )}
          </div>
        </Card>

        <Card>
          <h3 className="text-headline-sm font-headline-sm mb-3">Katılım</h3>
          {stats ? (
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Katılımcı', stats.total_players, 'text-on-surface'],
                ['Hepsi doğru', stats.still_perfect, 'text-tertiary'],
                ['Finalist', stats.finalist_count, 'text-secondary'],
                ['Elenen', stats.eliminated_count, 'text-error'],
              ].map(([label, value, tone]) => (
                <div key={label as string} className="rounded-lg bg-surface-container-high p-3">
                  <p className={`text-label-timer font-label-timer text-2xl ${tone}`}>{value}</p>
                  <p className="text-body-sm text-on-surface-variant">{label}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body-sm text-on-surface-variant">Yükleniyor...</p>
          )}
          {contest.status === 'live' && (
            <p className="text-body-sm text-on-surface-variant mt-3">
              “Hepsi doğru” sayısı 10 veya altına inince finalistleri belirleyebilirsiniz. Yarışmacılar bu sayıyı ve doğru/yanlış bilgisini görmez.
            </p>
          )}
        </Card>

        {(contest.status === 'final' || contest.status === 'finished') && (
          <Card>
            <h3 className="text-headline-sm font-headline-sm mb-3">Finalistler</h3>
            {participants.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant">Finalist yok.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {participants.map(p => (
                  <div key={p.user_id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-container-high p-3">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {p.profiles?.name || 'İsimsiz'} {p.status === 'winner' && <Badge tone="gold">Kazanan</Badge>}{' '}
                        {eligible[p.user_id] !== undefined &&
                          (eligible[p.user_id] ? <Badge tone="green">Görev tamam</Badge> : <Badge tone="red">Görev yok · ödül alamaz</Badge>)}
                      </p>
                      <p className="text-body-sm text-on-surface-variant">{[p.profiles?.city, p.profiles?.phone].filter(Boolean).join(' · ')}</p>
                    </div>
                    {contest.status === 'final' && (
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" icon="person_remove" onClick={() => eliminate(p)} disabled={busy} title="Ele" />
                        <Button variant="success" icon="emoji_events" onClick={() => declareWinner(p)} disabled={busy}>Kazanan</Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};

export default LiveControlPage;
