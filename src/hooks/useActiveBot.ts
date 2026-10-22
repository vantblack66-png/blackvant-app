/**
 * Hook Alpha Vault — bot simulasi auto-trade.
 *
 * Semua mutasi melalui RPC Supabase (bot_start / bot_update_pnl / bot_stop).
 * Harga entry & exit diambil dari Binance REST (nilai tepat);
 * P&L langsung dipaparkan dari WebSocket sedia ada.
 */

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fetchTickerPrice } from '../services/binanceService';
import { fetchMetalSpot } from '../services/metalService';
import { fetchForexPrice } from '../services/twelveDataService';
import { useMarketStore } from '../store/useMarketStore';
import type { AssetSymbol } from '../types/market';
import { isForexSymbol } from '../types/market';

export type BotStrategy = 'safe_haven' | 'momentum_scalper' | 'degen_alpha';
export type BotAsset =
  | 'XAUUSD'
  | 'XAGUSD'
  | 'XPTUSD'
  | 'XPDUSD'
  | 'COPPERUSD'
  | 'WTIUSD'
  | 'BRENTUSD'
  | 'NATGASUSD'
  | 'USDBRLUSD'
  | 'EURUSD'
  | 'GBPUSD'
  | 'USDJPY'
  | 'AUDUSD'
  | 'USDCAD'
  | 'USDCHF'
  | 'NZDUSD'
  | 'GBPJPY'
  | 'SPYUSD'
  | 'QQQUSD'
  | 'NVDAUSD'
  | 'BTCUSD'
  | 'ETHUSD'
  | 'SOLUSD'
  | 'BNBUSD'
  | 'XRPUSD'
  | 'ADAUSD'
  | 'DOGEUSD'
  | 'LINKUSD'
  | 'AVAXUSD'
  | 'DOTUSD'
  | 'TRXUSD'
  | 'LTCUSD'
  | 'BCHUSD'
  | 'NEARUSD'
  | 'APTUSD'
  | 'SUIUSD'
  | 'ARBUSD'
  | 'OPUSD'
  | 'ATOMUSD'
  | 'INJUSD'
  | 'PEPEUSD'
  | 'TONUSD';

export interface ActiveBot {
  user_id: string;
  strategy: BotStrategy;
  allocated_credits: number;
  entry_price: number;
  asset: BotAsset;
  start_time: string;
  current_pnl: number;
}

export interface BotSettlement {
  strategy: BotStrategy;
  allocated: number;
  pnl: number;
  fee: number;
  returned: number;
}

export type BotErrorCode =
  | 'bot_already_active'
  | 'insufficient_funds'
  | 'invalid_amount'
  | 'invalid_price'
  | 'invalid_strategy'
  | 'invalid_asset'
  | 'no_active_bot'
  | 'not_authenticated'
  | 'treasury_not_found'
  | 'network'
  | 'unknown';

export function mapBotError(error: { message?: string; details?: string }): BotErrorCode {
  const text = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();

  if (text.includes('bot_already_active')) return 'bot_already_active';
  if (text.includes('insufficient_funds')) return 'insufficient_funds';
  if (text.includes('invalid_amount')) return 'invalid_amount';
  if (text.includes('invalid_price')) return 'invalid_price';
  if (text.includes('invalid_strategy')) return 'invalid_strategy';
  if (text.includes('invalid_asset')) return 'invalid_asset';
  if (text.includes('no_active_bot')) return 'no_active_bot';
  if (text.includes('not_authenticated')) return 'not_authenticated';
  if (text.includes('treasury_not_found')) return 'treasury_not_found';
  if (text.includes('failed to fetch') || text.includes('network')) return 'network';
  return 'unknown';
}

function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Harga entry/exit simulasi. Binance REST ialah sumber utama; jika aset itu
 * tidak mempunyai pasangan spot/futures (contoh XAGUSD yang menggunakan
 * gold-api, EURUSD yang menggunakan Twelve Data), fallback kepada sumber
 * khusus tersebut dan akhirnya candle terakhir dalam store pasaran.
 */
