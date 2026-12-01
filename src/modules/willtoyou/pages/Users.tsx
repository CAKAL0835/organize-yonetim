import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AdminUser, api, fmtDate } from '../lib/api';
import { engineNames, planNames } from './labels';
import { Badge, Button, Card, Confirm, ErrorBox, Field, inputCls, PageTitle, Td, Th, useToast } from '../ui';

const engineTone = (s: string) => (s === 'active' ? 'green' : s === 'pending' ? 'amber' : 'red');

export default function UsersPage() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminUser | null>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      setUsers(await api.users(q, 100, 0));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  const refresh = async () => {
    await load(search);
    setSelected(null);
  };

  return (
    <div>
      <PageTitle title="Kullanıcılar" hint="İçerik sayıları gösterilir; mektup, video ve günlük içerikleri yöneticilere kapalıdır." />
      <div className="relative max-w-md mb-4">
        <Search className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="E-posta veya ad ara" className={`${inputCls} pl-9`} />
      </div>
      <ErrorBox message={error} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="border-b border-ink-100">
              <Th>Kullanıcı</Th>
              <Th>Plan</Th>
              <Th>Abonelik sonu</Th>
              <Th>Son görülme</Th>
              <Th>Motor</Th>
              <Th>İçerik (M/V/G)</Th>
              <Th>Güvenilir</Th>
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 && (
              <tr><Td className="text-ink-300">Yükleniyor...</Td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><Td className="text-ink-300">Kullanıcı bulunamadı.</Td></tr>
            )}
            {users.map((u) => (
              <tr key={u.id} onClick={() => setSelected(u)} className="border-t border-ink-100 hover:bg-ink-50 cursor-pointer">
                <Td>
                  <p className="font-medium text-ink-800">{u.full_name || '—'}</p>
                  <p className="text-xs text-ink-400">{u.email}</p>
                </Td>
                <Td>
                  <Badge tone={u.plan === 'free' ? 'gray' : 'blue'}>{planNames[u.plan]}</Badge>
                  {u.role === 'admin' && <Badge tone="amber">yönetici</Badge>}
                </Td>
                <Td>{fmtDate(u.subscription_end)}</Td>
                <Td>{fmtDate(u.last_seen_at)}</Td>
                <Td>
                  <Badge tone={engineTone(u.engine_status)}>{engineNames[u.engine_status]}</Badge>
                  {u.warnings_sent > 0 && u.engine_status === 'active' && <span className="ml-1 text-xs text-amber-600">{u.warnings_sent}/4 uyarı</span>}
                </Td>
                <Td>{u.letters}/{u.videos}/{u.diary}</Td>
                <Td>{u.trusted}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {selected && <Drawer user={selected} onClose={() => setSelected(null)} onChanged={refresh} toast={toast} />}
    </div>
  );
}

function Drawer({ user, onClose, onChanged, toast }: { user: AdminUser; onClose: () => void; onChanged: () => Promise<void>; toast: (m: string, ok?: boolean) => void }) {
  const [plan, setPlan] = useState(user.plan);
  const [end, setEnd] = useState(user.subscription_end ? user.subscription_end.slice(0, 10) : '');
  const [confirm, setConfirm] = useState<null | 'revive' | 'cancel'>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok);
      await onChanged();
    } catch (e) {
      toast((e as Error).message, false);
    } finally {
      setBusy(false);
    }
  };

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex justify-between py-2 border-b border-ink-100 text-sm">
      <dt className="text-ink-400">{k}</dt>
      <dd className="text-ink-800 text-right">{v}</dd>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 bg-black/30 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-md bg-white h-full overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="font-semibold text-ink-800">{user.full_name || user.email}</h2>
            <p className="text-sm text-ink-400">{user.email}</p>
          </div>
          <button onClick={onClose} className="text-ink-300 hover:text-ink-600"><X className="w-5 h-5" /></button>
        </div>

        <dl className="mb-6">
          {row('Kayıt tarihi', fmtDate(user.created_at))}
          {row('Son görülme', fmtDate(user.last_seen_at, true))}
          {row('Dil', user.language)}
          {row('Motor durumu', <Badge tone={engineTone(user.engine_status)}>{engineNames[user.engine_status]}</Badge>)}
          {row('Gönderilen uyarı', `${user.warnings_sent}/4`)}
          {row('Tatil modu', user.paused_until && new Date(user.paused_until) > new Date() ? `${fmtDate(user.paused_until)} tarihine kadar` : 'Kapalı')}
          {row('Mektup / video / günlük', `${user.letters} / ${user.videos} / ${user.diary}`)}
          {row('Güvenilir kişi sayısı', user.trusted)}
        </dl>

        <h3 className="font-medium text-ink-800 mb-3">Abonelik</h3>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <Field label="Plan">
            <select value={plan} onChange={(e) => setPlan(e.target.value as AdminUser['plan'])} className={inputCls}>
              {Object.entries(planNames).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Bitiş tarihi">
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Button disabled={busy} onClick={() => run(() => api.setPlan(user.id, plan, end ? new Date(`${end}T23:59:59`).toISOString() : null), 'Plan güncellendi.')}>
          Planı kaydet
        </Button>

        <h3 className="font-medium text-ink-800 mt-8 mb-3">Teslimat motoru</h3>
        <div className="space-y-2">
          <Button variant="ghost" className="w-full" disabled={busy || user.engine_status === 'active'} onClick={() => setConfirm('revive')}>
            Hesabı sıfırla (geri getir)
          </Button>
          <Button variant="ghost" className="w-full" disabled={busy} onClick={() => setConfirm('cancel')}>
            Bekleyen teslimatları iptal et
          </Button>
        </div>
        <p className="text-xs text-ink-400 mt-3">Bu işlemler denetim kaydına yazılır. Gönderilmiş e-postalar geri alınamaz.</p>
      </div>

      {confirm === 'revive' && (
        <Confirm
          title="Hesap sıfırlansın mı?"
          body="Motor durumu 'aktif' olur, uyarı sayacı sıfırlanır ve bekleyen teslimatlar iptal edilir."
          confirmLabel="Sıfırla"
          onConfirm={() => run(() => api.revive(user.id), 'Hesap sıfırlandı.')}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'cancel' && (
        <Confirm
          title="Bekleyen teslimatlar iptal edilsin mi?"
          body="Henüz gönderilmemiş tüm teslimatlar iptal edilir."
          danger
          confirmLabel="İptal et"
          onConfirm={() => run(() => api.cancelDeliveries(user.id), 'Bekleyen teslimatlar iptal edildi.')}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
