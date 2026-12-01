import { supabase } from '../lib/supabase';
import type { PageId } from '../App';
import { Contest, Settings } from '../types';
import { Badge, Card, ErrorBanner, Icon, PageHeader, formatDate, todayISO, unwrap, useLoad } from '../ui';

const count = async (table: string, filter?: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
  const q = filter ? filter(base(table)) : base(table);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
};
const base = (table: string) => supabase.from(table).select('*', { count: 'exact', head: true });

export const CONTEST_STATUS: Record<Contest['status'], { label: string; tone: 'neutral' | 'orange' | 'gold' | 'green' }> = {
  scheduled: { label: 'Planlandı', tone: 'neutral' },
  live: { label: 'Canlı', tone: 'orange' },
  final: { label: 'Final', tone: 'gold' },
  finished: { label: 'Bitti', tone: 'green' },
};

const DashboardPage = ({ onNavigate }: { onNavigate: (page: PageId) => void }) => {
  const { data, error } = useLoad(async () => {
    const [users, pendingSubs, draftQuestions, awaitingPayouts, settings, contests, todayTask] = await Promise.all([
      count('profiles'),
      count('task_submissions', q => q.eq('status', 'pending')),
      count('questions', q => q.eq('status', 'draft')),
      count('payouts', q => q.neq('status', 'paid')),
      supabase.from('settings').select('*').eq('id', 1).single().then(unwrap),
      supabase.from('contests').select('*').order('contest_date', { ascending: false }).limit(5).then(unwrap),
      supabase.from('tasks').select('id, title').eq('task_date', todayISO()).limit(1).then(unwrap),
    ]);
    return { users, pendingSubs, draftQuestions, awaitingPayouts, settings: settings as Settings, contests: contests as Contest[], todayTask: (todayTask as { title: string }[])[0] };
  });

  const stat = (icon: string, label: string, value: number | string, page: PageId, tone = 'text-primary') => (
    <button type="button" onClick={() => onNavigate(page)} className="text-left">
      <Card className="hover:bg-surface-container-high transition-colors h-full">
        <Icon name={icon} className={`text-3xl ${tone}`} />
        <p className="text-label-timer font-label-timer mt-2">{value}</p>
        <p className="text-body-md text-on-surface-variant">{label}</p>
      </Card>
    </button>
  );

  return (
    <>
      <PageHeader title="Genel Bakış" subtitle="Uygulamanın anlık durumu" />
      <ErrorBanner error={error} />
      {data && (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${data.settings.is_live ? 'bg-primary-container animate-pulse' : 'bg-surface-container-highest'}`} />
              <div>
                <p className="text-headline-sm font-headline-sm">{data.settings.is_live ? 'Canlı yayın AÇIK' : 'Canlı yayın kapalı'}</p>
                <p className="text-body-sm text-on-surface-variant">
                  Yayın saati {data.settings.live_show_time} · Ödül {data.settings.prize_amount.toLocaleString('tr-TR')} TL
                </p>
              </div>
            </div>
            <div className="text-body-md">
              Bugünün görevi:{' '}
              {data.todayTask ? <strong>{data.todayTask.title}</strong> : <span className="text-error">tanımlanmadı</span>}
            </div>
          </Card>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {stat('group', 'Kayıtlı kullanıcı', data.users, 'users')}
            {stat('pending_actions', 'Onay bekleyen görev', data.pendingSubs, 'tasks', 'text-secondary')}
            {stat('quiz', 'Taslak soru', data.draftQuestions, 'questions', 'text-tertiary')}
            {stat('payments', 'Bekleyen ödül ödemesi', data.awaitingPayouts, 'payouts', 'text-secondary')}
          </div>
          <Card>
            <h2 className="text-headline-sm font-headline-sm mb-3">Son yarışmalar</h2>
            {data.contests.length === 0 ? (
              <p className="text-body-md text-on-surface-variant">Henüz yarışma oluşturulmadı. Canlı Yarışma sayfasından oluşturabilirsiniz.</p>
            ) : (
              <div className="flex flex-col divide-y divide-surface-container-highest">
                {data.contests.map(c => (
                  <div key={c.id} className="flex items-center justify-between py-2">
                    <span>{c.title} <span className="text-on-surface-variant">· {formatDate(c.contest_date)}</span></span>
                    <Badge tone={CONTEST_STATUS[c.status].tone}>{CONTEST_STATUS[c.status].label}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
};

export default DashboardPage;
