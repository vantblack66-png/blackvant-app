/**
 * Service Forex — Twelve Data (8 pasangan major).
 *
 * Binance TIDAK menyediakan pasangan Forex, jadi EURUSD/GBPUSD/USDJPY/AUDUSD/
 * USDCAD/USDCHF/NZDUSD/GBPJPY diambil dari Twelve Data.
 *
 * Seni bina:
 *   browser → /api/forex/*  (Cloudflare Pages Function / Vite dev proxy)
 *            → api.twelvedata.com
 *
 * API key TIDAK pernah masuk bundle browser: proxy pelayan menambah `apikey`.
 * Untuk production set `TWELVE_DATA_API_KEY` pada Pages project; untuk dev
 * set dalam `.env` (tanpa prefix VITE_) dan Vite proxy akan menghantar.
 *
 * Output ditukar kepada `Candle` yang SAMA seperti Binance:
 *   { time (saat Unix), open, high, low, close }  — volume tiada untuk Forex.
 *
 * Pelan percuma Twelve Data = 8 kredit/minit, 1 kredit setiap simbol.
 * Service ini mengehadkan kredit (rolling 60s), menyusun permintaan, dan
 * cache supaya 8 pasangan tidak menyebabkan 429.
 */

import type { AssetSymbol, Candle, ForexSymbol, Timeframe } from '../types/market';
import {
  FOREX_SYMBOLS,
  isForexSymbol,
  SYMBOL_TO_TWELVE_DATA,
  TIMEFRAME_TO_TWELVE_DATA,
} from '../types/market';

/** Laluan proxy lalai (same-origin). Boleh ganti dengan Worker lain melalui env. */
const DEFAULT_BASE_PATH = '/api/forex';

/** Timeout setiap permintaan (ms) */
const REQUEST_TIMEOUT_MS = 15_000;

/** TTL cache */
const CANDLE_TTL_MS = 60_000;
const PRICE_TTL_MS = 30_000;
const BATCH_PRICE_TTL_MS = 60_000;

/** Had kredit Twelve Data (pelan Basic = 8/minit). Naik taraf → naikkan env. */
const DEFAULT_CREDIT_LIMIT = 8;
const CREDIT_WINDOW_MS = 60_000;

/** Jarak minimum antara dua permintaan HTTP (elak burst) */
const MIN_REQUEST_GAP_MS = 1_000;

/** Saiz candle */
const DEFAULT_OUTPUT_SIZE = 500;
const MAX_OUTPUT_SIZE = 5_000;

/** Origin untuk membina URL mutlak di luar browser (ujian/SSR). */
const FALLBACK_ORIGIN = 'http://localhost';

/** Kod ralat yang boleh diendahkan oleh UI */
export type ForexErrorCode =
  | 'invalid_symbol'
  | 'not_configured'
  | 'unauthorized'
  | 'rate_limited'
  | 'credit_limit_exceeded'
  | 'invalid_response'
  | 'network'
  | 'http_error';

/** Ralat service Forex */
export class ForexDataError extends Error {
  code: ForexErrorCode;
  status: number;
  cause?: unknown;

  constructor(code: ForexErrorCode, message: string, status = 0, cause?: unknown) {
    super(message);
    this.name = 'ForexDataError';
    this.code = code;
    this.status = status;
    this.cause = cause;
  }
}

// ── Konfigurasi ─────────────────────────────────────────────────────────────

function baseUrl(): string {
  const configured = String(import.meta.env.VITE_FOREX_API_URL ?? '').trim();
  return (configured || DEFAULT_BASE_PATH).replace(/\/+$/, '');
}

function creditLimit(): number {
  const raw = Number(import.meta.env.VITE_FOREX_CREDIT_LIMIT);
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : DEFAULT_CREDIT_LIMIT;
}

function origin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return FALLBACK_ORIGIN;
}

