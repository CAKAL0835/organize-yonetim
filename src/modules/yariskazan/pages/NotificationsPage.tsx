import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AppNotification, Profile } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Icon, Input, PageHeader, Select, Textarea, errorMessage, formatDate, unwrap, useLoad } from '../ui';

type Mode = 'filter' | 'people';
type Person = Pick<Profile, 'id' | 'name' | 'email' | 'phone' | 'city'>;

interface Filters {
  city: string;
  gender: '' | 'male' | 'female';
  minAge: string;
  maxAge: string;
}

const emptyFilters: Filters = { city: '', gender: '', minAge: '', maxAge: '' };
const GENDER = { male: 'Erkek', female: 'Kadın' } as const;

const toInt = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.floor(Number(v))));

// Filtreye uyan kullanıcı sorgusu (önizleme sayısı için); mobil tarafta aynı filtre RLS ile uygulanır
const filteredProfiles = (f: Filters) => {
  let q = supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_admin', false);
  if (f.city.trim()) q = q.ilike('city', f.city.trim());
  if (f.gender) q = q.eq('gender', f.gender);
  const min = toInt(f.minAge);
  const max = toInt(f.maxAge);
  if (min !== null) q = q.gte('age', min);
  if (max !== null) q = q.lte('age', max);
  return q;
};

// Geçmiş listesinde hedefin kısa özeti
const targetSummary = (n: AppNotification) => {
  if (n.target_user_ids?.length) return [`${n.target_user_ids.length} kişi`];
  const parts: string[] = [];
  if (n.target_city) parts.push(n.target_city);
  if (n.target_gender) parts.push(GENDER[n.target_gender]);
  if (n.target_min_age != null || n.target_max_age != null) parts.push(`${n.target_min_age ?? 0}–${n.target_max_age ?? '∞'} yaş`);
  return parts.length ? parts : ['Herkes'];
};

