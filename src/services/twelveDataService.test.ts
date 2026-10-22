/**
 * Ujian service Forex (Twelve Data).
 *
 * Fokus: format `Candle` mesti sama seperti Binance (saat Unix, menaik),
 * pemetaan simbol ↔ pasangan, dan pengendalian ralat/proxy.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ForexDataError,
  clearForexCache,
  fetchForexCandles,
  fetchForexPrice,
  fetchForexPrices,
  parseTwelveDataCandles,
  parseTwelveDataDatetime,
  parseTwelveDataPrices,
} from './twelveDataService';

function mockFetch(handler: (url: URL) => { status?: number; body: unknown }) {
  const calls: URL[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    const { status = 200, body } = handler(url);
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

beforeEach(() => {
  clearForexCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('parseTwelveDataDatetime', () => {
  it('menukar datetime intraday (UTC) ke saat Unix', () => {
    const expected = Date.UTC(2026, 9, 22, 13, 0, 0) / 1000;
    expect(parseTwelveDataDatetime('2026-10-22 13:00:00')).toBe(expected);
    expect(parseTwelveDataDatetime('2026-10-22T13:00:00')).toBe(expected);
  });

  it('menukar tarikh harian ke 00:00 UTC', () => {
    expect(parseTwelveDataDatetime('2026-10-22')).toBe(Date.UTC(2026, 9, 22) / 1000);
  });

  it('menolak nilai kosong / tidak sah', () => {
    expect(parseTwelveDataDatetime('')).toBeNull();
    expect(parseTwelveDataDatetime(undefined)).toBeNull();
    expect(parseTwelveDataDatetime('bukan-tarikh')).toBeNull();
  });
});

describe('parseTwelveDataCandles', () => {
  it('menghasilkan Candle menaik, membuang bar tidak sah dan pendua', () => {
    const candles = parseTwelveDataCandles({
      meta: { symbol: 'EUR/USD', interval: '1h' },
      values: [
        { datetime: '2026-10-22 11:00:00', open: '1.1210', high: '1.1220', low: '1.1200', close: '1.1215' },
        { datetime: '2026-10-22 09:00:00', open: '1.1200', high: '1.1230', low: '1.1190', close: '1.1210' },
        // Pendua masa sama — nilai terbaharu menang.
        { datetime: '2026-10-22 11:00:00', open: '1.1210', high: '1.1225', low: '1.1195', close: '1.1222' },
        // Tidak sah: close kosong
        { datetime: '2026-10-22 12:00:00', open: '1.12', high: '1.13', low: '1.11', close: '' },
        // Tidak sah: high < low
        { datetime: '2026-10-22 13:00:00', open: '1.12', high: '1.10', low: '1.11', close: '1.12' },
      ],
      status: 'ok',
    });

    expect(candles).toHaveLength(2);
    expect(candles[0].time).toBe(Date.UTC(2026, 9, 22, 9) / 1000);
    expect(candles[1].time).toBe(Date.UTC(2026, 9, 22, 11) / 1000);
    expect(candles[1].close).toBe(1.1222);
    expect(candles[0]).toEqual({
      time: Date.UTC(2026, 9, 22, 9) / 1000,
      open: 1.12,
      high: 1.123,
      low: 1.119,
      close: 1.121,
    });
    // Forex tiada volume — medan optional tidak diisi.
    expect('volume' in candles[0]).toBe(false);
  });

  it('memulangkan [] untuk respons tanpa values', () => {
    expect(parseTwelveDataCandles({ status: 'error', code: 429 })).toEqual([]);
    expect(parseTwelveDataCandles(null)).toEqual([]);
  });
});

describe('parseTwelveDataPrices', () => {
  it('menyokong respons satu simbol', () => {
    expect(parseTwelveDataPrices({ price: '1.11992' }, ['EUR/USD'])).toEqual({
      'EUR/USD': 1.11992,
    });
  });

  it('menyokong respons berbilang simbol', () => {
    expect(
      parseTwelveDataPrices(
        {
          'EUR/USD': { price: '1.11992' },
          'GBP/USD': { price: '1.33715' },
          'USD/JPY': { code: 404, message: 'not found', status: 'error' },
        },
        ['EUR/USD', 'GBP/USD', 'USD/JPY'],
      ),
    ).toEqual({ 'EUR/USD': 1.11992, 'GBP/USD': 1.33715 });
  });
});

describe('fetchForexCandles', () => {
  it(
    'memanggil proxy /api/forex/time_series dan menukar ke Candle Binance',
    async () => {
      const { calls } = mockFetch(() => ({
        body: {
          meta: { symbol: 'EUR/USD', interval: '1h' },
          values: [
            { datetime: '2026-10-22 09:00:00', open: '1.1200', high: '1.1230', low: '1.1190', close: '1.1210' },
            { datetime: '2026-10-22 10:00:00', open: '1.1210', high: '1.1240', low: '1.1205', close: '1.1235' },
          ],
          status: 'ok',
        },
      }));

      const candles = await fetchForexCandles('EURUSD', '1h', { outputSize: 120 });

      expect(candles).toHaveLength(2);
      expect(candles[0].time).toBe(Date.UTC(2026, 9, 22, 9) / 1000);

      expect(calls).toHaveLength(1);
      expect(calls[0].pathname).toBe('/api/forex/time_series');
      expect(calls[0].searchParams.get('symbol')).toBe('EUR/USD');
      expect(calls[0].searchParams.get('interval')).toBe('1h');
      expect(calls[0].searchParams.get('outputsize')).toBe('120');
      expect(calls[0].searchParams.get('order')).toBe('ASC');
      expect(calls[0].searchParams.get('timezone')).toBe('UTC');
      // API key tidak pernah dihantar dari browser.
      expect(calls[0].searchParams.has('apikey')).toBe(false);
    },
    15_000,
  );

  it('menggunakan cache dalam TTL (tiada permintaan kedua)', async () => {
    const { calls } = mockFetch(() => ({
      body: {
        values: [
          { datetime: '2026-10-22 09:00:00', open: '1.12', high: '1.13', low: '1.11', close: '1.125' },
        ],
        status: 'ok',
      },
    }));

    await fetchForexCandles('GBPUSD', '5m');
    await fetchForexCandles('GBPUSD', '5m');

    expect(calls).toHaveLength(1);
    expect(calls[0].searchParams.get('symbol')).toBe('GBP/USD');
    expect(calls[0].searchParams.get('interval')).toBe('5min');
  });

  it('menolak simbol bukan Forex tanpa memanggil rangkaian', async () => {
    const { calls } = mockFetch(() => ({ body: {} }));

    await expect(fetchForexCandles('BTCUSD', '1h')).rejects.toMatchObject({
      name: 'ForexDataError',
      code: 'invalid_symbol',
    });
    expect(calls).toHaveLength(0);
  });

  it('memetakan 429 kepada ForexDataError rate_limited', async () => {
    mockFetch(() => ({
      status: 429,
      body: { code: 429, message: 'You have run out of API credits', status: 'error' },
    }));

    const err = await fetchForexCandles('USDJPY', '1h').catch((e) => e);
    expect(err).toBeInstanceOf(ForexDataError);
    expect(err.code).toBe('rate_limited');
  });

  it('memetakan forex_not_configured daripada proxy', async () => {
    mockFetch(() => ({
      status: 503,
      body: { error: 'forex_not_configured', message: 'TWELVE_DATA_API_KEY belum diset' },
    }));

    const err = await fetchForexCandles('AUDUSD', '1h').catch((e) => e);
    expect(err).toBeInstanceOf(ForexDataError);
    expect(err.code).toBe('not_configured');
    expect(err.status).toBe(503);
  });
});

describe('harga live', () => {
  it(
    'fetchForexPrice memetakan harga tunggal',
    async () => {
      const { calls } = mockFetch(() => ({ body: { price: '157.28239' } }));

      await expect(fetchForexPrice('USDJPY')).resolves.toBe(157.28239);
      expect(calls[0].pathname).toBe('/api/forex/price');
      expect(calls[0].searchParams.get('symbol')).toBe('USD/JPY');
    },
    15_000,
  );

  it(
    'fetchForexPrices mengambil 8 pasangan dalam satu permintaan',
    async () => {
      const pairs = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'NZD/USD', 'GBP/JPY'];
      const { calls } = mockFetch(() => ({
        body: Object.fromEntries(pairs.map((pair, i) => [pair, { price: String(1 + i) }])),
      }));

      const prices = await fetchForexPrices();

      expect(calls).toHaveLength(1);
      expect(calls[0].pathname).toBe('/api/forex/price');
      expect(calls[0].searchParams.get('symbol')).toBe(pairs.join(','));

      expect(prices).toEqual({
        EURUSD: 1,
        GBPUSD: 2,
        USDJPY: 3,
        AUDUSD: 4,
        USDCAD: 5,
        USDCHF: 6,
        NZDUSD: 7,
        GBPJPY: 8,
      });
    },
    15_000,
  );

  it(
    'cache harga mengelakkan permintaan berulang dalam TTL',
    async () => {
      const { calls } = mockFetch(() => ({ body: { price: '1.12' } }));

      await fetchForexPrice('EURUSD');
      await fetchForexPrice('EURUSD');

      expect(calls).toHaveLength(1);
    },
    15_000,
  );
});
