/**
 * Service Binance untuk data real-time crypto (BTCUSD, ETHUSD)
 * Menggunakan REST (klines sejarah) + WebSocket gabungan (live)
 * Public API — tiada API key diperlukan
 */

import type { AssetSymbol, Candle, Timeframe } from '../types/market';
import { TIMEFRAME_TO_BINANCE, SYMBOL_TO_BINANCE, SYMBOL_TO_FUTURES } from '../types/market';

/** Endpoint REST Binance Spot (dengan fallback mirror) */
const REST_BASE_URLS = [
  'https://api.binance.com',
  'https://data-api.binance.vision',
];

/** Endpoint REST Binance Futures (TradFi commodities) */
const FUTURES_REST_BASE_URLS = [
  'https://fapi.binance.com',
];

/** Endpoint WebSocket gabungan Binance */
const WS_BASE_URL = 'wss://stream.binance.com:9443/stream';

/** Endpoint WebSocket gabungan Binance Futures */
const FUTURES_WS_BASE_URL = 'wss://fstream.binance.com/stream';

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
 * Simbol Binance Futures (lowercase) untuk aset TradFi.
 * Return undefined kalau aset bukan Futures.
 */
export function futuresSymbolFor(symbol: AssetSymbol): string | undefined {
  return SYMBOL_TO_FUTURES[symbol];
}

/** Senarai simbol Binance Futures yang disokong */
export function futuresStreamSymbols(): { asset: AssetSymbol; binance: string }[] {
  return (Object.entries(SYMBOL_TO_FUTURES) as [AssetSymbol, string][])
    .filter(([, binance]) => Boolean(binance))
    .map(([asset, binance]) => ({ asset, binance }));
}

/**
 * URL WebSocket gabungan untuk aset Binance Futures (TradFi).
 * Cth: wss://fstream.binance.com/stream?streams=xptusdt@kline_1h/xpdusdt@kline_1h
 */
export function buildFuturesStreamUrl(timeframe: Timeframe): string | null {
  const interval = TIMEFRAME_TO_BINANCE[timeframe];
  const streams = futuresStreamSymbols()
    .map(({ binance }) => `${binance}@kline_${interval}`)
    .join('/');

  if (!streams) return null;
  return `${FUTURES_WS_BASE_URL}?streams=${streams}`;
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
  const futuresSymbol = futuresSymbolFor(symbol);
  const binanceSymbol = futuresSymbol ?? binanceSymbolFor(symbol);
  if (!binanceSymbol) {
    // Aset tiada di Binance (XAGUSD) — jangan fetch
    return [];
  }

  const isFutures = Boolean(futuresSymbol);
  const bases = isFutures ? FUTURES_REST_BASE_URLS : REST_BASE_URLS;
  const path = isFutures ? '/fapi/v1/klines' : '/api/v3/klines';

  // REST Binance minta symbol HURUF BESAR (cth: XPTUSDT)
  const query = `${path}?symbol=${binanceSymbol.toUpperCase()}&interval=${interval}&limit=${limit}`;

  let lastError: unknown = null;
  for (const base of bases) {
    try {
      console.log(`[Binance${isFutures ? ' Futures' : ''}] REST fetch ${binanceSymbol} ${interval} (${limit} candle)`);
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
  const futuresSymbol = futuresSymbolFor(symbol);
  const binanceSymbol = futuresSymbol ?? binanceSymbolFor(symbol);
  if (!binanceSymbol) return 0;

  const bases = futuresSymbol ? FUTURES_REST_BASE_URLS : REST_BASE_URLS;
  const path = futuresSymbol ? '/fapi/v1/ticker/price' : '/api/v3/ticker/price';
  const query = `${path}?symbol=${binanceSymbol.toUpperCase()}`;
  let lastError: unknown = null;

  for (const base of bases) {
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

/**
 * Harga spot terkini untuk SEMUA simbol Binance Futures dalam satu panggilan.
 * Digunakan sebagai fallback/polling apabila stream kline senyap (pasaran tutup).
 */
export async function fetchFuturesPrices(): Promise<Partial<Record<AssetSymbol, number>>> {
  const res = await fetch(`${FUTURES_REST_BASE_URLS[0]}/fapi/v1/ticker/price`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const raw = (await res.json()) as { symbol: string; price: string }[];
  const byBinance = new Map(
    futuresStreamSymbols().map(({ asset, binance }) => [binance.toUpperCase(), asset]),
  );

  const prices: Partial<Record<AssetSymbol, number>> = {};
  for (const item of raw) {
    const asset = byBinance.get(item.symbol.toUpperCase());
    if (!asset) continue;
    const price = Number(item.price);
    if (price > 0) prices[asset] = price;
  }
  return prices;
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

/** Cache carian simbol Binance → AssetSymbol (spot + futures) */
let symbolLookup: Record<string, AssetSymbol> | null = null;

function getSymbolLookup(): Record<string, AssetSymbol> {
  if (!symbolLookup) {
    symbolLookup = {};
    for (const { asset, binance } of binanceStreamSymbols()) {
      symbolLookup[binance.toUpperCase()] = asset;
    }
    for (const { asset, binance } of futuresStreamSymbols()) {
      symbolLookup[binance.toUpperCase()] = asset;
    }
  }
  return symbolLookup;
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

    // Cari AssetSymbol dari simbol Binance (uppercase) — spot atau futures
    const binanceUpper = payload.data.s?.toUpperCase();
    const asset = binanceUpper ? getSymbolLookup()[binanceUpper] : undefined;
    if (!asset) return null;

    return {
      symbol: asset,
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