/** Pasangan Twelve Data untuk simbol platform (undefined jika bukan Forex). */
export function twelveDataSymbolFor(symbol: AssetSymbol): string | undefined {
  return isForexSymbol(symbol) ? SYMBOL_TO_TWELVE_DATA[symbol] : undefined;
}

// ── Penjadual kredit ────────────────────────────────────────────────────────

interface CreditEntry {
  at: number;
  cost: number;
}

const creditLedger: CreditEntry[] = [];
let gate: Promise<void> = Promise.resolve();
let lastRequestAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Tempah `cost` kredit sebelum permintaan. Menyusun permintaan secara bersiri:
 *  - rolling 60s tidak melebihi had pelan
 *  - jarak minimum 1s antara permintaan
 */
async function reserveCredits(cost: number): Promise<void> {
  const limit = creditLimit();
  if (cost > limit) {
    throw new ForexDataError(
      'credit_limit_exceeded',
      `Permintaan ini perlukan ${cost} kredit, had semasa ${limit}/minit.`,
      429,
    );
  }

  const run = gate.then(async () => {
    for (;;) {
      const now = Date.now();
      while (creditLedger.length > 0 && now - creditLedger[0].at >= CREDIT_WINDOW_MS) {
        creditLedger.shift();
      }

      const used = creditLedger.reduce((sum, entry) => sum + entry.cost, 0);
      const gapWait = Math.max(0, lastRequestAt + MIN_REQUEST_GAP_MS - now);

      if (used + cost <= limit && gapWait === 0) {
        const at = Date.now();
        creditLedger.push({ at, cost });
        lastRequestAt = at;
        return;
      }

      const creditWait =
        used + cost > limit && creditLedger.length > 0
          ? CREDIT_WINDOW_MS - (Date.now() - creditLedger[0].at)
          : 0;

      await sleep(Math.max(gapWait, creditWait, 250));
    }
  });

  // Ralat satu permintaan tidak boleh menyekat baris giliran seterusnya.
  gate = run.catch(() => undefined);
  return run;
}

// ── HTTP ────────────────────────────────────────────────────────────────────

function readApiError(data: unknown, status: number): ForexDataError | null {
  const payload =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;

  const localError = String(payload?.error ?? '');
  const apiStatus = String(payload?.status ?? '');
  const message = String(payload?.message ?? '');

  if (localError === 'forex_not_configured') {
    return new ForexDataError(
      'not_configured',
      message || 'TWELVE_DATA_API_KEY belum diset pada pelayan.',
      503,
    );
  }

  const failed = Boolean(localError) || apiStatus === 'error' || status >= 400;
  if (!failed) return null;

  const code = Number(payload?.code ?? status);

  if (code === 429 || status === 429) {
    return new ForexDataError(
      'rate_limited',
      message || 'Had kredit Twelve Data dicapai. Cuba lagi sebentar.',
      429,
    );
  }

  if (code === 401 || code === 403 || status === 401 || status === 403) {
    return new ForexDataError('unauthorized', 'API key Twelve Data tidak sah atau tiada.', 401);
  }

  if (code === 404 || status === 404) {
    return new ForexDataError('invalid_symbol', message || 'Simbol tidak dijumpai di Twelve Data.', 404);
  }

  return new ForexDataError('http_error', message || `HTTP ${status}`, status || 502);
}

async function request(
  endpoint: 'time_series' | 'price',
  params: Record<string, string>,
  cost: number,
): Promise<unknown> {
  await reserveCredits(cost);

  const url = new URL(`${baseUrl()}/${endpoint}`, origin());
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new ForexDataError('invalid_response', 'Respons Twelve Data bukan JSON.', res.status);
      }
    }

    const apiError = readApiError(data, res.status);
    if (apiError) throw apiError;
    return data;
  } catch (err) {
    if (err instanceof ForexDataError) throw err;
    if ((err as Error)?.name === 'AbortError') {
      throw new ForexDataError('network', 'Twelve Data tidak menjawab dalam 15 saat.', 504);
    }
    throw new ForexDataError('network', 'Tidak dapat menghubungi Twelve Data.', 0, err);
  } finally {
    clearTimeout(timer);
  }
}

