/**
 * Service Binance untuk data real-time crypto (BTCUSD, ETHUSD)
 * Menggunakan REST (klines sejarah) + WebSocket gabungan (live)
 * Public API — tiada API key diperlukan
 */

import type { AssetSymbol, Candle, Timeframe } from '../types/market';
import { TIMEFRAME_TO_BINANCE, SYMBOL_TO_BINANCE } from '../types/market';

/** Endpoint REST Binance (dengan fallback mirror) */
const REST_BASE_URLS = [
  'https://api.binance.com',
  'https://data-api.binance.vision',
];

/** Endpoint WebSocket gabungan Binance */
const WS_BASE_URL = 'wss://stream.binance.com:9443/stream';

/**
 * Dapatkan simbol Binance (lowercase) untuk AssetSymbol tertentu.
 * Return undefined kalau aset tiada di Binance (cth: XAUUSD, XAGUSD).
 */
export function binanceSymbolFor(symbol: AssetSymbol): string | undefined {
  return SYMBOL_TO_BINANCE[symbol];
}

/**
 * Senarai semua simbol Binance yang disokong (untuk stream gabungan).
 */
export function binanceStreamSymbols(): { asset: AssetSymbol; binance: string }[] {
  return (Object.entries(SYMBOL_TO_BINANCE) as [AssetSymbol, string][])
    .filter(([, binance]) => Boolean(binance))
    .map(([asset, binance]) => ({ asset, binance }));
}

/**
 * Bina URL WebSocket gabungan untuk SEMUA simbol Binance pada timeframe tertentu.
 * Cth: wss://stream.binance.com:9443/stream?streams=btcusdt@kline_1m/ethusdt@kline_1m
 */
export function buildStreamUrl(timeframe: Timeframe): string {
  const interval = TIMEFRAME_TO_BINANCE[timeframe];
  const streams = binanceStreamSymbols()
    .map(({ binance }) => `${binance}@kline_${interval}`)
    .join('/');

  return `${WS_BASE_URL}?streams=${streams}`;
}

/**
 * Ambil candle sejarah (klines) dari Binance REST.
 * Response Binance: array of [openTime, open, high, low, close, volume, ...]
 */
export async function fetchKlines(
  symbol: AssetSymbol,
  interval: string,
  limit = 500,
): Promise<Candle[]> {
  const binanceSymbol = binanceSymbolFor(symbol);
  if (!binanceSymbol) {
    // Aset tiada di Binance (XAUUSD/XAGUSD) — jangan fetch
    return [];
  }

  // REST Binance minta symbol HURUF BESAR (cth: BTCUSDT)
  const query = `/api/v3/klines?symbol=${binanceSymbol.toUpperCase()}&interval=${interval}&limit=${limit}`;

  let lastError: unknown = null;
  for (const base of REST_BASE_URLS) {
    try {
      console.log(`[Binance] REST fetch ${binanceSymbol} ${interval} (${limit} candle)`);
      const res = await fetch(`${base}${query}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const raw = (await res.json()) as unknown[][];
      const candles = raw.map((row) => ({
        // openTime dalam milidetik → tukar ke detik
        time: Math.floor(Number(row[0]) / 1000),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[5]),
      }));

      console.log(`[Binance] REST berjaya: ${candles.length} candle untuk ${binanceSymbol}`);
      return candles;
    } catch (err) {
      lastError = err;
      console.warn(`[Binance] REST gagal pada ${base}:`, err);
      // Cuba base URL seterusnya
    }
  }

  console.error('[Binance] REST gagal sepenuhnya:', lastError);
  throw lastError instanceof Error ? lastError : new Error('Binance REST gagal');
}

/**
 * Harga spot terkini dari Binance REST.
 * Digunakan untuk entry/exit simulasi Alpha Vault (nilai tepat).
 */
export async function fetchTickerPrice(symbol: AssetSymbol): Promise<number> {
  const binanceSymbol = binanceSymbolFor(symbol);
  if (!binanceSymbol) return 0;

  const query = `/api/v3/ticker/price?symbol=${binanceSymbol.toUpperCase()}`;
  let lastError: unknown = null;

  for (const base of REST_BASE_URLS) {
    try {
      const res = await fetch(`${base}${query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { price?: string };
      const price = Number(data.price ?? 0);
      if (price > 0) return price;
      throw new Error('Harga tidak sah');
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Binance ticker gagal');
}

/** Bentuk data kline dari mesej WebSocket Binance */interface BinanceKlinePayload {
  stream: string;
  data: {
    e: string;      // event type
    s: string;      // symbol (uppercase, cth: BTCUSDT)
    k: {
      t: number;    // kline start time (ms)
      o: string;    // open
      h: string;    // high
      l: string;    // low
      c: string;    // close
      v: string;    // volume
      x: boolean;   // is this kline closed?
    };
  };
}

/**
 * Parse mesej WebSocket Binance → { symbol, candle }.
 * Return null kalau mesej tidak dikenali.
 */
export function parseKlineMessage(
  raw: string,
): { symbol: AssetSymbol; candle: Candle; closed: boolean } | null {
  try {
    const payload = JSON.parse(raw) as BinanceKlinePayload;
    const k = payload?.data?.k;
    if (!k) return null;

    // Cari AssetSymbol dari simbol Binance (uppercase)
    const binanceUpper = payload.data.s?.toUpperCase();
    const entry = binanceStreamSymbols().find(
      ({ binance }) => binance.toUpperCase() === binanceUpper,
    );
    if (!entry) return null;

    return {
      symbol: entry.asset,
      candle: {
        time: Math.floor(k.t / 1000),
        open: Number(k.o),
        high: Number(k.h),
        low: Number(k.l),
        close: Number(k.c),
        volume: Number(k.v),
      },
      closed: Boolean(k.x),
    };
  } catch (err) {
    console.warn('[Binance] gagal parse mesej:', err);
    return null;
  }
}
