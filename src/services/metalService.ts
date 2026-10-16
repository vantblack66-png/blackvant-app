/**
 * Service logam (perak) daripada sumber percuma TANPA kunci API.
 *
 * Kenapa hanya perak?
 * - Emas (XAUUSD) sudah live melalui Binance PAXG/USDT (candle + WebSocket).
 * - Binance tiada pasangan perak, jadi XAGUSD guna sumber spot di sini.
 *
 * Sumber disemak berfungsi:
 * - gold-api.com  → /price/XAG (spot, percuma, tanpa kunci)
 * - metals.live   → sandaran (kadang tidak tersedia)
 */

import type { AssetSymbol, Candle, Timeframe } from '../types/market';

/** Timeout setiap permintaan (ms) */
const REQUEST_TIMEOUT_MS = 10000;

/** Bilangan candle sejarah untuk siri berlabuh */
const ANCHORED_CANDLE_COUNT = 500;

/** Volatiliti ~0.15% setiap candle (realistik) */
const VOLATILITY_RATIO = 0.0015;

/** Saat bagi setiap timeframe */
export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
};

/** Hasil harga spot logam */
export interface MetalSpot {
  symbol: AssetSymbol;
  price: number;
  source: string;
  at: number;
}

/** fetch dengan timeout */
async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url);
  } finally {
    clearTimeout(timer);
  }
}

/** Kod logam untuk sumber spot */
const METAL_CODE: Partial<Record<AssetSymbol, string>> = {
  XAUUSD: 'XAU',
  XAGUSD: 'XAG',
};

/**
 * Ambil harga spot logam. Cuba beberapa sumber berturut-turut.
 * Return null kalau semua gagal.
 */
export async function fetchMetalSpot(symbol: AssetSymbol): Promise<MetalSpot | null> {
  const code = METAL_CODE[symbol];
  if (!code) return null;

  // Sumber 1: gold-api.com (percuma, tanpa kunci)
  try {
    const res = await fetchWithTimeout(`https://api.gold-api.com/price/${code}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { price?: number };
    if (!data.price || !Number.isFinite(data.price)) throw new Error('harga tidak sah');
    console.log(`[Metal] ${symbol} spot = ${data.price} (gold-api.com)`);
    return { symbol, price: data.price, source: 'gold-api.com', at: Math.floor(Date.now() / 1000) };
  } catch (err) {
    console.warn('[Metal] gold-api.com gagal:', err);
  }

  // Sumber 2: metals.live (sandaran)
  try {
    const res = await fetchWithTimeout('https://api.metals.live/v1/spot');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<Record<string, number>>;
    const price = data?.[0]?.[code.toLowerCase()];
    if (!price || !Number.isFinite(price)) throw new Error('harga tidak sah');
    console.log(`[Metal] ${symbol} spot = ${price} (metals.live)`);
    return { symbol, price, source: 'metals.live', at: Math.floor(Date.now() / 1000) };
  } catch (err) {
    console.warn('[Metal] metals.live gagal:', err);
  }

  return null;
}

/**
 * Bina siri candle "berlabuh": sejarah sintetik yang BERAKHIR tepat pada harga spot sebenar.
 * Ini memberi chart + metrik satu siri yang munasabah, dengan harga terkini sebenar.
 */
export function buildAnchoredCandles(
  basePrice: number,
  timeframe: Timeframe,
  count: number = ANCHORED_CANDLE_COUNT,
): Candle[] {
  const step = TIMEFRAME_SECONDS[timeframe] ?? 3600;
  const now = Math.floor(Date.now() / 1000);
  const lastTime = Math.floor(now / step) * step;
  const volatility = basePrice * VOLATILITY_RATIO;

  // Random walk ke hadapan
  const closes: number[] = [];
  let price = basePrice;
  for (let i = 0; i < count; i++) {
    price += (Math.random() - 0.5) * 2 * volatility;
    closes.push(price);
  }

  // Offset supaya candle TERAKHIR = harga spot sebenar
  const offset = basePrice - closes[count - 1];

  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const open = (i === 0 ? closes[0] : closes[i - 1]) + offset;
    const close = closes[i] + offset;
    const high = Math.max(open, close) + Math.random() * volatility;
    const low = Math.min(open, close) - Math.random() * volatility;

    candles.push({
      time: lastTime - (count - 1 - i) * step,
      open,
      high,
      low,
      close,
      volume: 500 + Math.random() * 1500,
    });
  }

  return candles;
}
