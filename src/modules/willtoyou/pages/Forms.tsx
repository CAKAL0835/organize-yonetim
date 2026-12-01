import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Inbox, Plus, Trash2 } from 'lucide-react';
import { api, AdminForm, FormField, FormFieldType, FormSubmission } from '../lib/api';
import { Badge, Button, Card, Confirm, ErrorBox, Field, inputCls, PageTitle, useToast } from '../ui';

const TYPES: { id: FormFieldType; label: string }[] = [
  { id: 'text', label: 'Kısa yazı' },
  { id: 'textarea', label: 'Uzun yazı' },
  { id: 'email', label: 'E-posta' },
  { id: 'phone', label: 'Telefon' },
  { id: 'select', label: 'Seçenekli liste' },
  { id: 'checkbox', label: 'Onay kutusu' }
];

const BASE_KEY = 'wty-form-base';
const readBase = () => {
  try {
    return localStorage.getItem(BASE_KEY) ?? '';
  } catch {
    return '';
  }
};

const newField = (): FormField => ({ id: crypto.randomUUID().slice(0, 8), label: '', type: 'text', required: false });
const blank = (): Draft => ({
  id: null,
  title: '',
  description: '',
  fields: [{ ...newField(), label: 'Adınız soyadınız', required: true }, { ...newField(), label: 'Telefon', type: 'phone' }],
  submit_label: 'Gönder',
  success_message: 'Teşekkürler, yanıtınız bize ulaştı.',
  notify_email: '',
  is_active: true
});

type Draft = Omit<AdminForm, 'id' | 'slug' | 'created_at' | 'total' | 'unread'> & { id: string | null };

const fmtDate = (iso: string) => new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });

