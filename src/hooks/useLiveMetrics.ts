/**
 * Hook untuk mengira metrik teknikal LIVE daripada candle aktif.
 * Guna fungsi pure buildMetrics() — dikemas kini automatik bila candle berubah.
 */

import { useMemo } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import { buildMetrics } from '../utils/indicators';
import type { AssetSymbol, Metrics } from '../types/market';

export function useLiveMetrics(symbol: AssetSymbol): Metrics | null {
  const candles = useMarketStore((s) => s.candles[symbol]);

  return useMemo(
    () => (candles && candles.length > 0 ? buildMetrics(candles) : null),
    [candles],
  );
}
