/**
 * Pengiraan sinyal AI (BUY/SELL/NEUTRAL) daripada metrik LIVE.
 * Fungsi pure — tiada kesan sampingan.
 *
 * Logik skor (-100..100):
 * - RSI < 30  → tekanan beli (+), RSI > 70 → tekanan jual (−)
 * - MACD cross up → +25, cross down → −25 (kalau tiada cross, guna histogram kecil)
 * - MA20 > MA50 → bias bullish (+20), sebaliknya −20
 */

import type { Candle, Sentiment, SignalDirection } from '../types/market';
import { buildMetrics } from './indicators';

export interface DerivedSignal {
  direction: SignalDirection;
  confidence: number; // 0..1
  score: number;      // -100..100
  sentiment: Sentiment;
}

/** Kira sinyal dari siri candle */
export function deriveSignal(candles: Candle[]): DerivedSignal {
  const current = buildMetrics(candles);
  const previous = candles.length > 1 ? buildMetrics(candles.slice(0, -1)) : null;

  let score = 0;

  // 1) RSI
  if (current.rsi <= 30) {
    score += 30; // oversold → potensi beli
  } else if (current.rsi >= 70) {
    score -= 30; // overbought → potensi jual
  } else {
    score += (50 - current.rsi) * 0.5; // −10..+10
  }

  // 2) MACD
  const hist = current.macd - current.macdSignal;
  if (previous) {
    const prevHist = previous.macd - previous.macdSignal;
    if (prevHist <= 0 && hist > 0) score += 25; // cross up
    else if (prevHist >= 0 && hist < 0) score -= 25; // cross down
    else score += hist > 0 ? 10 : hist < 0 ? -10 : 0;
  } else {
    score += hist > 0 ? 10 : hist < 0 ? -10 : 0;
  }

  // 3) MA20 vs MA50
  score += current.ma20 > current.ma50 ? 20 : -20;

  score = Math.max(-100, Math.min(100, Math.round(score)));

  const direction: SignalDirection = score > 20 ? 'BUY' : score < -20 ? 'SELL' : 'NEUTRAL';
  const sentiment: Sentiment = score > 30 ? 'bullish' : score < -30 ? 'bearish' : 'neutral';
  const confidence = Math.min(0.95, Math.max(0.4, 0.45 + Math.abs(score) / 200));

  return { direction, confidence: Math.round(confidence * 100) / 100, score, sentiment };
}
