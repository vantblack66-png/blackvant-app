/**
 * Fungsi penunjuk teknikal (pure) + pengesan pola untuk Radar AI.
 * Semua fungsi di sini TIDAK mempunyai kesan sampingan.
 */

import type { AssetSymbol, Candle, Metrics, Timeframe } from '../types/market';
import type { Alert, AlertPriority, AlertType } from '../types/radar';

/** Bundarkan ke n tempat perpuluhan */
const round = (value: number, dp: number): number => {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
};

/** Ambil siri harga penutup (close) */
const closesOf = (candles: Candle[]): number[] => candles.map((c) => c.close);

/**
 * Relative Strength Index (Wilder smoothing).
 * Return nilai 0..100. Kalau data tak cukup, return 50 (neutral).
 */
export function calculateRSI(candles: Candle[], period = 14): number {
  const closes = closesOf(candles);
  if (closes.length < period + 1) return 50;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
  }

  // Harga mendatar (tiada naik/turun) → RSI neutral
  if (avgGain === 0 && avgLoss === 0) return 50;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/**
 * Exponential Moving Average.
 * Return array sepanjang `values`; indeks sebelum cukup data = NaN (seed guna SMA).
 */
export function calculateEMA(values: number[], period: number): number[] {
  const out: number[] = new Array<number>(values.length).fill(NaN);
  if (period <= 0 || values.length < period) return out;

  const k = 2 / (period + 1);

  let seed = 0;
  for (let i = 0; i < period; i++) seed += values[i];
  let prev = seed / period;
  out[period - 1] = prev;

  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }

  return out;
}

/** Keputusan MACD: nilai garis MACD, garis signal, dan histogram */
export interface MACDResult {
  macd: number;
  signal: number;
  histogram: number;
}

/**
 * MACD (fast EMA − slow EMA) + garis signal (EMA bagi MACD).
 * Return nilai terakhir. Kalau data tak cukup, return semua 0.
 */
export function calculateMACD(candles: Candle[], fast = 12, slow = 26, signal = 9): MACDResult {
  const closes = closesOf(candles);
  if (closes.length < slow + signal) return { macd: 0, signal: 0, histogram: 0 };

  const emaFast = calculateEMA(closes, fast);
  const emaSlow = calculateEMA(closes, slow);

  const macdSeries: number[] = closes.map((_, i) =>
    Number.isNaN(emaFast[i]) || Number.isNaN(emaSlow[i]) ? NaN : emaFast[i] - emaSlow[i],
  );

  const validMacd = macdSeries.filter((v) => !Number.isNaN(v));
  if (validMacd.length < signal) return { macd: 0, signal: 0, histogram: 0 };

  const signalSeries = calculateEMA(validMacd, signal);
  const macd = validMacd[validMacd.length - 1];
  const signalValue = signalSeries[signalSeries.length - 1];

  return {
    macd,
    signal: signalValue,
    histogram: macd - signalValue,
  };
}

/**
 * Simple Moving Average bagi harga penutup.
 * Kalau data kurang dari period, guna semua yang ada.
 */
export function calculateSMA(candles: Candle[], period: number): number {
  const closes = closesOf(candles);
  if (closes.length === 0) return 0;
  const n = Math.min(period, closes.length);
  let sum = 0;
  for (let i = closes.length - n; i < closes.length; i++) sum += closes[i];
  return sum / n;
}

/** Purata volume bagi `period` candle terakhir */
export function averageVolume(candles: Candle[], period = 20): number {
  if (candles.length === 0) return 0;
  const n = Math.min(period, candles.length);
  let sum = 0;
  for (let i = candles.length - n; i < candles.length; i++) {
    sum += candles[i].volume ?? 0;
  }
  return sum / n;
}

/** Gabungkan semua penunjuk menjadi satu objek Metrics */
export function buildMetrics(candles: Candle[]): Metrics {
  const macdResult = calculateMACD(candles);
  return {
    rsi: calculateRSI(candles, 14),
    macd: macdResult.macd,
    macdSignal: macdResult.signal,
    ma20: calculateSMA(candles, 20),
    ma50: calculateSMA(candles, 50),
    volume: averageVolume(candles, 20),
  };
}

/** Bilangan candle untuk mengesan breakout/breakdown */
const BREAKOUT_LOOKBACK = 20;

/** Gandaan volume untuk dianggap "spike" */
const VOLUME_SPIKE_MULTIPLIER = 2;

