/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_PASSCODE?: string;
  readonly VITE_BACKEND_MODE?: 'auto' | 'server' | 'supabase' | 'local';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
