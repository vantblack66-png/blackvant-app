/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL projek Supabase (contoh: https://xxxx.supabase.co) */
  readonly VITE_SUPABASE_URL?: string;
  /** Anon/public key Supabase — selamat didedahkan kepada browser */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Nama model Groq (opsional) */
  readonly VITE_GROQ_MODEL?: string;
  /** Endpoint chat tersuai (opsional) */
  readonly VITE_CHAT_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