export default function FormsPage() {
  const toast = useToast();
  const [list, setList] = useState<AdminForm[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<AdminForm | null>(null);
  const [base, setBase] = useState(readBase);

  const load = useCallback(() => {
    api
      .forms()
      .then(setList)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const saveBase = (v: string) => {
    setBase(v);
    try {
      localStorage.setItem(BASE_KEY, v.trim());
    } catch {
      /* depolama kapalıysa yalnızca bu oturumda kalır */
    }
  };
  const linkOf = (f: AdminForm) => `${base.trim().replace(/\/+$/, '')}/?f=${f.slug}`;

  if (editing) return <Editor draft={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />;
  if (viewing) return <Responses form={viewing} onBack={() => { setViewing(null); load(); }} />;
  if (error && !list) return <ErrorBox message={error} />;
  if (!list) return <p className="text-ink-400">Yükleniyor...</p>;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Bağlantı kopyalandı');
    } catch {
      toast('Kopyalanamadı, bağlantıyı elle seçin', false);
    }
  };

  return (
    <div>
      <PageTitle title="Formlar" hint="Boş bir form tasarlayın, bağlantısını reklamınıza bağlayın; doldurulan formlar e-postanıza düşer ve burada listelenir." />
      <ErrorBox message={error} />

      <Card className="p-4 mb-4">
        <Field label="Genel site adresi" hint="Formu herkese açan web sitesinin adresi (ör. https://willtoyou.com). Bağlantılar bununla oluşturulur; telefonda bu cihaza kaydedilir.">
          <input className={inputCls} value={base} onChange={(e) => saveBase(e.target.value)} placeholder="https://alanadiniz.com" inputMode="url" />
        </Field>
      </Card>

      <div className="mb-4">
        <Button onClick={() => setEditing(blank())}>
          <Plus className="w-4 h-4 inline -mt-0.5 mr-1" />
          Yeni form
        </Button>
      </div>

      {list.length === 0 && <p className="text-ink-400">Henüz form yok.</p>}
      <div className="space-y-3">
        {list.map((f) => (
          <Card key={f.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h3 className="font-semibold text-ink-800">{f.title}</h3>
              {f.is_active ? <Badge tone="green">Yayında</Badge> : <Badge>Kapalı</Badge>}
              {f.unread > 0 && <Badge tone="amber">{f.unread} yeni</Badge>}
            </div>
            <p className="text-sm text-ink-500 mb-3">
              {f.fields.length} alan · {f.total} yanıt
            </p>
            {base.trim() ? (
              <div className="flex items-center gap-2 mb-3">
                <input readOnly className={`${inputCls} text-xs`} value={linkOf(f)} onFocus={(e) => e.currentTarget.select()} />
                <Button variant="ghost" onClick={() => copy(linkOf(f))} aria-label="Bağlantıyı kopyala">
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <p className="text-xs text-amber-700 mb-3">Bağlantı görmek için yukarıya genel site adresini yazın. Form kodu: {f.slug}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setViewing(f)}>
                <Inbox className="w-4 h-4 inline -mt-0.5 mr-1" />
                Yanıtlar
              </Button>
              <Button variant="ghost" onClick={() => setEditing({ ...f })}>
                Düzenle
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Editor({ draft, onCancel, onSaved }: { draft: Draft; onCancel: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Draft>(draft);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const patch = (p: Partial<Draft>) => setF({ ...f, ...p });
  const setField = (id: string, p: Partial<FormField>) => patch({ fields: f.fields.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= f.fields.length) return;
    const next = [...f.fields];
    [next[i], next[j]] = [next[j], next[i]];
    patch({ fields: next });
  };

  const save = async () => {
    setError('');
    if (!f.title.trim()) return setError('Form başlığı gerekli.');
    if (f.fields.length === 0) return setError('En az bir alan ekleyin.');
    if (f.fields.some((x) => !x.label.trim())) return setError('Her alanın bir adı olmalı.');
    const fields = f.fields.map((x) => {
      if (x.type !== 'select') return { id: x.id, label: x.label.trim(), type: x.type, required: x.required };
      const options = (x.options ?? []).map((o) => o.trim()).filter(Boolean);
      return { id: x.id, label: x.label.trim(), type: x.type, required: x.required, options };
    });
    if (fields.some((x) => x.type === 'select' && (x.options ?? []).length < 2)) return setError('Seçenekli listede en az iki seçenek olmalı (her satıra bir tane).');
    setBusy(true);
    try {
      await api.saveForm({ ...f, fields });
      toast('Form kaydedildi');
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button onClick={onCancel} className="flex items-center gap-1 text-sm text-ink-500 mb-3">
        <ArrowLeft className="w-4 h-4" /> Geri
      </button>
      <PageTitle title={f.id ? 'Formu düzenle' : 'Yeni form'} />
      <ErrorBox message={error} />

      <Card className="p-4 space-y-4 mb-4">
        <Field label="Başlık">
          <input className={inputCls} value={f.title} maxLength={120} onChange={(e) => patch({ title: e.target.value })} />
        </Field>
        <Field label="Açıklama (formun üstünde görünür)">
          <textarea className={inputCls} rows={3} value={f.description} maxLength={2000} onChange={(e) => patch({ description: e.target.value })} />
        </Field>
      </Card>

      <h2 className="font-semibold text-ink-800 mb-2">Alanlar</h2>
      <div className="space-y-3 mb-3">
        {f.fields.map((x, i) => (
          <Card key={x.id} className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Field label="Alan adı">
                  <input className={inputCls} value={x.label} maxLength={80} onChange={(e) => setField(x.id, { label: e.target.value })} />
                </Field>
              </div>
              <div className="sm:w-48">
                <Field label="Tür">
                  <select className={inputCls} value={x.type} onChange={(e) => setField(x.id, { type: e.target.value as FormFieldType })}>
                    {TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            {x.type === 'select' && (
              <Field label="Seçenekler" hint="Her satıra bir seçenek yazın.">
                <textarea
                  className={inputCls}
                  rows={3}
                  value={(x.options ?? []).join('\n')}
                  onChange={(e) => setField(x.id, { options: e.target.value.split('\n') })}
                />
              </Field>
            )}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" checked={x.required} onChange={(e) => setField(x.id, { required: e.target.checked })} />
                Zorunlu
              </label>
              <div className="flex gap-1">
                <Button variant="ghost" onClick={() => move(i, -1)} aria-label="Yukarı"><ArrowUp className="w-4 h-4" /></Button>
                <Button variant="ghost" onClick={() => move(i, 1)} aria-label="Aşağı"><ArrowDown className="w-4 h-4" /></Button>
                <Button variant="ghost" onClick={() => patch({ fields: f.fields.filter((y) => y.id !== x.id) })} aria-label="Alanı sil"><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {f.fields.length < 30 && (
        <Button variant="ghost" className="mb-6" onClick={() => patch({ fields: [...f.fields, newField()] })}>
          <Plus className="w-4 h-4 inline -mt-0.5 mr-1" />
          Alan ekle
        </Button>
      )}

      <Card className="p-4 space-y-4 mb-4">
        <Field label="Gönder düğmesinin yazısı">
          <input className={inputCls} value={f.submit_label} maxLength={40} onChange={(e) => patch({ submit_label: e.target.value })} />
        </Field>
        <Field label="Gönderince gösterilecek mesaj">
          <textarea className={inputCls} rows={2} value={f.success_message} maxLength={400} onChange={(e) => patch({ success_message: e.target.value })} />
        </Field>
        <Field label="Yanıtların gideceği e-posta" hint="Boş bırakırsanız tüm yöneticilerin e-postasına gider. Yanıtlar her durumda burada da saklanır.">
          <input className={inputCls} type="email" inputMode="email" value={f.notify_email} onChange={(e) => patch({ notify_email: e.target.value.trim() })} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={f.is_active} onChange={(e) => patch({ is_active: e.target.checked })} />
          Yayında (kapatırsanız bağlantı çalışmaz)
        </label>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        {f.id && (
          <Button variant="danger" className="ml-auto" onClick={() => setConfirmDelete(true)}>
            Formu sil
          </Button>
        )}
      </div>
      {confirmDelete && f.id && (
        <Confirm
          title="Form silinsin mi?"
          body="Form ve içindeki tüm yanıtlar kalıcı olarak silinir. Bağlantı çalışmaz."
          danger
          confirmLabel="Sil"
          onConfirm={async () => {
            try {
              await api.deleteForm(f.id!);
              toast('Form silindi');
              onSaved();
            } catch (e) {
              setError((e as Error).message);
            }
          }}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}

function Responses({ form, onBack }: { form: AdminForm; onBack: () => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<FormSubmission[] | null>(null);
  const [error, setError] = useState('');
  const [del, setDel] = useState<string | null>(null);

  useEffect(() => {
    api
      .formSubmissions(form.id)
      .then(setRows)
      .catch((e: Error) => setError(e.message));
  }, [form.id]);

  const toggle = async (r: FormSubmission) => {
    try {
      await api.markSubmission(r.id, !r.is_read);
      setRows((rows ?? []).map((x) => (x.id === r.id ? { ...x, is_read: !r.is_read } : x)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-ink-500 mb-3">
        <ArrowLeft className="w-4 h-4" /> Formlar
      </button>
      <PageTitle title={form.title} hint="Gelen yanıtlar, en yeni üstte." />
      <ErrorBox message={error} />
      {!rows && !error && <p className="text-ink-400">Yükleniyor...</p>}
      {rows && rows.length === 0 && <p className="text-ink-400">Henüz yanıt gelmedi.</p>}
      <div className="space-y-3">
        {(rows ?? []).map((r) => (
          <Card key={r.id} className={`p-4 ${r.is_read ? '' : 'border-amber-300'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-ink-400">{fmtDate(r.created_at)}</span>
              {!r.is_read && <Badge tone="amber">Yeni</Badge>}
            </div>
            <dl className="space-y-1.5 mb-3">
              {r.answers.map((a) => (
                <div key={a.id} className="sm:flex sm:gap-3 text-sm">
                  <dt className="text-ink-400 sm:w-40 shrink-0">{a.label}</dt>
                  <dd className="text-ink-800 whitespace-pre-wrap break-words min-w-0">{a.value || '—'}</dd>
                </div>
              ))}
            </dl>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => toggle(r)}>
                <Check className="w-4 h-4 inline -mt-0.5 mr-1" />
                {r.is_read ? 'Yeni say' : 'Okundu'}
              </Button>
              <Button variant="ghost" onClick={() => setDel(r.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {del && (
        <Confirm
          title="Yanıt silinsin mi?"
          body="Bu yanıt kalıcı olarak silinir."
          danger
          confirmLabel="Sil"
          onConfirm={async () => {
            try {
              await api.deleteSubmission(del);
              setRows((rows ?? []).filter((x) => x.id !== del));
              toast('Yanıt silindi');
            } catch (e) {
              setError((e as Error).message);
            }
          }}
          onClose={() => setDel(null)}
        />
      )}
    </div>
  );
}
