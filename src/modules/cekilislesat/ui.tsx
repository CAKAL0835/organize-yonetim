import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';

// Çekilişle Sat yönetim arayüz parçaları (mobil uygulamadaki components/ui karşılıkları, web için).

export const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white rounded-2xl p-4 shadow-[0_6px_14px_rgba(5,38,85,0.08)] ${className}`}>{children}</div>
);

export const PageTitle = ({ title, hint, right }: { title: string; hint?: string; right?: React.ReactNode }) => (
  <div className="mb-5 flex items-start justify-between gap-4">
    <div>
      <h1 className="text-2xl font-bold text-cs-navy">{title}</h1>
      {hint && <p className="text-sm text-cs-muted mt-1">{hint}</p>}
    </div>
    {right}
  </div>
);

const tones = {
  orange: 'bg-orange-100 text-cs-orangeDeep',
  navy: 'bg-cs-navy/10 text-cs-navy',
  success: 'bg-emerald-100 text-cs-success',
  muted: 'bg-slate-100 text-cs-muted',
  danger: 'bg-red-100 text-cs-danger'
};
export type Tone = keyof typeof tones;
export const Badge = ({ tone = 'muted', children }: { tone?: Tone; children: React.ReactNode }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${tones[tone]}`}>{children}</span>
);

export const Button = ({
  variant = 'primary',
  loading,
  className = '',
  children,
  disabled,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; loading?: boolean }) => {
  const v =
    variant === 'primary'
      ? 'bg-cs-orange text-white hover:bg-cs-orangeDeep'
      : variant === 'danger'
        ? 'bg-cs-danger text-white hover:bg-red-700'
        : 'bg-white border border-cs-navy/20 text-cs-navy hover:bg-cs-surface';
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 transition-colors ${v} ${className}`}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

export const Chip = ({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-full text-[13px] font-semibold border transition-colors ${
      active ? 'bg-cs-navy border-cs-navy text-white' : 'bg-white border-cs-border text-cs-navy hover:bg-cs-surface'
    }`}
  >
    {children}
  </button>
);

export const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-cs-border bg-white text-[15px] text-cs-text placeholder:text-cs-muted focus:outline-none focus:ring-2 focus:ring-cs-orange/50';

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <label className="block space-y-1">
    <span className="block text-[13px] font-semibold text-cs-navy">{label}</span>
    {children}
    {hint && <span className="block text-xs text-cs-muted leading-relaxed">{hint}</span>}
  </label>
);

export const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-center justify-between gap-4 cursor-pointer">
    <span className="text-[13px] font-semibold text-cs-navy">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-cs-orange' : 'bg-cs-border'}`}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  </label>
);

export const EmptyState = ({ text }: { text: string }) => <p className="text-center text-sm text-cs-muted py-8">{text}</p>;

export const ProgressBar = ({ value, max, height = 6 }: { value: number; max: number; height?: number }) => (
  <div className="w-full rounded-full bg-cs-border overflow-hidden" style={{ height }}>
    <div className="h-full bg-gradient-to-r from-cs-orange to-cs-amber" style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

export const Tabs = <T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) => (
  <div className="flex gap-2 mb-4 flex-wrap">
    {items.map((t) => (
      <button
        key={t.id}
        onClick={() => onChange(t.id)}
        className={`px-4 py-2 rounded-full text-sm font-semibold border ${value === t.id ? 'bg-cs-navy text-white border-cs-navy' : 'bg-white text-cs-navy border-cs-border'}`}
      >
        {t.label}
      </button>
    ))}
  </div>
);

// ───────── Uyarı ve onay pencereleri (mobildeki Alert.alert karşılığı) ─────────
interface DialogState {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}
interface DialogApi {
  alert: (title: string, body?: string) => Promise<void>;
  confirm: (title: string, body: string, opts?: { confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
}
const DialogCtx = createContext<DialogApi | null>(null);
export const useDialog = () => {
  const c = useContext(DialogCtx);
  if (!c) throw new Error('useDialog, DialogProvider içinde kullanılmalı');
  return c;
};

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DialogState | null>(null);
  const queue = useRef<DialogState[]>([]);

  const open = useCallback((d: DialogState) => {
    setState((cur) => {
      if (cur) {
        queue.current.push(d);
        return cur;
      }
      return d;
    });
  }, []);

  const close = (ok: boolean) => {
    state?.resolve(ok);
    setState(queue.current.shift() ?? null);
  };

  const api: DialogApi = {
    alert: (title, body = '') => new Promise<void>((resolve) => open({ title, body, resolve: () => resolve() })),
    confirm: (title, body, opts) =>
      new Promise<boolean>((resolve) => open({ title, body, confirmLabel: opts?.confirmLabel ?? 'Onayla', cancelLabel: 'Vazgeç', danger: opts?.danger, resolve }))
  };

  return (
    <DialogCtx.Provider value={api}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[70] bg-cs-navyDeep/60 flex items-center justify-center p-4" onClick={() => close(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start gap-4 mb-2">
              <h3 className="text-lg font-bold text-cs-navy">{state.title}</h3>
              <button onClick={() => close(false)} className="text-cs-muted hover:text-cs-navy" aria-label="Kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            {state.body && <p className="text-sm text-cs-text whitespace-pre-line mb-6">{state.body}</p>}
            <div className="flex justify-end gap-2">
              {state.cancelLabel && (
                <Button variant="secondary" onClick={() => close(false)}>
                  {state.cancelLabel}
                </Button>
              )}
              <Button variant={state.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
                {state.confirmLabel ?? 'Tamam'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DialogCtx.Provider>
  );
}
