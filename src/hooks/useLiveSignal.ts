/**
 * Hook sinyal AI LIVE untuk satu aset (dikira dari candle aktif).
 * Recompute hanya bila candle aset itu berubah.
 */

import { useMemo } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import { deriveSignal } from '../utils/signals';
import type { DerivedSignal } from '../utils/signals';
import type { AssetSymbol } from '../types/market';

export function useLiveSignal(symbol: AssetSymbol): DerivedSignal | null {
  const candles = useMarketStore((s) => s.candles[symbol]);

  return useMemo(
    () => (candles && candles.length > 0 ? deriveSignal(candles) : null),
    [candles],
  );
}
