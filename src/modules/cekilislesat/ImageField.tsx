import { useRef, useState } from 'react';
import { describeError, uploadContentImage } from './lib/data';
import { Button, useDialog } from './ui';

// Görsel seçme alanı: önizleme, "Görsel seç" ve "Kaldır". Görsel doğrudan app-content kovasına yüklenir.
export function ImageField({
  label,
  value,
  onChange,
  folder,
  aspect,
  emptyHint
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'banner' | 'logo' | 'slides';
  aspect: [number, number];
  emptyHint?: string;
}) {
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadContentImage(folder, file));
    } catch (e) {
      dialog.alert('Görsel yüklenemedi', `${describeError(e)}\n\nsupabase/migrations/008_app_content_bucket.sql çalıştırıldı mı?`);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <span className="block text-[13px] font-semibold text-cs-navy">{label}</span>
      {value ? (
        <img src={value} alt="" className="w-full max-w-md rounded-xl border border-cs-border bg-cs-surface object-contain" style={{ aspectRatio: `${aspect[0]} / ${aspect[1]}` }} />
      ) : (
        emptyHint && <p className="text-xs text-cs-muted">{emptyHint}</p>
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="flex gap-2 max-w-md">
        <Button variant="secondary" className="flex-1" loading={busy} onClick={() => fileRef.current?.click()}>
          {value ? 'Değiştir' : 'Görsel seç'}
        </Button>
        {!!value && (
          <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => onChange('')}>
            Kaldır
          </Button>
        )}
      </div>
      {!!value && <p className="text-xs text-cs-muted">Seçtikten sonra ilgili bölümün "Kaydet" düğmesine basın. Önerilen oran {aspect[0]}:{aspect[1]}.</p>}
    </div>
  );
}
