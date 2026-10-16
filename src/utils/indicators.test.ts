/**
 * Ujian unit untuk penunjuk teknikal & pengesan pola Radar AI (vitest).
 */

import { describe, it, expect } from 'vitest';
import type { Candle, Metrics } from '../types/market';
import { calculateRSI, detectPatterns, buildMetrics } from './indicators';

/** Bina candle ringkas dari senarai harga penutup (high/low = close) */
function makeCandles(closes: number[], volume = 100): Candle[] {
  const base = 1_600_000_000;
  return closes.map((c, i) => ({
    time: base + i * 60,
    open: c,
    high: c,
    low: c,
    close: c,
    volume,
  }));
}

/** Metrics neutral (tiada pola) */
const neutral: Metrics = {
  rsi: 50,
  macd: 0,
  macdSignal: 0,
  ma20: 0,
  ma50: 0,
  volume: 0,
};

describe('calculateRSI', () => {
  it('memberi RSI tinggi untuk siri harga yang naik', () => {
    const closes = Array.from({ length: 40 }, (_, i) => 100 + i);
    const rsi = calculateRSI(makeCandles(closes), 14);
    expect(rsi).toBeGreaterThan(70);
  });

  it('memberi RSI rendah untuk siri harga yang turun', () => {
    const closes = Array.from({ length: 40 }, (_, i) => 200 - i);
    const rsi = calculateRSI(makeCandles(closes), 14);
    expect(rsi).toBeLessThan(30);
  });

  it('memulangkan 50 kalau data tidak cukup', () => {
    const rsi = calculateRSI(makeCandles([100, 101, 102]), 14);
    expect(rsi).toBe(50);
  });
});

describe('detectPatterns', () => {
  it('mengesan MACD cross up', () => {
    const candles = makeCandles(Array.from({ length: 25 }, () => 100));
    const previous: Metrics = { ...neutral, macd: 0.2, macdSignal: 0.5 };
    const current: Metrics = { ...neutral, macd: 1.0, macdSignal: 0.5 };

    const alerts = detectPatterns(candles, current, previous, 'BTCUSD', '1h', 0);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].type).toBe('macd_cross_up');
    expect(alerts[0].symbol).toBe('BTCUSD');
  });

  it('mengesan breakout', () => {
    // 24 candle mendatar pada 100, candle terakhir melonjak ke 130
    const closes = [...Array.from({ length: 24 }, () => 100), 130];
    const candles = makeCandles(closes);

    const alerts = detectPatterns(candles, neutral, null, 'XAUUSD', '1h', 0);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].type).toBe('breakout');
    expect(alerts[0].priority).toBe('high');
  });

  it('tidak keluarkan alert kalau tiada pola', () => {
    const candles = makeCandles(Array.from({ length: 25 }, () => 100));
    const alerts = detectPatterns(candles, neutral, neutral, 'ETHUSD', '1h', 0);
    expect(alerts).toHaveLength(0);
  });
});

describe('buildMetrics — bukti formula (anti salah simbol / tak normalize)', () => {
  it('siri harga MENDATAR → MA20=MA50=100, MACD≈0, RSI=50', () => {
    const candles = makeCandles(Array.from({ length: 60 }, () => 100));
    const m = buildMetrics(candles);

    expect(m.ma20).toBeCloseTo(100, 6);
    expect(m.ma50).toBeCloseTo(100, 6);
    expect(Math.abs(m.macd)).toBeLessThan(1e-6);
    expect(Math.abs(m.macdSignal)).toBeLessThan(1e-6);
    expect(m.rsi).toBe(50);
  });

  it('siri MENAIK linear → MA20 = purata 20 close terakhir (boleh kira tangan)', () => {
    const closes = Array.from({ length: 60 }, (_, i) => 100 + i); // 100..159
    const m = buildMetrics(makeCandles(closes));

    // Purata 140..159 = 149.5
    expect(m.ma20).toBeCloseTo(149.5, 6);
    expect(m.ma50).toBeCloseTo(134.5, 6);
    expect(m.macd).toBeGreaterThan(0);
    expect(m.rsi).toBeGreaterThan(70);
  });

  it('MA20 MESTI dalam julat harga 20 candle terakhir (gaya BTC ~45,000)', () => {
    const closes = Array.from({ length: 500 }, (_, i) => 45000 + 500 * Math.sin(i / 10));
    const m = buildMetrics(makeCandles(closes));

    const last20 = closes.slice(-20);
    const min = Math.min(...last20);
    const max = Math.max(...last20);

    expect(m.ma20).toBeGreaterThanOrEqual(min);
    expect(m.ma20).toBeLessThanOrEqual(max);
  });

  it('magnitud MACD terbatas dalam julat harga (bukan nilai melampau)', () => {
    const closes = Array.from(
      { length: 500 },
      (_, i) => 45000 + 500 * Math.sin(i / 10) + 50 * Math.sin(i / 3),
    );
    const m = buildMetrics(makeCandles(closes));

    const range = Math.max(...closes) - Math.min(...closes);
    // MACD = EMA12 − EMA26, jadi tak mungkin melebihi julat harga
    expect(Math.abs(m.macd)).toBeLessThanOrEqual(range);
    expect(m.ma20).toBeGreaterThan(Math.min(...closes));
    expect(m.ma20).toBeLessThan(Math.max(...closes));
  });
});
