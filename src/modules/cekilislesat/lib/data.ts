// Çekilişle Sat yönetim veri katmanı. Kaynak: Çekilişle Sat/lib/* (listings, draws, settings, slides, fx, currency,
// categories, errors, notifications, draw-schedule, content-images, admin-listings). Sorgular birebir aynıdır;
// yalnızca React Native'e bağlı kısımlar (görsel seçici, AsyncStorage) web karşılıklarıyla değiştirildi.
import { supabase } from './supabase';

// ───────── Hata metni ─────────
interface ErrorLike {
  message?: unknown;
  name?: unknown;
  code?: unknown;
  status?: unknown;
  details?: unknown;
  hint?: unknown;
  error_description?: unknown;
}

export function describeError(e: unknown): string {
  if (e == null) return 'Bilinmeyen hata';
  if (typeof e === 'string') return e;
  if (typeof e !== 'object') return String(e);
  const x = e as ErrorLike;
  const message = typeof x.message === 'string' && x.message ? x.message : typeof x.error_description === 'string' ? x.error_description : '';
  const lines: string[] = [message || (typeof x.name === 'string' ? x.name : 'Bilinmeyen hata')];
  const meta: string[] = [];
  if (message && typeof x.name === 'string' && x.name && x.name !== 'Error') meta.push(x.name);
  if (x.code) meta.push(`kod: ${String(x.code)}`);
  if (x.status !== undefined && x.status !== null && x.status !== '') meta.push(`durum: ${String(x.status)}`);
  if (meta.length > 0) lines.push(`[${meta.join(' · ')}]`);
  if (typeof x.details === 'string' && x.details) lines.push(`Ayrıntı: ${x.details}`);
  if (typeof x.hint === 'string' && x.hint) lines.push(`İpucu: ${x.hint}`);
  return lines.join('\n');
}