const NotificationsPage = () => {
  const { data, error, reload, setError } = useLoad(
    async () => unwrap(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100)) as AppNotification[]
  );
  const cities = useLoad(async () => {
    const rows = unwrap(await supabase.from('profiles').select('city').not('city', 'is', null)) as { city: string }[];
    return [...new Set(rows.map(r => r.city.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  });

  const [message, setMessage] = useState({ title: '', message: '' });
  const [mode, setMode] = useState<Mode>('filter');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [selected, setSelected] = useState<Person[]>([]);
  const [sending, setSending] = useState(false);

  // Filtre değiştikçe kaç kişiye gideceğini göster
  useEffect(() => {
    if (mode !== 'filter') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { count, error: e } = await filteredProfiles(filters);
      if (!cancelled) setMatchCount(e ? null : count ?? 0);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filters, mode]);

  // Ad, soyad, e-posta veya telefonla kişi arama
  useEffect(() => {
    const term = search.trim().replace(/[,()%]/g, '');
    if (mode !== 'people' || term.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data: rows } = await supabase
        .from('profiles')
        .select('id, name, email, phone, city')
        .or(`name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`)
        .order('name')
        .limit(20);
      if (!cancelled) setResults((rows as Person[]) ?? []);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, mode]);

  const togglePerson = (p: Person) =>
    setSelected(list => (list.some(x => x.id === p.id) ? list.filter(x => x.id !== p.id) : [...list, p]));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'people' && selected.length === 0) {
      setError('En az bir kişi seçin.');
      return;
    }
    const min = toInt(filters.minAge);
    const max = toInt(filters.maxAge);
    if (mode === 'filter' && min !== null && max !== null && min > max) {
      setError('En küçük yaş, en büyük yaştan büyük olamaz.');
      return;
    }
    const target =
      mode === 'people'
        ? { target_user_ids: selected.map(p => p.id), target_city: null, target_gender: null, target_min_age: null, target_max_age: null }
        : { target_user_ids: null, target_city: filters.city.trim() || null, target_gender: filters.gender || null, target_min_age: min, target_max_age: max };
    const who = mode === 'people' ? `${selected.length} kişiye` : matchCount != null ? `${matchCount} kişiye` : 'filtreye uyan kişilere';
    if (!confirm(`Bu bildirim ${who} gönderilsin mi?`)) return;
    setSending(true);
    try {
      unwrap(await supabase.from('notifications').insert({ title: message.title.trim(), message: message.message.trim(), ...target }).select());
      setMessage({ title: '', message: '' });
      setSelected([]);
      setSearch('');
      setError(null);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const remove = async (n: AppNotification) => {
    if (!confirm('Bu bildirim silinsin mi?')) return;
    try {
      unwrap(await supabase.from('notifications').delete().eq('id', n.id).select());
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const tabClass = (active: boolean) =>
    `flex-1 py-2 rounded-lg text-label-md font-label-md transition-colors ${active ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant hover:text-on-surface'}`;

  return (
    <>
      <PageHeader title="Bildirimler" subtitle="Uygulama içi duyurular. Filtreyle bir gruba ya da seçtiğiniz kişilere gönderin." />
      <ErrorBanner error={error} />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-1">
          <form onSubmit={send} className="flex flex-col gap-4">
            <h2 className="text-headline-sm font-headline-sm">Yeni Duyuru</h2>
            <Field label="Başlık"><Input value={message.title} onChange={e => setMessage({ ...message, title: e.target.value })} required /></Field>
            <Field label="Mesaj"><Textarea value={message.message} onChange={e => setMessage({ ...message, message: e.target.value })} required /></Field>

            <div className="flex gap-1 p-1 rounded-xl bg-surface-container-high">
              <button type="button" className={tabClass(mode === 'filter')} onClick={() => setMode('filter')}>Filtreyle</button>
              <button type="button" className={tabClass(mode === 'people')} onClick={() => setMode('people')}>Kişi seç</button>
            </div>

            {mode === 'filter' ? (
              <>
                <Field label="Şehir (boş: tümü)">
                  <Input list="notification-cities" value={filters.city} onChange={e => setFilters({ ...filters, city: e.target.value })} placeholder="Örn. İstanbul" />
                  <datalist id="notification-cities">
                    {cities.data?.map(c => <option key={c} value={c} />)}
                  </datalist>
                </Field>
                <Field label="Cinsiyet">
                  <Select value={filters.gender} onChange={e => setFilters({ ...filters, gender: e.target.value as Filters['gender'] })}>
                    <option value="">Tümü</option>
                    <option value="female">Kadın</option>
                    <option value="male">Erkek</option>
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="En küçük yaş"><Input type="number" min={0} value={filters.minAge} onChange={e => setFilters({ ...filters, minAge: e.target.value })} /></Field>
                  <Field label="En büyük yaş"><Input type="number" min={0} value={filters.maxAge} onChange={e => setFilters({ ...filters, maxAge: e.target.value })} /></Field>
                </div>
                <p className="text-body-sm text-on-surface-variant flex items-center gap-1.5">
                  <Icon name="group" className="text-[18px]" />
                  {matchCount == null ? 'Hesaplanıyor...' : `${matchCount} kişiye gidecek`}
                </p>
              </>
            ) : (
              <>
                <Field label="Kişi ara" hint="Ad, soyad, e-posta veya telefon (en az 2 harf)">
                  <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Örn. Ayşe, 0532..., ornek@mail.com" />
                </Field>
                {results.length > 0 && (
                  <div className="flex flex-col max-h-60 overflow-y-auto rounded-lg bg-surface-container-high divide-y divide-surface-container-highest">
                    {results.map(p => {
                      const on = selected.some(x => x.id === p.id);
                      return (
                        <button key={p.id} type="button" onClick={() => togglePerson(p)} className="flex items-center gap-3 px-3 py-2 text-left hover:bg-surface-container-highest">
                          <Icon name={on ? 'check_box' : 'check_box_outline_blank'} className={on ? 'text-primary' : 'text-on-surface-variant'} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{p.name || 'İsimsiz'}</span>
                            <span className="block truncate text-body-sm text-on-surface-variant">{[p.email, p.phone, p.city].filter(Boolean).join(' · ')}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div>
                  <p className="text-body-sm text-on-surface-variant mb-2">Seçilenler ({selected.length})</p>
                  {selected.length === 0 ? (
                    <p className="text-body-sm text-on-surface-variant/70">Henüz kimse seçilmedi.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selected.map(p => (
                        <button key={p.id} type="button" onClick={() => togglePerson(p)} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-highest text-body-sm">
                          {p.name || p.email}
                          <Icon name="close" className="text-[16px]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
            <Button type="submit" icon="send" disabled={sending}>Gönder</Button>
          </form>
        </Card>
        <Card className="xl:col-span-2">
          <h2 className="text-headline-sm font-headline-sm mb-3">Geçmiş</h2>
          {!data?.length ? (
            <EmptyState icon="notifications_off" text="Henüz duyuru gönderilmedi." />
          ) : (
            <div className="flex flex-col gap-3">
              {data.map(n => (
                <div key={n.id} className="flex items-start justify-between gap-3 rounded-lg bg-surface-container-high p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{n.title}</p>
                      {targetSummary(n).map(t => <Badge key={t}>{t}</Badge>)}
                    </div>
                    <p className="text-body-md text-on-surface-variant mt-1">{n.message}</p>
                    <p className="text-body-sm text-on-surface-variant/70 mt-1">{formatDate(n.created_at, true)}</p>
                  </div>
                  <Button variant="ghost" icon="delete" onClick={() => remove(n)} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
};

export default NotificationsPage;
