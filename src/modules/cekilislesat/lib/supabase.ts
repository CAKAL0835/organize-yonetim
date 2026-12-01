import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_CS_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_CS_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  throw new Error('VITE_CS_SUPABASE_URL ve VITE_CS_SUPABASE_ANON_KEY .env dosyasında tanımlı olmalı');
}

// Çekilişle Sat: yönetici yetkisi sunucuda (RLS, profiles.role = 'admin') denetlenir; service role anahtarı KULLANILMAZ.
export const supabase = createClient(url, anonKey, {
  auth: { storageKey: 'org-cs-admin-auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
});
