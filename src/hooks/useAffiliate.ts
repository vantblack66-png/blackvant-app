/**
 * Statistik affiliate pengguna (RPC get_affiliate_stats).
 * RPC berjalan sebagai security definer — pengguna hanya nampak data sendiri.
 *
 * Sistem Tiered Reward memulangkan kiraan berasingan untuk pendaftaran
 * ("sign ups") dan Top-Up pertama ("top ups"). Hook ini menormalkan beberapa
 * nama kolum yang mungkin digunakan oleh backend supaya UI kekal serasi.
 */

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface AffiliateStats {
  referral_code: string | null;
  referral_earnings: number;
  /** Jumlah rakan yang mendaftar melalui pautan ini (Direct). */
  signups: number;
  /** Jumlah rakan yang telah membuat Top-Up pertama. */
  topups: number;
  /** Jumlah Top-Up berjaya daripada rakan yang dirujuk (progress lencana). */
  successfulReferralTopups: number;
  /**
   * Direct aktif — rakan langsung yang sudah Top-Up. Menjadi syarat Tier 2
   * (Squad). Jika backend tidak memulangkan medan khusus, nilai ini sama
   * dengan `successfulReferralTopups`.
   */
  activeDirects: number;
  /**
   * Squad aktif — downline Tier 2 yang sudah Top-Up. Menjadi syarat Tier 3
   * (Legion). Jika backend belum menyediakan kiraan ini, UI menggunakan
   * `activeDirects` sebagai anggaran konservatif supaya progress kekal bermakna.
   */
  squadActive: number;
  /** True apabila pengguna sudah memiliki Founding Affiliate Badge. */
  isFoundingAffiliate: boolean;
  /** Bilangan slot Founding Affiliate yang telah diambil (0..100). */
  foundingClaimed: number;
  /** Komisen tunai terkumpul (jika backend menyediakannya). */
  cashCommission: number;
}

interface UseAffiliateResult {
  stats: AffiliateStats | null;
  loading: boolean;
  failed: boolean;
  refresh: () => void;
}

type RawAffiliateStats = Record<string, unknown>;

const SIGNUP_KEYS = [
  'signups',
  'signup_count',
  'total_signups',
  'direct_count',
  'direct_signups',
  'referrals_signed_up',
  'invites',
  'referrals',
];

const TOPUP_KEYS = [
  'topups',
  'topup_count',
  'top_up_count',
  'total_topups',
  'top_ups',
  'qualified_topups',
  'referrals_topped_up',
  'paid_referrals',
];

const COMMISSION_KEYS = [
  'cash_commission',
  'cash_commissions',
  'commission',
  'referral_commission',
];

const SUCCESSFUL_TOPUP_KEYS = [
  'successful_referral_topups',
  'successful_topup_count',
  'successful_topups',
  ...TOPUP_KEYS,
];

const ACTIVE_DIRECT_KEYS = [
  'active_directs',
  'qualified_directs',
  'active_referrals',
  'active_referral_count',
];

const SQUAD_KEYS = [
  'squad_active',
  'active_squad',
  'squad_count',
  'qualified_squad',
  'squad_members',
];

const FOUNDING_KEYS = [
  'is_founding_affiliate',
  'founding_affiliate',
  'is_founding',
];

const FOUNDING_CLAIMED_KEYS = [
  'total_founding_affiliates_claimed',
  'founding_affiliates_claimed',
  'founding_claimed',
];

/** Ambil nilai pertama yang wujud daripada senarai alias kolum. */
function pick(row: RawAffiliateStats, keys: string[]): unknown {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

/** Tukar nilai DB (number/string) kepada integer bukan-negatif. */
function toCount(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

/** Tukar nilai DB kepada nombor (untuk nilai wang/kredit). */
function toAmount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Tukar nilai DB (boolean/string/number) kepada boolean. */
function toBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function normalizeStats(row: RawAffiliateStats): AffiliateStats {
  const signups = toCount(pick(row, SIGNUP_KEYS));
  const topups = toCount(pick(row, TOPUP_KEYS));
  const successfulTopupsRaw = pick(row, SUCCESSFUL_TOPUP_KEYS);
  const successfulReferralTopups =
    successfulTopupsRaw !== undefined ? toCount(successfulTopupsRaw) : topups;
  const activeDirectsRaw = pick(row, ACTIVE_DIRECT_KEYS);
  const activeDirects =
    activeDirectsRaw !== undefined ? toCount(activeDirectsRaw) : successfulReferralTopups;
  const squadRaw = pick(row, SQUAD_KEYS);

  return {
    referral_code: typeof row.referral_code === 'string' ? row.referral_code : null,
    // Backend lama hanya menyimpan jumlah kredit; jika tiada, anggarkan
    // daripada ganjaran berperingkat supaya paparan kekal bermakna.
    referral_earnings:
      row.referral_earnings !== undefined && row.referral_earnings !== null
        ? toAmount(row.referral_earnings)
        : signups * 10 + topups * 90,
    signups,
    topups,
    successfulReferralTopups,
    activeDirects,
    // Backend 4-tier mengira Squad sebagai downline Tier 2 yang aktif. Jika
    // RPC lama belum memulangkan medan itu, guna active directs sebagai
    // anggaran supaya progress bar tidak sentiasa 0/5.
    squadActive: squadRaw !== undefined ? toCount(squadRaw) : activeDirects,
    isFoundingAffiliate: toBoolean(pick(row, FOUNDING_KEYS)),
    foundingClaimed: toCount(pick(row, FOUNDING_CLAIMED_KEYS)),
    cashCommission: toAmount(pick(row, COMMISSION_KEYS)),
  };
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

        // PostgREST memulangkan array untuk RPC berbentuk table, tetapi
        // sesetengah deployment memulangkan objek tunggal.
        const row = (Array.isArray(data) ? data[0] : data) as RawAffiliateStats | null;
        setStats(row ? normalizeStats(row) : null);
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