// ── Parser ──────────────────────────────────────────────────────────────────

function toPositiveNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Tukar `datetime` Twelve Data → Unix saat (UTC).
 * Intraday: "2026-10-22 13:00:00"; harian: "2026-10-22".
 */
export function parseTwelveDataDatetime(value: unknown): number | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const ms = Date.parse(`${raw}T00:00:00Z`);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }

  const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`;
  const ms = Date.parse(zoned);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

/**
 * Tukar respons `time_series` → `Candle[]` (sama seperti Binance: saat, menaik).
 * Bar yang tidak sah / tiada harga dibuang. Volume tiada untuk Forex.
 */
export function parseTwelveDataCandles(payload: unknown): Candle[] {
  const values = (payload as { values?: unknown } | null)?.values;
  if (!Array.isArray(values)) return [];

  const byTime = new Map<number, Candle>();

  for (const row of values) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;

    const time = parseTwelveDataDatetime(item.datetime);
    const open = toPositiveNumber(item.open);
    const high = toPositiveNumber(item.high);
    const low = toPositiveNumber(item.low);
    const close = toPositiveNumber(item.close);

    if (time === null || open === null || high === null || low === null || close === null) continue;
    if (high < low) continue;

    // Masa sama → guna bar terbaharu (elak siri pendua pada chart).
    byTime.set(time, { time, open, high, low, close });
  }

  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

/**
 * Tukar respons `price` → peta simbol Twelve Data → harga.
 * Menyokong satu simbol (`{price}`) dan berbilang simbol (`{"EUR/USD":{price}}`).
 */
export function parseTwelveDataPrices(
  payload: unknown,
  pairs: readonly string[],
): Record<string, number> {
  const prices: Record<string, number> = {};
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return prices;

  const obj = payload as Record<string, unknown>;

  if (typeof obj.price !== 'undefined' || typeof obj.close !== 'undefined') {
    const price = toPositiveNumber(obj.price ?? obj.close);
    if (price !== null && pairs[0]) prices[pairs[0]] = price;
    return prices;
  }

  for (const pair of pairs) {
    const entry = obj[pair];
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const price = toPositiveNumber(row.price ?? row.close);
    if (price !== null) prices[pair] = price;
  }

  return prices;
}

// ── Cache ───────────────────────────────────────────────────────────────────

interface CandleCacheEntry {
  at: number;
  candles: Candle[];
}

interface PriceCacheEntry {
  at: number;
  price: number;
}

const candleCache = new Map<string, CandleCacheEntry>();
const priceCache = new Map<ForexSymbol, PriceCacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

/** Kosongkan cache (ujian / refresh manual). */
export function clearForexCache(): void {
  candleCache.clear();
  priceCache.clear();
  inflight.clear();
  creditLedger.length = 0;
  lastRequestAt = 0;
}

// ── API awam ────────────────────────────────────────────────────────────────

export interface ForexCandleOptions {
  /** Bilangan candle (1–5000), lalai 500 */
  outputSize?: number;
  /** Abaikan cache */
  force?: boolean;
}

function clampOutputSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_OUTPUT_SIZE;
  return Math.min(MAX_OUTPUT_SIZE, Math.max(1, Math.floor(value)));
}

/**
 * Ambil candle OHLC Forex dan tukar kepada format `Candle` Binance.
 *
 * @example
 *   const candles = await fetchForexCandles('EURUSD', '1h');
 *   useMarketStore.getState().setCandles('EURUSD', candles);
 */
export async function fetchForexCandles(
  symbol: AssetSymbol,
  timeframe: Timeframe,
  options: ForexCandleOptions = {},
): Promise<Candle[]> {
  if (!isForexSymbol(symbol)) {
    throw new ForexDataError('invalid_symbol', `${symbol} bukan pasangan Forex yang disokong.`, 400);
  }

  const outputSize = clampOutputSize(options.outputSize ?? DEFAULT_OUTPUT_SIZE);
  const key = `candles:${symbol}:${timeframe}:${outputSize}`;

  const cached = candleCache.get(key);
  if (!options.force && cached && Date.now() - cached.at < CANDLE_TTL_MS) {
    return cached.candles;
  }

  const pending = inflight.get(key);
  if (pending) return pending as Promise<Candle[]>;

  const task = (async () => {
    console.log(`[Forex] Twelve Data candle ${symbol} ${timeframe} (${outputSize})`);

    const payload = await request(
      'time_series',
      {
        symbol: SYMBOL_TO_TWELVE_DATA[symbol],
        interval: TIMEFRAME_TO_TWELVE_DATA[timeframe],
        outputsize: String(outputSize),
        order: 'ASC',
        timezone: 'UTC',
      },
      1,
    );

    const candles = parseTwelveDataCandles(payload);
    if (candles.length === 0) {
      throw new ForexDataError('invalid_response', `Twelve Data tiada candle untuk ${symbol}.`, 502);
    }

    candleCache.set(key, { at: Date.now(), candles });
    console.log(`[Forex] ${symbol} ${timeframe}: ${candles.length} candle`);
    return candles;
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}

/**
 * Harga live satu pasangan Forex (1 kredit).
 *
 * @example
 *   const price = await fetchForexPrice('EURUSD');
 */
export async function fetchForexPrice(
  symbol: AssetSymbol,
  options: { force?: boolean } = {},
): Promise<number> {
  if (!isForexSymbol(symbol)) {
    throw new ForexDataError('invalid_symbol', `${symbol} bukan pasangan Forex yang disokong.`, 400);
  }

  const cached = priceCache.get(symbol);
  if (!options.force && cached && Date.now() - cached.at < PRICE_TTL_MS) {
    return cached.price;
  }

  const key = `price:${symbol}`;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<number>;

  const pair = SYMBOL_TO_TWELVE_DATA[symbol];

  const task = (async () => {
    const payload = await request('price', { symbol: pair }, 1);
    const prices = parseTwelveDataPrices(payload, [pair]);
    const price = prices[pair];

    if (typeof price !== 'number') {
      throw new ForexDataError('invalid_response', `Harga ${symbol} tidak sah.`, 502);
    }

    priceCache.set(symbol, { at: Date.now(), price });
    return price;
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}

/**
 * Harga live untuk beberapa pasangan dalam SATU permintaan (1 kredit/simbol).
 * Yang masih dalam TTL cache tidak diambil semula.
 *
 * @example
 *   const prices = await fetchForexPrices(); // semua 8 pasangan
 */
export async function fetchForexPrices(
  symbols: readonly AssetSymbol[] = FOREX_SYMBOLS,
): Promise<Partial<Record<ForexSymbol, number>>> {
  const requested = symbols.filter(isForexSymbol);
  const result: Partial<Record<ForexSymbol, number>> = {};
  if (requested.length === 0) return result;

  const now = Date.now();
  const missing = requested.filter((symbol) => {
    const cached = priceCache.get(symbol);
    if (cached && now - cached.at < BATCH_PRICE_TTL_MS) {
      result[symbol] = cached.price;
      return false;
    }
    return true;
  });

  if (missing.length === 0) return result;

  const pairs = missing.map((symbol) => SYMBOL_TO_TWELVE_DATA[symbol]);
  const payload = await request('price', { symbol: pairs.join(',') }, pairs.length);
  const prices = parseTwelveDataPrices(payload, pairs);

  for (const symbol of missing) {
    const pair = SYMBOL_TO_TWELVE_DATA[symbol];
    const price = prices[pair];
    if (typeof price !== 'number') continue;
    priceCache.set(symbol, { at: Date.now(), price });
    result[symbol] = price;
  }

  return result;
}
