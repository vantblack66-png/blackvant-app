import type { Candle } from '../types/market';

const DAY_SECONDS = 24 * 60 * 60;

/**
 * Perubahan 24 jam (%) dari siri candle.
 * Menggunakan candle terdekat yang meliputi 24 jam lalu (atau candle pertama).
 */
export function change24h(candles: Candle[] | undefined): number | null {
  if (!candles || candles.length < 2) return null;

  const last = candles[candles.length - 1];
  const target = last.time - DAY_SECONDS;
  const ref = candles.find((candle) => candle.time >= target) ?? candles[0];

  if (!ref || ref.close <= 0) return null;
  return ((last.close - ref.close) / ref.close) * 100;
}

/** Format peratus dengan tanda + / − */
export function formatChange(pct: number | null): string {
  if (pct === null) return '—';
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
}
