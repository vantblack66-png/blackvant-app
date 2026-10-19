/**
 * Store autentikasi Supabase.
 *
 * status:
 *  - loading        : sesi sedang disemak (paparan loading)
 *  - authenticated  : pengguna log masuk → dashboard
 *  - unauthenticated: tiada sesi → AuthScreen (protected routes)
 *  - disabled       : env Supabase tiada semasa build → aplikasi terbuka
 */

import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearStoredReferral, getStoredReferral } from '../lib/referral';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'disabled';

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'user_exists'
  | 'weak_password'
  | 'rate_limit'
  | 'invalid_email'
  | 'network'
  | 'unknown';

export type AuthInfoCode = 'check_email' | 'reset_sent' | 'password_updated';

interface AuthState {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  pending: boolean;
  errorCode: AuthErrorCode | null;
  infoCode: AuthInfoCode | null;

  /** Mula pendengar sesi (selamat dipanggil berulang kali) */
  init: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Hantar pautan reset kata laluan ke e-mel */
  requestPasswordReset: (email: string) => Promise<boolean>;
  /** Simpan kata laluan baharu (selepas klik pautan recovery) */
  updatePassword: (password: string) => Promise<boolean>;
  clearMessages: () => void;
}

/** Bentuk ralat minimum yang kita perlukan daripada Supabase */
interface AuthErrorLike {
  code?: string;
  status?: number;
  message?: string;
}

/** Peta ralat Supabase → kod terjemahan */
export function mapAuthError(error: AuthErrorLike): AuthErrorCode {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return 'invalid_credentials';
  }
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'email_not_confirmed';
  }
  if (code === 'user_already_exists' || code === 'email_exists') {
    return 'user_exists';
  }
  if (
    code === 'weak_password' ||
    code === 'weak_password_length' ||
    message.includes('password should be')
  ) {
    return 'weak_password';
  }
  if (code.includes('rate_limit') || message.includes('rate limit')) {
    return 'rate_limit';
  }
  if (
    code === 'validation_failed' ||
    message.includes('invalid email') ||
    message.includes('unable to validate email')
  ) {
    return 'invalid_email';
  }
  if (message.includes('failed to fetch') || error.status === 0) {
    return 'network';
  }
  return 'unknown';
}

/** Elak langganan berganda (React StrictMode memanggil effect dua kali) */
let initialized = false;

export const useAuthStore = create<AuthState>()((set) => ({
  status: isSupabaseConfigured ? 'loading' : 'disabled',
  user: null,
  session: null,
  pending: false,
  errorCode: null,
  infoCode: null,

  init: () => {
    if (!supabase || initialized) return;
    initialized = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        set({
          session: data.session,
          user: data.session?.user ?? null,
          status: data.session ? 'authenticated' : 'unauthenticated',
        });
      })
      .catch(() => {
        set({ status: 'unauthenticated' });
      });

    supabase.auth.onAuthStateChange((_event, session) => {
      set({
        session,
        user: session?.user ?? null,
        status: session ? 'authenticated' : 'unauthenticated',
      });
    });
  },

  signIn: async (email, password) => {
    if (!supabase) return false;
    set({ pending: true, errorCode: null, infoCode: null });

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      set({ pending: false, errorCode: mapAuthError(error) });
      return false;
    }

    set({ pending: false });
    return true;
  },

  signUp: async (email, password) => {
    if (!supabase) return false;
    set({ pending: true, errorCode: null, infoCode: null });

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: (() => {
        const referral = getStoredReferral();
        return referral ? { data: { referral_code: referral } } : undefined;
      })(),
    });
    if (error) {
      set({ pending: false, errorCode: mapAuthError(error) });
      return false;
    }

    // Supabase menyembunyikan e-mel sedia ada: identiti kosong = sudah mendaftar
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      set({ pending: false, errorCode: 'user_exists' });
      return false;
    }

    // Kod referral telah dihantar ke trigger DB — buang dari localStorage
    clearStoredReferral();

    // Pengesahan e-mel diaktifkan → tiada sesi sehingga emel disahkan
    if (!data.session) {
      set({ pending: false, infoCode: 'check_email' });
      return false;
    }

    set({ pending: false });
    return true;
  },

  signOut: async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    set({ session: null, user: null, status: 'unauthenticated', errorCode: null, infoCode: null });
  },

  requestPasswordReset: async (email) => {
    if (!supabase) return false;
    set({ pending: true, errorCode: null, infoCode: null });

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login?reset=1`,
    });
    if (error) {
      set({ pending: false, errorCode: mapAuthError(error) });
      return false;
    }

    set({ pending: false, infoCode: 'reset_sent' });
    return true;
  },

  updatePassword: async (password) => {
    if (!supabase) return false;
    set({ pending: true, errorCode: null, infoCode: null });

    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      set({ pending: false, errorCode: mapAuthError(error) });
      return false;
    }

    set({ pending: false, infoCode: 'password_updated' });
    return true;
  },

  clearMessages: () => set({ errorCode: null, infoCode: null }),
}));