async function resolveTickerPrice(asset: AssetSymbol): Promise<number> {
  try {
    const price = await fetchTickerPrice(asset);
    if (price > 0) return price;
  } catch {
    // cuba fallback di bawah
  }

  // Logam spot (XAU/XAG) yang tiada pasangan Binance langsung.
  const metal = await fetchMetalSpot(asset);
  if (metal && metal.price > 0) return metal.price;

  // Forex major (Binance tiada pasangan FX) — Twelve Data.
  if (isForexSymbol(asset)) {
    try {
      const price = await fetchForexPrice(asset);
      if (price > 0) return price;
    } catch {
      // cuba fallback candle di bawah
    }
  }

  const candles = useMarketStore.getState().candles[asset];
  const last = candles?.[candles.length - 1];
  return last && last.close > 0 ? last.close : 0;
}

function normalizeBot(row: Partial<ActiveBot> | null): ActiveBot | null {
  if (!row) return null;
  return {
    user_id: String(row.user_id ?? ''),
    strategy: (row.strategy ?? 'safe_haven') as BotStrategy,
    allocated_credits: toNumber(row.allocated_credits),
    entry_price: toNumber(row.entry_price),
    asset: (row.asset ?? 'BTCUSD') as BotAsset,
    start_time: String(row.start_time ?? ''),
    current_pnl: toNumber(row.current_pnl),
  };
}

interface UseActiveBotResult {
  bot: ActiveBot | null;
  loading: boolean;
  failed: boolean;
  start: (strategy: BotStrategy, asset: BotAsset, amount: number) => Promise<BotErrorCode | null>;
  stop: () => Promise<{ error: BotErrorCode | null; settlement: BotSettlement | null }>;
  updatePnl: (price: number) => Promise<void>;
  refresh: () => void;
}

export function useActiveBot(enabled: boolean): UseActiveBotResult {
  const [bot, setBot] = useState<ActiveBot | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const client = supabase;
    if (!enabled || !client) return;

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    void (async () => {
      try {
        const { data, error } = await client.from('active_bots').select('*').maybeSingle();
        if (cancelled) return;
        if (error) {
          setFailed(true);
          setLoading(false);
          return;
        }
        setBot(normalizeBot(data as Partial<ActiveBot> | null));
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

  const start = useCallback(
    async (strategy: BotStrategy, asset: BotAsset, amount: number): Promise<BotErrorCode | null> => {
      if (!supabase) return 'unknown';

      try {
        const entryPrice = await resolveTickerPrice(asset as AssetSymbol);
        if (!entryPrice) return 'invalid_price';

        const { data, error } = await supabase.rpc('bot_start', {
          p_strategy: strategy,
          p_allocated: amount,
          p_asset: asset,
          p_entry_price: entryPrice,
        });

        if (error) return mapBotError(error);

        setBot(normalizeBot(data as Partial<ActiveBot> | null));
        return null;
      } catch {
        return 'network';
      }
    },
    [],
  );

  const stop = useCallback(async (): Promise<{
    error: BotErrorCode | null;
    settlement: BotSettlement | null;
  }> => {
    if (!supabase || !bot) return { error: 'no_active_bot', settlement: null };

    try {
      const exitPrice = await resolveTickerPrice(bot.asset as AssetSymbol);
      if (!exitPrice) return { error: 'invalid_price', settlement: null };

      const { data, error } = await supabase.rpc('bot_stop', { p_exit_price: exitPrice });
      if (error) return { error: mapBotError(error), settlement: null };

      const rows = (data ?? []) as BotSettlement[];
      setBot(null);
      return { error: null, settlement: rows[0] ?? null };
    } catch {
      return { error: 'network', settlement: null };
    }
  }, [bot]);

  const updatePnl = useCallback(
    async (price: number): Promise<void> => {
      if (!supabase || !bot || price <= 0) return;
      try {
        await supabase.rpc('bot_update_pnl', { p_price: price });
      } catch {
        // Heartbeat sahaja — gagal senyap
      }
    },
    [bot],
  );

  return { bot, loading, failed, start, stop, updatePnl, refresh };
}
