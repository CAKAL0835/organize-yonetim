/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WTY_SUPABASE_URL: string;
  readonly VITE_WTY_SUPABASE_ANON_KEY: string;
  readonly VITE_YK_SUPABASE_URL: string;
  readonly VITE_YK_SUPABASE_ANON_KEY: string;
  readonly VITE_CS_SUPABASE_URL: string;
  readonly VITE_CS_SUPABASE_ANON_KEY: string;
  readonly VITE_BL_SUPABASE_URL: string;
  readonly VITE_BL_SUPABASE_ANON_KEY: string;
  readonly VITE_IM_SUPABASE_URL: string;
  readonly VITE_IM_SUPABASE_ANON_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
