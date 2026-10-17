/**
 * Klien Supabase (auth).
 *
 * Konfigurasi diambil semasa BUILD melalui env Vite:
 *   VITE_SUPABASE_URL
 *   VITE_SUPABASE_ANON_KEY
 *
 * Anon key ialah kunci awam (direka untuk browser) — ia tidak memberi akses
 * kepada data peribadi selagi Row Level Security (RLS) diaktifkan di Supabase.
 *
 * Jika env tidak diset, aplikasi berjalan dalam mod "disabled" (tanpa login)
 * supaya build tidak pernah rosak.
 */

import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

/** True hanya jika kedua-dua nilai wujud semasa build */
export const isSupabaseConfigured = supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
