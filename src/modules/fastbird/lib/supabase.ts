import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_FB_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_FB_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  throw new Error('VITE_FB_SUPABASE_URL ve VITE_FB_SUPABASE_ANON_KEY .env dosyasında tanımlı olmalı');
}

// FastBird: yönetici yetkisi sunucuda (RLS, profiles.user_type = 'admin') denetlenir; service role anahtarı KULLANILMAZ.
export const supabase = createClient(url, anonKey, {
  auth: { storageKey: 'org-fb-admin-auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
});
