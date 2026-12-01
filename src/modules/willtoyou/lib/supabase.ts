import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_WTY_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_WTY_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  throw new Error('VITE_WTY_SUPABASE_URL ve VITE_WTY_SUPABASE_ANON_KEY .env dosyasında tanımlı olmalı.');
}

// WillToYou: oturum yalnızca uygulama penceresi açıkken yaşar (sessionStorage); pencere kapanınca giriş gider.
// Yönetim yetkisi sunucuda e-posta koduyla doğrulanmış oturumlara açılır (is_admin → admin_verified_sessions).
export const supabase = createClient(url, anonKey, {
  auth: {
    storage: window.sessionStorage,
    storageKey: 'org-wty-admin-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});
