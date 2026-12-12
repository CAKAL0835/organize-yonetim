import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_IM_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_IM_SUPABASE_ANON_KEY as string | undefined;

// Influencer Manager: yetki sunucuda (RLS, profiles.role = 'admin' | 'staff') denetlenir; service role anahtarı KULLANILMAZ.
// Anahtar henüz girilmediyse diğer projeler etkilenmesin diye hata fırlatılmaz; bu sekmede giriş başarısız olur.
export const isConfigured = Boolean(url && anonKey);
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'anahtar-yok', {
  auth: { storageKey: 'org-im-admin-auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
});
