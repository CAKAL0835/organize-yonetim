import type { EngineEvent } from '../lib/api';

export type AdminUserEvent = EngineEvent;

export function eventLabel(e: Pick<EngineEvent, 'kind' | 'detail'>): string {
  switch (e.kind) {
    case 'warning':
      return `${e.detail.number ?? ''}. uyarı e-postası gönderildi`;
    case 'pending':
      return 'Güvenilir kişilerden doğrulama istendi';
    case 'decision':
      return 'Hesap "ulaşılamıyor" olarak işaretlendi';
    case 'deceased':
      return `Teslimatlar oluşturuldu (${e.detail.deliveries ?? 0})`;
    case 'vouched':
      return 'Güvenilir kişi hayatta olduğunu doğruladı';
    case 'trusted_confirmed':
      return 'Güvenilir kişi vefatı doğruladı';
    case 'reset':
      return 'Kullanıcı giriş yaptı, sayaç sıfırlandı';
    case 'revived':
      return 'Kullanıcı giriş yaptı, bekleyen teslimatlar iptal edildi';
    case 'pause_on':
      return 'Tatil modu açıldı';
    case 'pause_off':
      return 'Tatil modu kapandı';
    case 'test_email':
      return 'Test e-postası gönderildi';
    default:
      return e.kind;
  }
}

export const planNames: Record<string, string> = { free: 'Ücretsiz', silver: 'Gümüş', gold: 'Altın', platinum: 'Platin' };
export const engineNames: Record<string, string> = { active: 'Aktif', pending: 'Doğrulama bekliyor', deceased: 'Teslimat başladı' };
export const statusNames: Record<string, string> = { pending: 'Bekliyor', sent: 'Gönderildi', failed: 'Başarısız', skipped: 'Atlandı', cancelled: 'İptal edildi' };

export function auditLabel(action: string): string {
  const m: Record<string, string> = {
    set_plan: 'Plan değiştirildi',
    revive_user: 'Hesap sıfırlandı / geri getirildi',
    cancel_deliveries: 'Bekleyen teslimatlar iptal edildi',
    retry_delivery: 'Teslimat yeniden denendi',
    update_settings: 'Motor ayarları güncellendi',
    set_config: 'Fiyat/limit ayarı güncellendi'
  };
  return m[action] ?? action;
}
