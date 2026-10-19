/**
 * Semak akses admin untuk laluan /admin.
 *
 * Kebenaran datang daripada `profiles.role` di Supabase (RLS membenarkan
 * pengguna membaca baris sendiri). Tiada role admin → akses ditolak.
 */

import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';

export type AdminAccessState =
  | 'loading'
  | 'allowed'
  | 'denied'
  | 'unauthenticated'
  | 'disabled';

export function useAdminAccess(): AdminAccessState {
  const authStatus = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const [access, setAccess] = useState<AdminAccessState>('loading');

  useEffect(() => {
    let cancelled = false;

    if (authStatus === 'disabled') {
      setAccess('disabled');
      return;
    }

    if (authStatus === 'loading') {
      setAccess('loading');
      return;
    }

    if (authStatus === 'unauthenticated' || !userId) {
      setAccess('unauthenticated');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setAccess('denied');
      return;
    }

    setAccess('loading');

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle();

        if (cancelled) return;
        if (error || !data) {
          setAccess('denied');
          return;
        }
        setAccess((data as { role?: string }).role === 'admin' ? 'allowed' : 'denied');
      } catch {
        if (!cancelled) setAccess('denied');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authStatus, userId]);

  return access;
}
