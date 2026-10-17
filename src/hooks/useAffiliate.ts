/**
 * Statistik affiliate pengguna (RPC get_affiliate_stats).
 * RPC berjalan sebagai security definer — pengguna hanya nampak data sendiri.
 */

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface AffiliateStats {
  referral_code: string | null;
  referral_earnings: number;
  invites: number;
}

interface UseAffiliateResult {
  stats: AffiliateStats | null;
  loading: boolean;
  failed: boolean;
  refresh: () => void;
}

export function useAffiliate(enabled: boolean): UseAffiliateResult {
  const [stats, setStats] = useState<AffiliateStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!enabled || !supabase) return;

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_affiliate_stats');
        if (cancelled) return;

        if (error) {
          setFailed(true);
          setLoading(false);
          return;
        }

        const rows = (data ?? []) as AffiliateStats[];
        setStats(rows[0] ?? null);
        setLoading(false);
      } catch {
        if (cancelled) return;
        setFailed(true);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, nonce]);

  return { stats, loading, failed, refresh };
}
