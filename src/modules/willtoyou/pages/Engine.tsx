import React, { useCallback, useEffect, useState } from 'react';
import { api, DeliveryRow, EngineEvent, fmtDate } from '../lib/api';
import { eventLabel, statusNames } from './labels';
import { Badge, Button, Card, ErrorBox, Field, inputCls, PageTitle, Td, Th, useToast } from '../ui';

type Tab = 'events' | 'deliveries' | 'settings';
const tone = (s: string) => (s === 'sent' ? 'green' : s === 'failed' ? 'red' : s === 'pending' ? 'amber' : 'gray');

export default function EnginePage() {
  const [tab, setTab] = useState<Tab>('events');
  const tabs: [Tab, string][] = [['events', 'Olaylar'], ['deliveries', 'Teslimatlar'], ['settings', 'Ayarlar']];
  return (
    <div>
      <PageTitle title="Teslimat motoru" hint="Uyarılar, doğrulamalar ve gönderimler. Adresler maskelenmiştir." />
      <div className="flex gap-1 mb-4 border-b border-ink-200">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 ${tab === id ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-400 hover:text-ink-700'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'events' && <Events />}
      {tab === 'deliveries' && <Deliveries />}
      {tab === 'settings' && <Settings />}
    </div>
  );
}

function Events() {
  const [rows, setRows] = useState<EngineEvent[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.events(200).then(setRows).catch((e: Error) => setError(e.message));
  }, []);
  return (
    <>
      <ErrorBox message={error} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead><tr className="border-b border-ink-100"><Th>Zaman</Th><Th>Kullanıcı</Th><Th>Olay</Th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><Td className="text-ink-300">Henüz olay yok.</Td></tr>}
            {rows.map((e) => (
              <tr key={e.id} className="border-t border-ink-100">
                <Td className="whitespace-nowrap">{fmtDate(e.created_at, true)}</Td>
                <Td>{e.email ?? '—'}</Td>
                <Td>{eventLabel(e)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Deliveries() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api.deliveries(status || null, 200).then(setRows).catch((e: Error) => setError(e.message));
  }, [status]);
  useEffect(load, [load]);

  const retry = async (id: string) => {
    try {
      await api.retryDelivery(id);
      toast('Teslimat yeniden denenecek (sonraki saat başı).');
      load();
    } catch (e) {
      toast((e as Error).message, false);
    }
  };

  return (
    <>
      <div className="mb-4 max-w-xs">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
          <option value="">Tüm durumlar</option>
          {Object.entries(statusNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <ErrorBox message={error} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="border-b border-ink-100">
              <Th>Zamanlanan</Th><Th>Gönderen hesap</Th><Th>Tür</Th><Th>Alıcı</Th><Th>Durum</Th><Th>Deneme</Th><Th>Hata</Th><Th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><Td className="text-ink-300">Teslimat yok.</Td></tr>}
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-ink-100">
                <Td className="whitespace-nowrap">{fmtDate(d.scheduled_for, true)}</Td>
                <Td>{d.owner_email ?? '—'}</Td>
                <Td>{d.kind === 'message' ? 'Mektup' : d.kind === 'video' ? 'Video' : 'Günlük'} · {d.channel}</Td>
                <Td>{d.to_masked || '—'}</Td>
                <Td>
                  <Badge tone={tone(d.status)}>{statusNames[d.status]}</Badge>
                  {d.opened_at && <span className="ml-1 text-xs text-emerald-600">açıldı</span>}
                </Td>
                <Td>{d.attempts}</Td>
                <Td className="max-w-[260px] truncate" ><span title={d.last_error ?? ''}>{d.last_error ?? ''}</span></Td>
                <Td>{d.status === 'failed' && <Button variant="ghost" onClick={() => retry(d.id)}>Tekrar dene</Button>}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Settings() {
  const toast = useToast();
  const [warning, setWarning] = useState('');
  const [decision, setDecision] = useState('30');
  const [hours, setHours] = useState('48');
  const [wait, setWait] = useState('7');
  const [appUrl, setAppUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getSettings().then((s) => {
      if (!s) return;
      setWarning(s.warning_days.join(', '));
      setDecision(String(s.decision_days));
      setHours(String(s.min_hours_after_last_warning));
      setWait(String(s.trusted_wait_days));
      setAppUrl(s.app_url);
    }).catch((e: Error) => setError(e.message));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const days = warning.split(',').map((x) => parseInt(x.trim(), 10)).filter((n) => !Number.isNaN(n));
      await api.updateSettings({ warningDays: days, decisionDays: parseInt(decision, 10), minHours: parseInt(hours, 10), trustedWait: parseInt(wait, 10), appUrl: appUrl.trim() });
      toast('Motor ayarları kaydedildi.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6 max-w-xl">
      <form onSubmit={save} className="space-y-4">
        <ErrorBox message={error} />
        <Field label="Uyarı günleri" hint="Son girişten kaç gün sonra hangi uyarı gider. Virgülle ayırın, artan olmalı. Örn: 7, 14, 21, 28">
          <input value={warning} onChange={(e) => setWarning(e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Karar günü"><input value={decision} onChange={(e) => setDecision(e.target.value)} className={inputCls} /></Field>
          <Field label="Son uyarıdan sonra (saat)"><input value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls} /></Field>
          <Field label="Güvenilir kişi bekleme (gün)"><input value={wait} onChange={(e) => setWait(e.target.value)} className={inputCls} /></Field>
        </div>
        <Field label="Uygulama adresi" hint="E-postalardaki bağlantılar bu adrese gider.">
          <input value={appUrl} onChange={(e) => setAppUrl(e.target.value)} className={inputCls} />
        </Field>
        <Button type="submit" disabled={busy}>Kaydet</Button>
        <p className="text-xs text-ink-400">Değişiklikler bir sonraki motor çalışmasında geçerli olur ve denetim kaydına yazılır.</p>
      </form>
    </Card>
  );
}
