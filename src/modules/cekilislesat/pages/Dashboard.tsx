import { useEffect, useState } from 'react';
import { ChevronRight, FileText, Ticket, Users, Wallet } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { describeError, formatUsd, timeAgo } from '../lib/data';
import { Card, EmptyState, PageTitle, useDialog } from '../ui';
import { useCs } from '../App';

const ACTION_LABELS: Record<string, string> = {
  listing_approved: 'İlan onaylandı',
  listing_rejected: 'İlan reddedildi',
  draw_run: 'Çekiliş yapıldı'
};

// Yönetim paneli: gerçek sayılar, bekleyen işler ve son işlem kayıtları.
export default function Dashboard() {
  const { go } = useCs();
  const dialog = useDialog();
  const [counts, setCounts] = useState({ users: 0, pending: 0, ready: 0, tickets: 0, revenue: 0 });
  const [activities, setActivities] = useState<{ id: string; action: string; entity: string; time: string }[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [users, pending, ready, tickets, paid, audit] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'sold_out'),
        supabase.from('tickets').select('id', { count: 'exact', head: true }),
        supabase.from('orders').select('amount').eq('status', 'paid'),
        supabase.from('audit_log').select('id, action, entity, created_at').order('created_at', { ascending: false }).limit(6)
      ]);
      if (!active) return;
      const failed = [users, pending, ready, tickets, paid, audit].find((r) => r.error);
      if (failed?.error) dialog.alert('Veriler yüklenemedi', describeError(failed.error));
      setCounts({
        users: users.count ?? 0,
        pending: pending.count ?? 0,
        ready: ready.count ?? 0,
        tickets: tickets.count ?? 0,
        revenue: (paid.data ?? []).reduce((sum, o) => sum + Number(o.amount), 0)
      });
      setActivities(
        (audit.data ?? []).map((a) => ({ id: String(a.id), action: ACTION_LABELS[a.action] ?? a.action, entity: a.entity ?? '', time: timeAgo(a.created_at) }))
      );
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = [
    { label: 'Kullanıcı', value: counts.users.toLocaleString('tr-TR'), Icon: Users },
    { label: 'Onay Bekleyen İlan', value: counts.pending.toLocaleString('tr-TR'), Icon: FileText },
    { label: 'Satılan Bilet', value: counts.tickets.toLocaleString('tr-TR'), Icon: Ticket },
    { label: 'Ödenen Tutar ($ karşılığı)', value: formatUsd(counts.revenue), Icon: Wallet }
  ];

  return (
    <>
      <PageTitle title="Yönetim Paneli" hint="Çekilişle Sat'ın anlık durumu" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {stats.map(({ label, value, Icon }) => (
          <Card key={label} className="space-y-1">
            <div className="w-9 h-9 rounded-full bg-cs-navy flex items-center justify-center">
              <Icon className="w-5 h-5 text-white" />
            </div>
            <p className="text-2xl font-bold text-cs-navy pt-1">{value}</p>
            <p className="text-xs text-cs-muted">{label}</p>
          </Card>
        ))}
      </div>

      {(counts.pending > 0 || counts.ready > 0) && (
        <Card className="mb-5 space-y-2">
          <h2 className="text-lg font-bold text-cs-navy">Bekleyen İşler</h2>
          {counts.pending > 0 && (
            <button onClick={() => go('listings')} className="w-full flex justify-between items-center py-1 text-cs-orange font-semibold text-sm">
              {counts.pending} ilan onay bekliyor <ChevronRight className="w-4 h-4 text-cs-blue" />
            </button>
          )}
          {counts.ready > 0 && (
            <button onClick={() => go('results')} className="w-full flex justify-between items-center py-1 text-cs-orange font-semibold text-sm">
              {counts.ready} çekiliş yapılmaya hazır <ChevronRight className="w-4 h-4 text-cs-blue" />
            </button>
          )}
        </Card>
      )}

      <h2 className="text-lg font-bold text-cs-navy mb-2">Son İşlemler</h2>
      {activities.length === 0 ? (
        <EmptyState text="Henüz işlem kaydı yok" />
      ) : (
        <Card className="p-0 divide-y divide-cs-border">
          {activities.map((a) => (
            <div key={a.id} className="flex items-center gap-4 px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-cs-navy">{a.action}</p>
                {a.entity && <p className="text-xs text-cs-muted">{a.entity}</p>}
              </div>
              <span className="text-xs text-cs-muted">{a.time}</span>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
