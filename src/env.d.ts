/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL projek Supabase (contoh: https://xxxx.supabase.co) */
  readonly VITE_SUPABASE_URL?: string;
  /** Anon/public key Supabase — selamat didedahkan kepada browser */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Nama model DeepSeek (opsional, lalai deepseek-chat) */
  readonly VITE_DEEPSEEK_MODEL?: string;
  /** Endpoint chat tersuai (opsional) */
  readonly VITE_CHAT_API_URL?: string;
  /** Base URL API admin Hermes (opsional — kosong = mock data) */
  readonly VITE_HERMES_API_URL?: string;
  /** Base URL backend trading selamat (opsional — kosong = mod preview) */
  readonly VITE_REAL_TRADING_API_URL?: string;
  /** Pautan checkout langganan Real Trading $19/bulan (opsional) */
  readonly VITE_REAL_TRADING_CHECKOUT_URL?: string;
  /** Base URL proxy Forex (opsional — kosong = same-origin `/api/forex`) */
  readonly VITE_FOREX_API_URL?: string;
  /** Had kredit Twelve Data per minit (opsional — lalai 8) */
  readonly VITE_FOREX_CREDIT_LIMIT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'virtual:blog-posts' {
  import type { BlogPostMeta } from './types/blog';

  export const blogPosts: BlogPostMeta[];
}
