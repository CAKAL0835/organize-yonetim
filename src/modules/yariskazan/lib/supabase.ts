import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_YK_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_YK_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_YK_SUPABASE_URL ve VITE_YK_SUPABASE_ANON_KEY .env dosyasında tanımlı olmalı');
}

// Yarış Kazan: yönetici yetkisi veritabanındaki RLS kurallarıyla denetlenir; service role anahtarı burada KULLANILMAZ.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { storageKey: 'org-yk-admin-auth', detectSessionInUrl: false },
});