export function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'şimdi';
  if (min < 60) return `${min} dk önce`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} saat önce`;
  return `${Math.floor(hr / 24)} gün önce`;
}

// ───────── Kategoriler (004_categories.sql ile aynı anahtarlar) ─────────
export const CATEGORIES = [
  { key: 'telefon', label: 'Telefon' },
  { key: 'otomobil', label: 'Otomobil' },
  { key: 'motosiklet', label: 'Motosiklet' },
  { key: 'konut', label: 'Konut' },
  { key: 'elektronik', label: 'Elektronik' },
  { key: 'ev-yasam', label: 'Ev & Yaşam' },
  { key: 'spor', label: 'Spor & Outdoor' },
  { key: 'moda', label: 'Moda' },
  { key: 'diger', label: 'Diğer Ürünler' }
] as const;

export const categoryLabel = (key: string) => CATEGORIES.find((c) => c.key === key)?.label ?? 'Diğer Ürünler';

// ───────── Para ve kur ─────────
const FX_BASE = 'https://api.frankfurter.dev';
const FX_CACHE_MS = 10 * 60 * 1000;
export interface Rate {
  rate: number;
  date: string;
}
const fxCache = new Map<string, { value: Rate; at: number }>();

export async function fetchUsdRate(currency: string): Promise<Rate> {
  const code = currency.toUpperCase();
  if (code === 'USD') return { rate: 1, date: '' };
  const hit = fxCache.get(code);
  if (hit && Date.now() - hit.at < FX_CACHE_MS) return hit.value;
  const attempts: { url: string; pick: (j: unknown) => { rate?: number; date?: string } }[] = [
    {
      url: `${FX_BASE}/v2/rates?base=USD&quotes=${code}`,
      pick: (j) => ({ rate: (j as { rate?: number }[])[0]?.rate, date: (j as { date?: string }[])[0]?.date })
    },
    {
      url: `${FX_BASE}/v1/latest?base=USD&symbols=${code}`,
      pick: (j) => ({ rate: (j as { rates?: Record<string, number> }).rates?.[code], date: (j as { date?: string }).date })
    }
  ];
  let lastError = 'bilinmeyen hata';
  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url);
      if (!res.ok) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const { rate, date } = attempt.pick(await res.json());
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
        const value = { rate, date: date ?? '' };
        fxCache.set(code, { value, at: Date.now() });
        return value;
      }
      lastError = `geçersiz kur: ${String(rate)}`;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`Döviz kuru alınamadı (${code}): ${lastError}`);
}

export const formatUsd = (amount: number) => `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const formatTry = (amount: number) => `₺${amount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;
  }
}

// ───────── İlanlar ─────────
export type ListingStatus = 'pending' | 'active' | 'rejected' | 'sold_out' | 'drawn' | 'cancelled';

export interface Listing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  category: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  size: string | null;
  km: number | null;
  warranty: boolean;
  target_amount: number;
  ticket_price: number;
  total_tickets: number;
  tickets_sold: number;
  delivery_method: 'cargo' | 'pickup';
  delivery_address: string | null;
  status: ListingStatus;
  rejection_reason: string | null;
  created_at: string;
  draw_date: string | null;
  drawn_at: string | null;
  draw_at?: string | null;
  draw_delay_days?: number | null;
  seed_hash?: string | null;
  images: string[];
  seller_name: string;
  seller_avatar: string | null;
}

interface ListingRow extends Omit<Listing, 'images' | 'seller_name' | 'seller_avatar'> {
  listing_images: { url: string; position: number }[] | null;
}

const LISTING_SELECT = '*, listing_images(url, position)';

async function withSellers(rows: ListingRow[]): Promise<Listing[]> {
  const ids = Array.from(new Set(rows.map((r) => r.seller_id)));
  const sellers = new Map<string, { full_name: string | null; avatar_url: string | null }>();
  if (ids.length > 0) {
    const { data } = await supabase.from('public_profiles').select('id, full_name, avatar_url').in('id', ids);
    (data ?? []).forEach((p) => sellers.set(p.id, p));
  }
  return rows.map(({ listing_images, ...row }) => {
    const seller = sellers.get(row.seller_id);
    return {
      ...row,
      target_amount: Number(row.target_amount),
      ticket_price: Number(row.ticket_price),
      images: (listing_images ?? []).sort((a, b) => a.position - b.position).map((i) => i.url),
      seller_name: seller?.full_name || 'Kullanıcı',
      seller_avatar: seller?.avatar_url ?? null
    };
  });
}

export async function fetchListing(id: string): Promise<Listing | null> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await withSellers([data as ListingRow]))[0];
}

export async function fetchPendingListings(): Promise<Listing[]> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).eq('status', 'pending').order('created_at', { ascending: true });
  if (error) throw error;
  return withSellers((data ?? []) as ListingRow[]);
}

export async function fetchAllListings(): Promise<Listing[]> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return withSellers((data ?? []) as ListingRow[]);
}

// Hiç bilet satılmamış ilan yayından kaldırılır; satılmış biletli ilan iptal edilemez (iade gerekir).
export async function cancelListing(listingId: string) {
  const { data, error } = await supabase.from('listings').update({ status: 'cancelled' }).eq('id', listingId).eq('tickets_sold', 0).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('İlan iptal edilemedi: bilet satılmış olabilir ya da yetkiniz yok');
}

export async function reviewListing(listingId: string, approve: boolean, reason?: string) {
  const { error } = await supabase.rpc('admin_review_listing', { p_listing_id: listingId, p_approve: approve, p_reason: reason ?? null });
  if (error) throw error;
}

export async function fetchPlannedDraws(): Promise<Listing[]> {
  const query = () => supabase.from('listings').select(LISTING_SELECT).in('status', ['active', 'sold_out']).limit(200);
  let { data, error } = await query().order('draw_at', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true });
  if (error && /draw_at/i.test(error.message ?? '')) ({ data, error } = await query().order('created_at', { ascending: true }));
  if (error) throw error;
  return withSellers((data ?? []) as ListingRow[]);
}

export async function fetchCompletedDraws(): Promise<Listing[]> {
  const { data, error } = await supabase.from('listings').select(LISTING_SELECT).eq('status', 'drawn').order('drawn_at', { ascending: false }).limit(200);
  if (error) throw error;
  return withSellers((data ?? []) as ListingRow[]);
}

// ───────── Çekilişler ─────────
export interface Draw {
  listingId: string;
  title: string;
  winnerId: string;
  winnerName: string;
  ticketNumber: number | null;
  drawnAt: string;
}

interface DrawRow {
  listing_id: string;
  winner_id: string;
  drawn_at: string;
  listings: { title: string } | null;
  tickets: { ticket_number: number } | null;
}

export async function fetchRecentDraws(limit = 10): Promise<Draw[]> {
  const { data, error } = await supabase
    .from('draws')
    .select('listing_id, winner_id, drawn_at, listings(title), tickets(ticket_number)')
    .order('drawn_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as unknown as DrawRow[];
  const ids = Array.from(new Set(rows.map((r) => r.winner_id)));
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data: p } = await supabase.from('public_profiles').select('id, full_name').in('id', ids);
    (p ?? []).forEach((x) => names.set(x.id, x.full_name ?? ''));
  }
  return rows.map((r) => ({
    listingId: r.listing_id,
    title: r.listings?.title ?? 'Çekiliş',
    winnerId: r.winner_id,
    winnerName: names.get(r.winner_id) || 'Kullanıcı',
    ticketNumber: r.tickets?.ticket_number ?? null,
    drawnAt: r.drawn_at
  }));
}

// ───────── Uygulama ayarları (app_settings, 006) ─────────
export const SETTING_DEFAULTS = {
  fx_margin_percent: '0',
  max_tickets_per_order: '10000000',
  maintenance_mode: '0',
  maintenance_message: 'Uygulama kısa süreli bakımda. Lütfen daha sonra tekrar deneyin.',
  contact_email: 'info@organizeticaret.com',
  home_banner_visible: '0',
  home_banner_title: 'Hayalindeki ürün sana çok yakın!',
  home_banner_text: 'Bilet al, çekilişe katıl, şansını dene.',
  home_banner_image_url: '',
  home_logo_url: '',
  commission_percent: '15',
  draw_auto: '1',
  draw_delay_hours: '24',
  draw_hour: '14',
  draw_timezone: 'Europe/Istanbul',
  draw_days_min: '5',
  draw_days_max: '30',
  listing_expiry_days: '90',
  winner_title: 'Tebrikler, kazandınız!',
  winner_message:
    '{urun} çekilişini kazandınız, sizi tebrik ediyoruz! Kazanan bilet #{bilet}. Ürününüzü teslim almanızla ilgili sizinle iletişime geçilecektir. Lütfen profil sayfanızdaki iletişim bilgilerinizin güncel olduğundan emin olun.',
  commission_notice:
    'Çekilişi gerçekleştirilen her ürünün bedelinden %{percent} oranında komisyon, Çekilişle Sat Organize Ticaret A.Ş. tarafından kesilir; kalan bedel ürün sahibine (ilan sahibine) teslim edilir.',
  warning_title: 'Önemli Bilgilendirme',
  warning_message:
    'Alacağınız tüm biletler, satacağınız tüm ürünler, Çekilişle Sat uygulaması sahibi, Organize Ticaret AŞ. aracılığı ile her iki tarafın da zarar görmeyeceği şekilde çekilişe çıkmaktadır. Çekilişi yapılmayan ürün için alınan bilet ücretleri eksiksiz iade edilir, Çekilişi yapılan ürünler sağlıklı teslim edildikten 3 gün sonra ürün sahibine ödemesi yapılır. Önemli not: çekilişe konan ürünün ücreti resmi sahibinin ya da noter vekaleti ile vekilin hesabına gönderilir.',
  listing_terms_title: 'Önemli',
  listing_terms_1:
    'İlanınızdaki bilgilerde tutarsızlık ya da yanıltıcı bilgi olması durumunda, satılan biletler içinden masraflar kesilerek size ödeme yapılacağını kabul edersiniz.',
  listing_terms_2:
    "Çekiliş bittiğinde, asgari satış tutarı üzerinden %15 komisyon kesilir; asgari tutarı aşan kısmın %50'si komisyon ve masraf olarak kesilir.",
  listing_terms_accept: 'Yukarıdaki koşulları okudum ve kabul ediyorum.',
  page_privacy: '',
  page_terms: '',
  page_how: '',
  page_about: ''
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

const EMPTY_IS_VALUE = new Set<string>(['commission_notice', 'home_banner_image_url', 'home_logo_url', 'listing_terms_1', 'listing_terms_2']);

export async function fetchSettings(): Promise<Settings> {
  const merged: Settings = { ...SETTING_DEFAULTS };
  const { data, error } = await supabase.from('app_settings').select('key, value');
  if (error) throw error;
  (data ?? []).forEach((row) => {
    const key = row.key as SettingKey;
    if (key in SETTING_DEFAULTS && typeof row.value === 'string' && (row.value.trim() !== '' || EMPTY_IS_VALUE.has(key))) merged[key] = row.value;
  });
  return merged;
}

export async function saveSettings(values: Partial<Record<SettingKey, string>>, userId: string): Promise<void> {
  const rows = Object.entries(values).map(([key, value]) => ({ key, value: value ?? '', updated_by: userId, updated_at: new Date().toISOString() }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('app_settings').upsert(rows, { onConflict: 'key' });
  if (error) throw error;
}

// ───────── Çekiliş zamanı gösterimi ─────────
const TZ_LABEL: Record<string, string> = { 'Europe/Istanbul': 'TSİ' };
export function drawHourLabel(s: Pick<Settings, 'draw_hour' | 'draw_timezone'>): string {
  const h = Math.max(0, Math.min(23, parseInt(s.draw_hour, 10) || 14));
  const tz = s.draw_timezone?.trim() || 'Europe/Istanbul';
  return `${String(h).padStart(2, '0')}:00 (${TZ_LABEL[tz] ?? tz})`;
}
export function drawScheduleText(
  l: { status: string; draw_at?: string | null; draw_delay_days?: number | null },
  s: Pick<Settings, 'draw_hour' | 'draw_timezone' | 'draw_auto'>
): string {
  if (l.draw_at) {
    const d = new Date(l.draw_at);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  if (l.status === 'sold_out') return 'Yakında duyurulacak';
  if (l.draw_delay_days != null && s.draw_auto !== '0') return `Biletler bitince ${l.draw_delay_days}. gün, ${drawHourLabel(s)}`;
  return 'Biletler bitince belirlenir';
}

// ───────── Slider (home_slides, 007) ─────────
export interface Slide {
  id: string;
  title: string;
  body: string;
  image_url: string;
  link_url: string;
  position: number;
  is_active: boolean;
}
export const MAX_SLIDES = 10;

export async function fetchAllSlides(): Promise<Slide[]> {
  const { data, error } = await supabase
    .from('home_slides')
    .select('id, title, body, image_url, link_url, position, is_active')
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Slide[];
}

export type SlideInput = Pick<Slide, 'title' | 'body' | 'image_url' | 'link_url' | 'position' | 'is_active'>;
export async function saveSlide(id: string | null, input: SlideInput): Promise<void> {
  const { error } = id ? await supabase.from('home_slides').update(input).eq('id', id) : await supabase.from('home_slides').insert(input);
  if (error) throw error;
}
export async function deleteSlide(id: string): Promise<void> {
  const { error } = await supabase.from('home_slides').delete().eq('id', id);
  if (error) throw error;
}

// ───────── Görsel yükleme (app-content kovası, 008) ─────────
// Mobil uygulamadaki galeri seçicinin yerine dosya seçici: masaüstünde dosya, telefonda galeri/kamera açılır.
export async function uploadContentImage(folder: 'banner' | 'logo' | 'slides', file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Görsel 5 MB sınırını aşıyor, daha küçük bir görsel seçin');
  const mime = file.type || 'image/jpeg';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const contentType = ext === 'jpg' ? 'image/jpeg' : mime;
  const path = `${folder}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('app-content').upload(path, file, { contentType });
  if (error) throw error;
  return supabase.storage.from('app-content').getPublicUrl(path).data.publicUrl;
}
