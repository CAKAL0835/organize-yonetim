// Admin uygulamasının ortak arayüz parçaları (Stitch tasarım tokenlarıyla)
import { ReactNode, useCallback, useEffect, useState } from 'react';

export const Icon = ({ name, className = '', fill = false }: { name: string; className?: string; fill?: boolean }) => (
  <span className={`material-symbols-outlined ${className}`} style={fill ? { fontVariationSettings: "'FILL' 1" } : undefined}>
    {name}
  </span>
);

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-xl bg-surface-container p-5 shadow-lg ${className}`}>{children}</div>
);

export const PageHeader = ({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
    <div>
      <h1 className="text-headline-lg font-headline-lg">{title}</h1>
      {subtitle && <p className="text-body-md text-on-surface-variant mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';

const BUTTON: Record<ButtonVariant, string> = {
  primary: 'bg-primary-container text-white hover:brightness-110 shadow-[0_4px_16px_rgba(255,107,0,0.35)]',
  secondary: 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest',
  danger: 'bg-error-container text-on-error-container hover:brightness-110',
  success: 'bg-tertiary-container text-on-tertiary-container hover:brightness-110',
  ghost: 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high',
};

export const Button = ({
  children,
  variant = 'primary',
  icon,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: string }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-label-md text-label-md font-bold transition-all active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${BUTTON[variant]} ${className}`}
  >
    {icon && <Icon name={icon} className="text-[18px]" />}
    {children}
  </button>
);

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface font-body-md text-body-md px-3 py-2.5 rounded-lg placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary-container';

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="flex flex-col gap-1.5">
    <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
    {children}
    {hint && <span className="text-body-sm text-on-surface-variant/70">{hint}</span>}
  </label>
);

export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={`${fieldClass} ${props.className ?? ''}`} />;
export const Textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={3} {...props} className={`${fieldClass} ${props.className ?? ''}`} />
);
export const Select = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`${fieldClass} ${props.className ?? ''}`} />;

export const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 text-left">
    <span className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-primary-container' : 'bg-surface-container-highest'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </span>
    <span className="text-body-md">{label}</span>
  </button>
);

type BadgeTone = 'neutral' | 'orange' | 'gold' | 'green' | 'red';
const BADGE: Record<BadgeTone, string> = {
  neutral: 'bg-surface-container-highest text-on-surface-variant',
  orange: 'bg-primary-container/20 text-primary',
  gold: 'bg-secondary-container/20 text-secondary',
  green: 'bg-tertiary-container/20 text-tertiary',
  red: 'bg-error-container/40 text-error',
};

export const Badge = ({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-sm font-label-sm font-bold whitespace-nowrap ${BADGE[tone]}`}>{children}</span>
);

// error: kaydetme hatası formun içinde gösterilir (sayfadaki hata kutusu formun arkasında kalıyordu)
export const Modal = ({ title, onClose, children, footer, error }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; error?: string | null }) => (
  <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
    <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-surface-container-high p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-headline-md font-headline-md">{title}</h2>
        <button type="button" aria-label="Kapat" onClick={onClose} className="text-on-surface-variant hover:text-on-surface">
          <Icon name="close" />
        </button>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
      {error && <div className="mt-4 -mb-4" ref={el => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}><ErrorBanner error={error} /></div>}
      {footer && <div className="flex justify-end gap-2 mt-6">{footer}</div>}
    </div>
  </div>
);

export const EmptyState = ({ icon, text }: { icon: string; text: string }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-on-surface-variant text-center">
    <Icon name={icon} className="text-4xl" />
    <p className="text-body-md">{text}</p>
  </div>
);

export const ErrorBanner = ({ error }: { error: string | null }) =>
  error ? (
    <div className="flex items-start gap-2 p-3 mb-4 rounded-lg bg-error-container/40 text-error">
      <Icon name="error" />
      <span className="text-body-md">{error}</span>
    </div>
  ) : null;

export const Table = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left">
      <thead>
        <tr className="text-label-sm font-label-sm uppercase tracking-wider text-on-surface-variant">
          {head.map(h => (
            <th key={h} className="px-3 py-2 font-bold">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-surface-container-highest">{children}</tbody>
    </table>
  </div>
);

export const Td = ({ children, className = '' }: { children?: ReactNode; className?: string }) => (
  <td className={`px-3 py-3 text-body-md align-middle ${className}`}>{children}</td>
);

// Veri yükleme yardımcısı: yükleniyor / hata / yeniden yükle
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setError };
}

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);

// Supabase sorgu sonucunu açar; hata varsa fırlatır
export function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

export const formatTL = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `${n.toLocaleString('tr-TR')} TL`;

export const formatDate = (value: string | null | undefined, withTime = false) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('tr-TR', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
};

export const todayISO = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD (yerel saat)
