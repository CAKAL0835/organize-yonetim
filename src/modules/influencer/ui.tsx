// Influencer Manager yönetim ekranları — ortak parçalar.
// Kaynak: Influencer Manager/admin-panel/src. Organize Yönetim'e scripts/sync-admin.cjs ile kopyalanır.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

export const NAVY = '#0A0F33';
export const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-[15px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-pink-500/50';

export type AdminRole = 'staff' | 'admin';
export const RoleCtx = createContext<AdminRole>('staff');
export const useIsAdmin = () => useContext(RoleCtx) === 'admin';

export const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3 min-w-0 ${className}`}>{children}</div>
);

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block space-y-1">
    <span className="block text-[13px] font-semibold text-slate-700">{label}</span>
    {children}
  </label>
);

export const Btn = ({
  tone = 'primary',
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'navy' | 'plain' | 'danger' }) => {
  const t = {
    primary: 'bg-pink-600 text-white hover:bg-pink-700',
    navy: 'bg-[#0A0F33] text-white hover:bg-[#121948]',
    plain: 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700'
  }[tone];
  return (
    <button
      type="button"
      {...p}
      className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 ${t} ${className}`}
    />
  );
};

export const Badge = ({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'pink' | 'green' | 'amber' | 'red' }) => {
  const c = { slate: 'bg-slate-100 text-slate-600', pink: 'bg-pink-100 text-pink-700', green: 'bg-emerald-100 text-emerald-700', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-700' }[tone];
  return <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${c}`}>{children}</span>;
};

export const when = (v: string | null | undefined) => (v ? new Date(v).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const num = (n: number | null | undefined) => Number(n ?? 0).toLocaleString('tr-TR');
export const compact = (n: number) => new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/** Supabase yazma sonucu: hata varsa ya da hiçbir satır etkilenmediyse (RLS) fırlatır. */
export async function must<T>(q: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Kayıt değişmedi (yetki yok ya da kayıt bulunamadı).');
  return data;
}

/** İşlemi çalıştırır, hatayı kullanıcıya gösterir. */
export async function run(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    window.alert((e as Error).message);
  }
}

/** Liste sayfası iskeleti: yükleme, hata, yenile. deps değişince yeniden yükler. */
export function useRows<T>(load: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, deps: unknown[] = []) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setError('');
    const { data, error } = await load();
    if (error) setError(error.message);
    setRows(data ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return { rows, error, reload };
}

export function Page({
  title,
  hint,
  state,
  actions,
  children
}: {
  title: string;
  hint?: string;
  state?: { rows: unknown[] | null; error: string; reload: () => void };
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          {hint && <p className="text-sm text-slate-500 mt-0.5">{hint}</p>}
        </div>
        <div className="flex gap-2">
          {actions}
          {state && (
            <Btn tone="plain" onClick={state.reload} aria-label="Yenile">
              <RefreshCw className="w-4 h-4" />
            </Btn>
          )}
        </div>
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state && (state.rows === null ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : state.rows.length === 0 && !state.error ? <p className="text-sm text-slate-500">Kayıt yok.</p> : null)}
      {children}
    </div>
  );
}

export const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X', facebook: 'Facebook', twitch: 'Twitch', linkedin: 'LinkedIn', other: 'Diğer'
};
export const GENDER_LABELS: Record<string, string> = { female: 'Kadın', male: 'Erkek', other: 'Diğer', unspecified: 'Belirtmedi' };
export const LANGUAGE_LABELS: Record<string, string> = { en: 'English', tr: 'Türkçe', es: 'Español', de: 'Deutsch', fr: 'Français', ar: 'العربية' };
