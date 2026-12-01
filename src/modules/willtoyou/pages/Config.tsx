import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Button, Card, ErrorBox, Field, inputCls, PageTitle, useToast } from '../ui';

type Cfg = Record<string, any>;
const plans: [string, string][] = [['silver', 'Gümüş'], ['platinum', 'Platin'], ['gold', 'Altın']];

export default function ConfigPage() {
  const toast = useToast();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getConfig().then(setCfg).catch((e: Error) => setError(e.message));
  }, []);

  if (error && !cfg) return <ErrorBox message={error} />;
  if (!cfg) return <p className="text-ink-400">Yükleniyor...</p>;

  const set = (key: string, path: (string | number)[], value: unknown) => {
    const next = structuredClone(cfg) as Cfg;
    let o = next[key];
    for (const p of path.slice(0, -1)) o = o[p];
    o[path[path.length - 1]] = value;
    setCfg(next);
  };
  const num = (v: string) => (v === '' ? 0 : Number(v));

  const save = async (key: 'pricing' | 'limits' | 'features') => {
    setBusy(true);
    setError('');
    try {
      await api.setConfig(key, cfg[key]);
      toast('Ayar kaydedildi.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pr = cfg.pricing;
  const lim = cfg.limits;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageTitle title="Fiyat ve limitler" hint="Burada yaptığınız değişiklikler kullanıcı uygulamasındaki abonelik sayfasında görünür." />
      <ErrorBox message={error} />

      <Card className="p-6">
        <h3 className="font-medium text-ink-800 mb-4">Aylık fiyatlar (USD)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {plans.map(([id, name]) => (
            <div key={id} className="space-y-2">
              <p className="text-sm font-medium text-ink-600">{name}</p>
              <Field label="Güncel"><input type="number" min={0} value={pr[id].current} onChange={(e) => set('pricing', [id, 'current'], num(e.target.value))} className={inputCls} /></Field>
              <Field label="Eski (üstü çizili)"><input type="number" min={0} value={pr[id].original} onChange={(e) => set('pricing', [id, 'original'], num(e.target.value))} className={inputCls} /></Field>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <Field label="Kampanya indirimi (%)"><input type="number" min={0} max={100} value={pr.discountPercentage} onChange={(e) => set('pricing', ['discountPercentage'], num(e.target.value))} className={inputCls} /></Field>
          <Field label="Kampanya bitiş tarihi" hint="Boş bırakırsanız kampanya afişi görünmez."><input type="date" value={pr.campaignEndDate} onChange={(e) => set('pricing', ['campaignEndDate'], e.target.value)} className={inputCls} /></Field>
        </div>
        <Button className="mt-5" disabled={busy} onClick={() => save('pricing')}>Fiyatları kaydet</Button>
      </Card>

      <Card className="p-6">
        <h3 className="font-medium text-ink-800 mb-4">Plan limitleri</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {plans.map(([id, name]) => (
            <div key={id} className="space-y-2">
              <p className="text-sm font-medium text-ink-600">{name}</p>
              {Object.keys(lim[id]).map((k) => (
                <Field key={k} label={limitLabel(k)}>
                  <input type="number" min={0} value={lim[id][k]} onChange={(e) => set('limits', [id, k], num(e.target.value))} className={inputCls} />
                </Field>
              ))}
            </div>
          ))}
        </div>
        <Button className="mt-5" disabled={busy} onClick={() => save('limits')}>Limitleri kaydet</Button>
      </Card>

      <Card className="p-6">
        <h3 className="font-medium text-ink-800 mb-4">Günlük özelliği</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Platin için ek ücret (USD)"><input type="number" min={0} value={cfg.features.diaryFeature.platinumAddonPrice} onChange={(e) => set('features', ['diaryFeature', 'platinumAddonPrice'], num(e.target.value))} className={inputCls} /></Field>
          <Field label="En fazla alıcı"><input type="number" min={1} max={10} value={cfg.features.diaryFeature.maxRecipients} onChange={(e) => set('features', ['diaryFeature', 'maxRecipients'], num(e.target.value))} className={inputCls} /></Field>
        </div>
        <label className="flex items-center gap-2 mt-4 text-sm">
          <input type="checkbox" checked={cfg.features.diaryFeature.goldIncluded} onChange={(e) => set('features', ['diaryFeature', 'goldIncluded'], e.target.checked)} />
          Altın pakete dahil
        </label>
        <Button className="mt-5" disabled={busy} onClick={() => save('features')}>Kaydet</Button>
      </Card>
    </div>
  );
}

function limitLabel(k: string) {
  const m: Record<string, string> = { people: 'Kişi', messages: 'Mektup', videos: 'Video', scheduledMessages: 'Zamanlanmış mektup', scheduledVideos: 'Zamanlanmış video' };
  return m[k] ?? k;
}