/** Buat objek Alert lengkap */
function makeAlert(
  type: AlertType,
  priority: AlertPriority,
  symbol: AssetSymbol,
  timeframe: Timeframe,
  price: number,
  context: Record<string, number>,
  now: number,
): Alert {
  return {
    id: `${symbol}-${type}-${now}`,
    type,
    symbol,
    timeframe,
    priority,
    price,
    context,
    createdAt: Math.floor(now / 1000),
    acknowledged: false,
    discussedInChat: false,
  };
}

/**
 * Kesan pola teknikal berdasarkan metrics semasa & sebelumnya.
 * Fungsi pure — tiada kesan sampingan.
 */
export function detectPatterns(
  candles: Candle[],
  current: Metrics,
  previous: Metrics | null,
  symbol: AssetSymbol,
  timeframe: Timeframe,
  now: number = Date.now(),
): Alert[] {
  const alerts: Alert[] = [];
  if (candles.length === 0) return alerts;

  const last = candles[candles.length - 1];
  const price = last.close;

  // 1) RSI overbought / oversold
  if (current.rsi > 70) {
    const value = round(current.rsi, 1);
    alerts.push(
      makeAlert('rsi_overbought', 'medium', symbol, timeframe, price,
        { value, rsi: value, price }, now),
    );
  } else if (current.rsi < 30) {
    const value = round(current.rsi, 1);
    alerts.push(
      makeAlert('rsi_oversold', 'medium', symbol, timeframe, price,
        { value, rsi: value, price }, now),
    );
  }

  // 2) MACD cross (perlu data sebelumnya)
  if (previous) {
    const prevDiff = previous.macd - previous.macdSignal;
    const curDiff = current.macd - current.macdSignal;

    if (prevDiff <= 0 && curDiff > 0) {
      const value = round(curDiff, 2);
      alerts.push(
        makeAlert('macd_cross_up', 'medium', symbol, timeframe, price,
          { value, macd: round(current.macd, 2), price }, now),
      );
    } else if (prevDiff >= 0 && curDiff < 0) {
      const value = round(Math.abs(curDiff), 2);
      alerts.push(
        makeAlert('macd_cross_down', 'medium', symbol, timeframe, price,
          { value, macd: round(current.macd, 2), price }, now),
      );
    }

    // 3) Golden / Death cross (MA20 vs MA50)
    const prevSpread = previous.ma20 - previous.ma50;
    const curSpread = current.ma20 - current.ma50;

    if (prevSpread <= 0 && curSpread > 0) {
      alerts.push(
        makeAlert('golden_cross', 'critical', symbol, timeframe, price,
          { value: round(price, 2), ma20: round(current.ma20, 2), ma50: round(current.ma50, 2), price }, now),
      );
    } else if (prevSpread >= 0 && curSpread < 0) {
      alerts.push(
        makeAlert('death_cross', 'critical', symbol, timeframe, price,
          { value: round(price, 2), ma20: round(current.ma20, 2), ma50: round(current.ma50, 2), price }, now),
      );
    }
  }

  // 4) Volume spike
  const avgVol = averageVolume(candles, 20);
  const lastVol = last.volume ?? 0;
  if (avgVol > 0 && lastVol > VOLUME_SPIKE_MULTIPLIER * avgVol) {
    const ratio = round(lastVol / avgVol, 2);
    alerts.push(
      makeAlert('volume_spike', 'low', symbol, timeframe, price,
        { value: ratio, volume: lastVol, avgVolume: round(avgVol, 2), price }, now),
    );
  }

  // 5) Breakout / breakdown berbanding window sebelumnya
  if (candles.length > BREAKOUT_LOOKBACK) {
    const window = candles.slice(candles.length - 1 - BREAKOUT_LOOKBACK, candles.length - 1);
    const highest = Math.max(...window.map((c) => c.high));
    const lowest = Math.min(...window.map((c) => c.low));

    if (price > highest) {
      alerts.push(
        makeAlert('breakout', 'high', symbol, timeframe, price,
          { value: round(price, 2), resistance: round(highest, 2), price }, now),
      );
    } else if (price < lowest) {
      alerts.push(
        makeAlert('breakdown', 'high', symbol, timeframe, price,
          { value: round(price, 2), support: round(lowest, 2), price }, now),
      );
    }
  }

  return alerts;
}
