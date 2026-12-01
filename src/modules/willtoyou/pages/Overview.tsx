import React, { useEffect, useState } from 'react';
import { AlertTriangle, Clock, Mail, UserCheck, Users, UserPlus } from 'lucide-react';
import { AdminUserEvent, eventLabel } from './labels';
import { api, fmtDate, Stats } from '../lib/api';
import { Card, ErrorBox, PageTitle, Th, Td } from '../ui';

const planNames: Record<string, string> = { free: 'Ücretsiz', silver: 'Gümüş', gold: 'Altın', platinum: 'Platin' };
const statusNames: Record<string, string> = { pending: 'Bekliyor', sent: 'Gönderildi', failed: 'Başarısız', skipped: 'Atlandı', cancelled: 'İptal' };

function Stat({ icon: Icon, label, value, tone = 'text-brand-600' }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; tone?: string }) {
  return (
    <Card className="p-5 flex items-center gap-4">
      <div className="w-11 h-11 rounded-lg bg-ink-50 flex items-center justify-center">
        <Icon className={`w-5 h-5 ${tone}`} />
      </div>
      <div>
        <p className="text-2xl font-semibold text-ink-800">{value}</p>
        <p className="text-xs text-ink-400">{label}</p>
      </div>
    </Card>
  );
}

function Bars({ data, names }: { data: Record<string, number>; names: Record<string, string> }) {
  const total = Object.values(data).reduce((a, b) => a + b, 0) || 1;
  const keys = Object.keys(data);
  if (!keys.length) return <p className="text-sm text-ink-300">Veri yok.</p>;
  return (
    <div className="space-y-2">
      {keys.map((k) => (
        <div key={k}>
          <div className="flex justify-between text-sm">
            <span className={k === 'failed' ? 'text-red-600' : ''}>{names[k] ?? k}</span>
            <span className="text-ink-400">{data[k]}</span>
          </div>
          <div className="h-1.5 bg-ink-100 rounded-full mt-1">
            <div className={`h-full rounded-full ${k === 'failed' ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${(data[k] / total) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Overview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [events, setEvents] = useState<AdminUserEvent[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.stats(), api.events(8)])
      .then(([s, e]) => {
        setStats(s);
        setEvents(e as AdminUserEvent[]);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!stats) return <p className="text-ink-400">Yükleniyor...</p>;

  const alerts = (stats.by_engine.pending ?? 0) + (stats.by_engine.deceased ?? 0) + (stats.deliveries.failed ?? 0);

  return (
    <div>
      <PageTitle title="Genel bakış" hint="Yalnızca sayılar ve durum görünür; kullanıcı içerikleri yöneticilere açık değildir." />

      {alerts > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex gap-3 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            Dikkat gerektiren durumlar var:
            {(stats.by_engine.pending ?? 0) > 0 && <span className="ml-2">{stats.by_engine.pending} hesap doğrulama bekliyor.</span>}
            {(stats.by_engine.deceased ?? 0) > 0 && <span className="ml-2">{stats.by_engine.deceased} hesapta teslimat başladı.</span>}
            {(stats.deliveries.failed ?? 0) > 0 && <span className="ml-2">{stats.deliveries.failed} teslimat başarısız.</span>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat icon={Users} label="Toplam kullanıcı" value={stats.users_total} />
        <Stat icon={UserPlus} label="Son 7 günde yeni" value={stats.users_new_7d} />
        <Stat icon={UserCheck} label="Son 30 günde aktif" value={stats.users_active_30d} />
        <Stat icon={Clock} label="Uyarı almış (aktif)" value={stats.warned_users} tone="text-amber-600" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <h3 className="font-medium text-ink-800 mb-4">Planlar</h3>
          <Bars data={stats.by_plan} names={planNames} />
        </Card>
        <Card className="p-5">
          <h3 className="font-medium text-ink-800 mb-4">Motor durumu</h3>
          <Bars data={stats.by_engine} names={{ active: 'Aktif', pending: 'Doğrulama bekliyor', deceased: 'Teslimat başladı' }} />
        </Card>
        <Card className="p-5">
          <h3 className="font-medium text-ink-800 mb-4">Teslimatlar</h3>
          <Bars data={stats.deliveries} names={statusNames} />
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h3 className="font-medium text-ink-800 mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4 text-ink-400" /> Toplam içerik (yalnızca sayı)
          </h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Mektup</dt><dd className="font-medium">{stats.content.messages}</dd></div>
            <div className="flex justify-between"><dt>Video</dt><dd className="font-medium">{stats.content.videos}</dd></div>
            <div className="flex justify-between"><dt>Günlük kaydı</dt><dd className="font-medium">{stats.content.diary}</dd></div>
          </dl>
        </Card>
        <Card className="lg:col-span-2 overflow-hidden">
          <h3 className="font-medium text-ink-800 p-5 pb-3">Son motor olayları</h3>
          <table className="w-full">
            <thead><tr><Th>Zaman</Th><Th>Kullanıcı</Th><Th>Olay</Th></tr></thead>
            <tbody>
              {events.length === 0 && <tr><Td className="text-ink-300">Henüz olay yok.</Td></tr>}
              {events.map((e) => (
                <tr key={e.id} className="border-t border-ink-100">
                  <Td className="whitespace-nowrap">{fmtDate(e.created_at, true)}</Td>
                  <Td>{e.email ?? '—'}</Td>
                  <Td>{eventLabel(e)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
