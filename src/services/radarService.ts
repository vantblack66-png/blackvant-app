/**
 * Radar AI Service — pindai semua aset, kesan pola, kumpul alert.
 * Guna data candles sedia ada dalam useMarketStore (tiada fetch baru).
 */

import { useMarketStore, ALL_ASSETS } from '../store/useMarketStore';
import { buildMetrics, detectPatterns } from '../utils/indicators';
import type { AssetSymbol, Metrics, Timeframe } from '../types/market';
import type { Alert } from '../types/radar';

/** Snapshot metrics sebelumnya (module-level) untuk kesan cross */
const previousMetrics = new Map<AssetSymbol, Metrics>();

/** Timeframe terakhir snapshot — untuk reset bila timeframe berubah */
let snapshotTimeframe: Timeframe | null = null;

/** Reset snapshot (cth: bila user tukar timeframe) */
export function resetRadarSnapshot(): void {
  previousMetrics.clear();
  snapshotTimeframe = null;
}

/**
 * Pindai semua aset pada timeframe aktif.
 * Return senarai alert yang dijumpai. Snapshot metrics dikemas kini.
 */
export function scanAllSymbols(): Alert[] {
  const { candles, timeframe } = useMarketStore.getState();

  // Reset bila timeframe berubah supaya cross tak dikira silap
  if (snapshotTimeframe !== timeframe) {
    resetRadarSnapshot();
    snapshotTimeframe = timeframe;
  }

  const alerts: Alert[] = [];

  for (const symbol of ALL_ASSETS) {
    const symbolCandles = candles[symbol] ?? [];
    if (symbolCandles.length === 0) continue;

    const current = buildMetrics(symbolCandles);
    const previous = previousMetrics.get(symbol) ?? null;

    const found = detectPatterns(symbolCandles, current, previous, symbol, timeframe);
    alerts.push(...found);

    // Simpan sebagai snapshot untuk pindai seterusnya
    previousMetrics.set(symbol, current);
  }

  return alerts;
}
