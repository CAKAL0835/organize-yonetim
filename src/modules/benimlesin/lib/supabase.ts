import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_BL_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_BL_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  throw new Error('VITE_BL_SUPABASE_URL ve VITE_BL_SUPABASE_ANON_KEY .env dosyasında tanımlı olmalı');
}

// Benimlesin: yönetici yetkisi sunucuda (RLS, profiles.role = 'admin') denetlenir; service role anahtarı KULLANILMAZ.
export const supabase = createClient(url, anonKey, {
  auth: { storageKey: 'org-bl-admin-auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
});
