import React, { createContext, useCallback, useContext, useState } from 'react';
import { X } from 'lucide-react';

export const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white rounded-xl border border-ink-100 shadow-sm ${className}`}>{children}</div>
);

export const PageTitle = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="mb-6">
    <h1 className="text-2xl font-semibold text-ink-800">{title}</h1>
    {hint && <p className="text-sm text-ink-400 mt-1">{hint}</p>}
  </div>
);

const tones: Record<string, string> = {
  gray: 'bg-ink-100 text-ink-600',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-sky-100 text-sky-700'
};
export const Badge = ({ tone = 'gray', children }: { tone?: keyof typeof tones; children: React.ReactNode }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${tones[tone]}`}>{children}</span>
);

export const Button = ({
  variant = 'primary',
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) => {
  const v =
    variant === 'primary'
      ? 'bg-brand-600 text-white hover:bg-brand-700'
      : variant === 'danger'
        ? 'bg-red-600 text-white hover:bg-red-700'
        : 'bg-white border border-ink-200 text-ink-700 hover:bg-ink-50';
  return <button {...p} className={`px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors ${v} ${className}`} />;
};

export const inputCls = 'w-full px-3 py-2 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent bg-white';

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="block text-sm font-medium text-ink-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-ink-400 mt-1">{hint}</span>}
  </label>
);

export const ErrorBox = ({ message }: { message: string }) =>
  message ? <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-4">{message}</div> : null;

// ───────── Bildirim (toast) ─────────
const ToastCtx = createContext<(msg: string, ok?: boolean) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const push = useCallback((msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, msg, ok }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2">
        {items.map((t) => (
          <div key={t.id} className={`px-4 py-3 rounded-lg shadow-lg text-sm text-white ${t.ok ? 'bg-ink-800' : 'bg-red-600'}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ───────── Onay penceresi ─────────
export function Confirm({
  title,
  body,
  danger,
  confirmLabel = 'Onayla',
  onConfirm,
  onClose
}: {
  title: string;
  body: string;
  danger?: boolean;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-3">
          <h3 className="font-semibold text-ink-800">{title}</h3>
          <button onClick={onClose} className="text-ink-300 hover:text-ink-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-ink-600 mb-6">{body}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
                onClose();
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Th = ({ children }: { children?: React.ReactNode }) => (
  <th className="text-left text-xs font-medium text-ink-400 uppercase tracking-wide px-4 py-3 whitespace-nowrap">{children}</th>
);
export const Td = ({ children, className = '' }: { children?: React.ReactNode; className?: string }) => (
  <td className={`px-4 py-3 text-sm text-ink-700 ${className}`}>{children}</td>
);
