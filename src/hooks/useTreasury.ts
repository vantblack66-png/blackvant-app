/**
 * Hook treasury — baca baki + ledger, dan pindahan melalui RPC Supabase.
 *
 * PENTING: tiada logik tolak/tambah di frontend. Semua mutasi berlaku dalam
 * `treasury_transfer` (security definer) yang mengunci baris dan menulis ledger.
 */

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export type WalletKey = 'vant_reserve' | 'core_node' | 'alpha_vault' | 'settlement_vault';

export interface TreasuryRow {
  user_id: string;
  vant_reserve: number;
  core_node: number;
  alpha_vault: number;
  settlement_vault: number;
  updated_at: string;
}

export interface LedgerRow {
  id: string;
  wallet: WalletKey;
  amount: number;
  type: string;
  description: string | null;
  created_at: string;
}

export type TreasuryErrorCode =
  | 'insufficient_funds'
  | 'invalid_amount'
  | 'transfer_not_allowed'
  | 'not_authenticated'
  | 'treasury_not_found'
  | 'network'
  | 'unknown';

/** Peta ralat RPC → kod terjemahan */
export function mapTreasuryError(error: { message?: string; details?: string }): TreasuryErrorCode {
  const text = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();

  if (text.includes('insufficient_funds')) return 'insufficient_funds';
  if (text.includes('invalid_amount')) return 'invalid_amount';
  if (text.includes('transfer_not_allowed')) return 'transfer_not_allowed';
  if (text.includes('not_authenticated')) return 'not_authenticated';
  if (text.includes('treasury_not_found')) return 'treasury_not_found';
  if (text.includes('failed to fetch') || text.includes('network')) return 'network';
  return 'unknown';
}

/** Pastikan nilai numerik (PostgREST kadang pulangkan string untuk numeric) */
function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeTreasury(row: Partial<TreasuryRow> | null): TreasuryRow | null {
  if (!row) return null;
  return {
    user_id: String(row.user_id ?? ''),
    vant_reserve: toNumber(row.vant_reserve),
    core_node: toNumber(row.core_node),
    alpha_vault: toNumber(row.alpha_vault),
    settlement_vault: Number(toNumber(row.settlement_vault).toFixed(2)),
    updated_at: String(row.updated_at ?? ''),
  };
}

interface UseTreasuryResult {
  treasury: TreasuryRow | null;
  ledger: LedgerRow[];
  loading: boolean;
  failed: boolean;
  transfer: (from: WalletKey, to: WalletKey, amount: number) => Promise<TreasuryErrorCode | null>;
  refresh: () => void;
}

export function useTreasury(enabled: boolean): UseTreasuryResult {
  const [treasury, setTreasury] = useState<TreasuryRow | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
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
        const [treasuryRes, ledgerRes] = await Promise.all([
          supabase.from('treasury').select('*').maybeSingle(),
          supabase
            .from('ledger')
            .select('id, wallet, amount, type, description, created_at')
            .order('created_at', { ascending: false })
            .limit(25),
        ]);

        if (cancelled) return;

        if (treasuryRes.error || ledgerRes.error) {
          setFailed(true);
          setLoading(false);
          return;
        }

        setTreasury(normalizeTreasury(treasuryRes.data as Partial<TreasuryRow> | null));
        setLedger(
          ((ledgerRes.data ?? []) as LedgerRow[]).map((row) => ({
            ...row,
            amount: toNumber(row.amount),
          })),
        );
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

  const transfer = useCallback(
    async (from: WalletKey, to: WalletKey, amount: number): Promise<TreasuryErrorCode | null> => {
      if (!supabase) return 'unknown';

      const { data, error } = await supabase.rpc('treasury_transfer', {
        p_from: from,
        p_to: to,
        p_amount: amount,
      });

      if (error) return mapTreasuryError(error);

      setTreasury(normalizeTreasury(data as Partial<TreasuryRow> | null));
      refresh();
      return null;
    },
    [refresh],
  );

  return { treasury, ledger, loading, failed, transfer, refresh };
}

/**
 * Baki Core Node sahaja — ringan untuk badge Sidebar.
 * Dimuat semula apabila tetingkap kembali fokus (contoh: selepas pindahan).
 */
export function useCoreNodeBalance(enabled: boolean): number | null {
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!enabled || !client) return;

    let cancelled = false;

    const load = async () => {
      try {
        const { data } = await client.from('treasury').select('core_node').maybeSingle();
        if (cancelled || !data) return;
        setBalance(toNumber((data as { core_node?: number }).core_node));
      } catch {
        // Badge sahaja — gagal senyap
      }
    };

    void load();
    const onFocus = () => {
      void load();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [enabled]);

  return balance;
}
