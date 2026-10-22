import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AssetSymbol, Timeframe, AISignal, Candle, Metrics, PredictionEntry, ConnectionStatus } from '../types/market';

/** Data dummy untuk inisialisasi */
const generateDummyCandles = (count: number, basePrice: number): Candle[] => {
  const now = Math.floor(Date.now() / 1000);
  const candles: Candle[] = [];
  let price = basePrice;
  // Volatiliti realistik ~0.15% per candle (dulu 1% — terlalu ekstrem, buat MACD/MA nampak pelik)
  const volatility = basePrice * 0.0015;

  for (let i = 0; i < count; i++) {
    const time = now - (count - i) * 3600; // 1 jam interval
    const open = price;
    const change = (Math.random() - 0.5) * 2 * volatility;
    const close = open + change;
    const high = Math.max(open, close) + Math.random() * volatility;
    const low = Math.min(open, close) - Math.random() * volatility;

    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume: Math.random() * 1000
    });

    price = close;
  }

  return candles;
};

/** Harga dasar dummy bagi setiap aset (realistik mengikut aset) */
const BASE_PRICES: Record<AssetSymbol, number> = {
  XAUUSD: 1800,
  XAGUSD: 23,
  XPTUSD: 1600,
  XPDUSD: 1100,
  COPPERUSD: 6.5,
  WTIUSD: 99,
  BRENTUSD: 107,
  NATGASUSD: 3.4,
  USDBRLUSD: 5.05,
  EURUSD: 1.12,
  GBPUSD: 1.34,
  USDJPY: 157,
  AUDUSD: 0.7,
  USDCAD: 1.4,
  USDCHF: 0.82,
  NZDUSD: 0.57,
  GBPJPY: 198.5,
  SPYUSD: 768,
  QQQUSD: 720,
  NVDAUSD: 218,
  BTCUSD: 48000,
  ETHUSD: 2600,
  SOLUSD: 100,
  BNBUSD: 300,
  XRPUSD: 0.55,
  ADAUSD: 0.45,
  DOGEUSD: 0.08,
  LINKUSD: 15,
  AVAXUSD: 35,
  DOTUSD: 7,
  TRXUSD: 0.12,
  LTCUSD: 85,
  BCHUSD: 450,
  NEARUSD: 5,
  APTUSD: 9,
  SUIUSD: 2,
  ARBUSD: 0.9,
  OPUSD: 2.2,
  ATOMUSD: 9,
  INJUSD: 25,
  PEPEUSD: 0.00001,
  TONUSD: 4.5,
};

/** Semua simbol aset (42 pasaran: logam, tenaga, forex, indeks, crypto) */
export const ALL_ASSETS: AssetSymbol[] = [
  'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'COPPERUSD',
  'WTIUSD', 'BRENTUSD', 'NATGASUSD',
  'USDBRLUSD',
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY',
  'SPYUSD', 'QQQUSD', 'NVDAUSD',
  'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
  'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
  'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD',
  'PEPEUSD', 'TONUSD',
];

/** Had maksimum candle disimpan bagi setiap aset */
const MAX_CANDLES = 500;

/**
 * Gabungkan candle baharu ke dalam siri sedia ada.
 * - Masa sama → gantikan candle terakhir
 * - Masa lebih baharu → tambah di hujung
 * - Masa lama → abaikan
 * Return null kalau tiada perubahan (elak render tak perlu).
 */
function mergeCandle(prev: Candle[], candle: Candle): Candle[] | null {
  const lastIdx = prev.length - 1;
  let next: Candle[];

  if (lastIdx < 0) {
    next = [candle];
  } else if (prev[lastIdx].time === candle.time) {
    next = [...prev.slice(0, lastIdx), candle];
  } else if (candle.time > prev[lastIdx].time) {
    next = [...prev, candle];
  } else {
    return null;
  }

  if (next.length > MAX_CANDLES) {
    next = next.slice(next.length - MAX_CANDLES);
  }
  return next;
}

const dummyMetrics: Record<AssetSymbol, Metrics> = {
  'XAUUSD': { rsi: 64.2, macd: 2.5, macdSignal: 2.1, ma20: 1812.3, ma50: 1798.7, volume: 1250.5 },
  'XAGUSD': { rsi: 58.7, macd: 0.8, macdSignal: 0.6, ma20: 23.45, ma50: 23.12, volume: 980.2 },
  'XPTUSD': { rsi: 54.0, macd: 1.8, macdSignal: 1.5, ma20: 1610, ma50: 1585, volume: 850 },
  'XPDUSD': { rsi: 51.2, macd: -0.9, macdSignal: -0.6, ma20: 1105, ma50: 1120, volume: 640 },
  'COPPERUSD': { rsi: 59.4, macd: 0.02, macdSignal: 0.015, ma20: 6.5, ma50: 6.35, volume: 12000 },
  'WTIUSD': { rsi: 47.8, macd: -0.4, macdSignal: -0.2, ma20: 99.5, ma50: 101.2, volume: 5400 },
  'BRENTUSD': { rsi: 53.6, macd: 0.3, macdSignal: 0.1, ma20: 107.4, ma50: 106.8, volume: 4800 },
  'NATGASUSD': { rsi: 42.1, macd: -0.01, macdSignal: -0.005, ma20: 3.42, ma50: 3.51, volume: 22000 },
  'USDBRLUSD': { rsi: 49.5, macd: 0.001, macdSignal: 0.0005, ma20: 5.05, ma50: 5.02, volume: 150000 },
  'EURUSD': { rsi: 48.2, macd: -0.0006, macdSignal: -0.0004, ma20: 1.121, ma50: 1.124, volume: 0 },
  'GBPUSD': { rsi: 52.7, macd: 0.0008, macdSignal: 0.0005, ma20: 1.336, ma50: 1.331, volume: 0 },
  'USDJPY': { rsi: 61.4, macd: 0.09, macdSignal: 0.07, ma20: 156.8, ma50: 155.9, volume: 0 },
  'AUDUSD': { rsi: 45.1, macd: -0.0009, macdSignal: -0.0006, ma20: 0.702, ma50: 0.706, volume: 0 },
  'USDCAD': { rsi: 55.9, macd: 0.0012, macdSignal: 0.0009, ma20: 1.401, ma50: 1.397, volume: 0 },
  'USDCHF': { rsi: 43.8, macd: -0.0007, macdSignal: -0.0005, ma20: 0.825, ma50: 0.828, volume: 0 },
  'NZDUSD': { rsi: 47.6, macd: -0.0004, macdSignal: -0.0003, ma20: 0.569, ma50: 0.572, volume: 0 },
  'GBPJPY': { rsi: 58.9, macd: 0.42, macdSignal: 0.35, ma20: 197.8, ma50: 196.4, volume: 0 },
  'SPYUSD': { rsi: 61.2, macd: 1.2, macdSignal: 0.8, ma20: 762, ma50: 750, volume: 8500 },
  'QQQUSD': { rsi: 59.8, macd: 1.5, macdSignal: 1.1, ma20: 715, ma50: 700, volume: 7200 },
  'NVDAUSD': { rsi: 64.1, macd: 2.4, macdSignal: 1.9, ma20: 212, ma50: 205, volume: 45000 },
  'BTCUSD': { rsi: 72.1, macd: 350, macdSignal: 320, ma20: 48500, ma50: 47200, volume: 28500 },
  'ETHUSD': { rsi: 61.8, macd: 85, macdSignal: 80, ma20: 2650, ma50: 2580, volume: 15200 },
  'SOLUSD': { rsi: 55.4, macd: 1.2, macdSignal: 1.0, ma20: 102.4, ma50: 97.8, volume: 52000 },
  'BNBUSD': { rsi: 57.9, macd: 2.6, macdSignal: 2.3, ma20: 303.5, ma50: 291.2, volume: 41000 },
  'XRPUSD': { rsi: 52.3, macd: 0.006, macdSignal: 0.004, ma20: 0.56, ma50: 0.53, volume: 1050000 },
  'ADAUSD': { rsi: 49.1, macd: 0.003, macdSignal: 0.0025, ma20: 0.46, ma50: 0.44, volume: 820000 },
  'DOGEUSD': { rsi: 60.5, macd: 0.0012, macdSignal: 0.0009, ma20: 0.081, ma50: 0.076, volume: 5200000 },
  'LINKUSD': { rsi: 56.3, macd: 0.22, macdSignal: 0.18, ma20: 15.2, ma50: 14.6, volume: 260000 },
  'AVAXUSD': { rsi: 58.4, macd: 0.9, macdSignal: 0.7, ma20: 35.6, ma50: 33.8, volume: 480000 },
  'DOTUSD': { rsi: 52.7, macd: 0.06, macdSignal: 0.04, ma20: 7.1, ma50: 6.9, volume: 620000 },
  'TRXUSD': { rsi: 55.1, macd: 0.004, macdSignal: 0.003, ma20: 0.121, ma50: 0.117, volume: 8200000 },
  'LTCUSD': { rsi: 54.8, macd: 0.8, macdSignal: 0.6, ma20: 86.2, ma50: 83.5, volume: 190000 },
  'BCHUSD': { rsi: 57.2, macd: 3.2, macdSignal: 2.5, ma20: 455, ma50: 440, volume: 95000 },
  'NEARUSD': { rsi: 53.9, macd: 0.08, macdSignal: 0.05, ma20: 5.1, ma50: 4.9, volume: 340000 },
  'APTUSD': { rsi: 50.6, macd: 0.12, macdSignal: 0.09, ma20: 9.2, ma50: 8.9, volume: 280000 },
  'SUIUSD': { rsi: 59.3, macd: 0.05, macdSignal: 0.03, ma20: 2.05, ma50: 1.92, volume: 510000 },
  'ARBUSD': { rsi: 51.4, macd: 0.02, macdSignal: 0.01, ma20: 0.92, ma50: 0.88, volume: 730000 },
  'OPUSD': { rsi: 49.8, macd: 0.03, macdSignal: 0.02, ma20: 2.25, ma50: 2.18, volume: 390000 },
  'ATOMUSD': { rsi: 55.7, macd: 0.1, macdSignal: 0.07, ma20: 9.15, ma50: 8.8, volume: 300000 },
  'INJUSD': { rsi: 61.2, macd: 0.6, macdSignal: 0.45, ma20: 25.4, ma50: 23.8, volume: 210000 },
  'PEPEUSD': { rsi: 57.6, macd: 0.0000003, macdSignal: 0.0000002, ma20: 0.0000102, ma50: 0.0000096, volume: 12500000000 },
  'TONUSD': { rsi: 56.8, macd: 0.05, macdSignal: 0.03, ma20: 4.62, ma50: 4.41, volume: 780000 },
};

const dummyAISignals: Record<AssetSymbol, AISignal> = {
  'XAUUSD': { 
    symbol: 'XAUUSD', 
    direction: 'BUY', 
    confidence: 0.82, 
    score: 75, 
    sentiment: 'bullish',
    summary: 'Strong bullish trend with positive momentum',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'XAGUSD': { 
    symbol: 'XAGUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.65, 
    score: 15, 
    sentiment: 'neutral',
    summary: 'Sideways market with low volatility',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'XPTUSD': { 
    symbol: 'XPTUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.58, 
    score: 12, 
    sentiment: 'neutral',
    summary: 'Industrial metals trading in a narrow range',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'XPDUSD': { 
    symbol: 'XPDUSD', 
    direction: 'SELL', 
    confidence: 0.62, 
    score: -28, 
    sentiment: 'bearish',
    summary: 'Selling pressure below MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'COPPERUSD': { 
    symbol: 'COPPERUSD', 
    direction: 'BUY', 
    confidence: 0.67, 
    score: 36, 
    sentiment: 'bullish',
    summary: 'Strong demand supports the upside',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'WTIUSD': { 
    symbol: 'WTIUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.54, 
    score: -8, 
    sentiment: 'neutral',
    summary: 'Oil prices stable around current levels',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'BRENTUSD': { 
    symbol: 'BRENTUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.56, 
    score: 6, 
    sentiment: 'neutral',
    summary: 'Brent moves sideways awaiting a catalyst',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'NATGASUSD': { 
    symbol: 'NATGASUSD', 
    direction: 'SELL', 
    confidence: 0.6, 
    score: -32, 
    sentiment: 'bearish',
    summary: 'High supply weighs on gas prices',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'USDBRLUSD': { 
    symbol: 'USDBRLUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.52, 
    score: 4, 
    sentiment: 'neutral',
    summary: 'Currency pair trades in a tight range',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'EURUSD': {
    symbol: 'EURUSD', direction: 'NEUTRAL', confidence: 0.55, score: 6, sentiment: 'neutral',
    summary: 'Major pair consolidates ahead of the US session',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'GBPUSD': {
    symbol: 'GBPUSD', direction: 'BUY', confidence: 0.61, score: 26, sentiment: 'bullish',
    summary: 'Sterling holds above MA20 with steady demand',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'USDJPY': {
    symbol: 'USDJPY', direction: 'BUY', confidence: 0.66, score: 38, sentiment: 'bullish',
    summary: 'Yield differential keeps the pair bid',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'AUDUSD': {
    symbol: 'AUDUSD', direction: 'SELL', confidence: 0.58, score: -22, sentiment: 'bearish',
    summary: 'Risk-off flows weigh on the Aussie',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'USDCAD': {
    symbol: 'USDCAD', direction: 'BUY', confidence: 0.57, score: 18, sentiment: 'bullish',
    summary: 'Oil weakness supports USD/CAD',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'USDCHF': {
    symbol: 'USDCHF', direction: 'SELL', confidence: 0.56, score: -16, sentiment: 'bearish',
    summary: 'Franc firms as a safe-haven bid returns',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'NZDUSD': {
    symbol: 'NZDUSD', direction: 'NEUTRAL', confidence: 0.51, score: 3, sentiment: 'neutral',
    summary: 'Range-bound trading with no clear catalyst',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'GBPJPY': {
    symbol: 'GBPJPY', direction: 'BUY', confidence: 0.63, score: 29, sentiment: 'bullish',
    summary: 'Sterling strength keeps the cross bid above MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'SPYUSD': { 
    symbol: 'SPYUSD', 
    direction: 'BUY', 
    confidence: 0.66, 
    score: 34, 
    sentiment: 'bullish',
    summary: 'Index strengthens above its moving averages',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'QQQUSD': { 
    symbol: 'QQQUSD', 
    direction: 'BUY', 
    confidence: 0.63, 
    score: 30, 
    sentiment: 'bullish',
    summary: 'Technology sector leads the advance',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'NVDAUSD': { 
    symbol: 'NVDAUSD', 
    direction: 'BUY', 
    confidence: 0.69, 
    score: 41, 
    sentiment: 'bullish',
    summary: 'Strong momentum with high volume',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'BTCUSD': { 
    symbol: 'BTCUSD', 
    direction: 'BUY', 
    confidence: 0.91, 
    score: 85, 
    sentiment: 'bullish',
    summary: 'Breakout pattern with high volume',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'ETHUSD': { 
    symbol: 'ETHUSD', 
    direction: 'SELL', 
    confidence: 0.74, 
    score: -60, 
    sentiment: 'bearish',
    summary: 'Strong resistance with bearish momentum',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'SOLUSD': { 
    symbol: 'SOLUSD', 
    direction: 'BUY', 
    confidence: 0.68, 
    score: 42, 
    sentiment: 'bullish',
    summary: 'Upside momentum supported by MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'BNBUSD': { 
    symbol: 'BNBUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.55, 
    score: 10, 
    sentiment: 'neutral',
    summary: 'Consolidation at support',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'XRPUSD': { 
    symbol: 'XRPUSD', 
    direction: 'SELL', 
    confidence: 0.61, 
    score: -35, 
    sentiment: 'bearish',
    summary: 'Selling pressure at resistance',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'ADAUSD': { 
    symbol: 'ADAUSD', 
    direction: 'NEUTRAL', 
    confidence: 0.5, 
    score: 5, 
    sentiment: 'neutral',
    summary: 'Sideways market with no clear direction',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'DOGEUSD': { 
    symbol: 'DOGEUSD', 
    direction: 'BUY', 
    confidence: 0.66, 
    score: 38, 
    sentiment: 'bullish',
    summary: 'Advance driven by moderate volume',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'LINKUSD': { 
    symbol: 'LINKUSD', 
    direction: 'BUY', 
    confidence: 0.64, 
    score: 30, 
    sentiment: 'bullish',
    summary: 'Sustained uptrend above MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'AVAXUSD': {
    symbol: 'AVAXUSD', direction: 'BUY', confidence: 0.67, score: 34, sentiment: 'bullish',
    summary: 'Positive momentum with volume support',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'DOTUSD': {
    symbol: 'DOTUSD', direction: 'NEUTRAL', confidence: 0.54, score: 8, sentiment: 'neutral',
    summary: 'Consolidation within a narrow range',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'TRXUSD': {
    symbol: 'TRXUSD', direction: 'BUY', confidence: 0.6, score: 22, sentiment: 'bullish',
    summary: 'Slow upward drift above MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'LTCUSD': {
    symbol: 'LTCUSD', direction: 'NEUTRAL', confidence: 0.53, score: 6, sentiment: 'neutral',
    summary: 'Price stable while awaiting directional confirmation',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'BCHUSD': {
    symbol: 'BCHUSD', direction: 'BUY', confidence: 0.62, score: 26, sentiment: 'bullish',
    summary: 'Strong support at the MA50 zone',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'NEARUSD': {
    symbol: 'NEARUSD', direction: 'NEUTRAL', confidence: 0.51, score: 4, sentiment: 'neutral',
    summary: 'Sideways market with no clear momentum',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'APTUSD': {
    symbol: 'APTUSD', direction: 'SELL', confidence: 0.58, score: -24, sentiment: 'bearish',
    summary: 'Selling pressure below MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'SUIUSD': {
    symbol: 'SUIUSD', direction: 'BUY', confidence: 0.65, score: 31, sentiment: 'bullish',
    summary: 'Minor breakout with rising volume',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'ARBUSD': {
    symbol: 'ARBUSD', direction: 'NEUTRAL', confidence: 0.5, score: 2, sentiment: 'neutral',
    summary: 'Consolidation after the previous move',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'OPUSD': {
    symbol: 'OPUSD', direction: 'SELL', confidence: 0.56, score: -18, sentiment: 'bearish',
    summary: 'Losing momentum at resistance',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'ATOMUSD': {
    symbol: 'ATOMUSD', direction: 'BUY', confidence: 0.59, score: 21, sentiment: 'bullish',
    summary: 'Moderate uptrend above MA20',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'INJUSD': {
    symbol: 'INJUSD', direction: 'BUY', confidence: 0.68, score: 36, sentiment: 'bullish',
    summary: 'Strong momentum with bullish MA alignment',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'PEPEUSD': {
    symbol: 'PEPEUSD', direction: 'NEUTRAL', confidence: 0.52, score: 9, sentiment: 'neutral',
    summary: 'Consolidation with high volume',
    updatedAt: Math.floor(Date.now() / 1000)
  },
  'TONUSD': {
    symbol: 'TONUSD', direction: 'BUY', confidence: 0.64, score: 32, sentiment: 'bullish',
    summary: 'Recovering above MA20 with improving volume',
    updatedAt: Math.floor(Date.now() / 1000)
  }
};

const dummyPredictions: PredictionEntry[] = [
  {
    id: 'pred-1',
    symbol: 'XAUUSD',
    direction: 'BUY',
    confidence: 0.81,
    entryPrice: 1795.3,
    createdAt: Math.floor(Date.now() / 1000) - 86400,
    resolvedAt: Math.floor(Date.now() / 1000) - 43200,
    result: 'WIN',
    pnlPercent: 1.2
  },
  {
    id: 'pred-2',
    symbol: 'BTCUSD',
    direction: 'SELL',
    confidence: 0.73,
    entryPrice: 47800,
    createdAt: Math.floor(Date.now() / 1000) - 172800,
    result: 'PENDING'
  }
];

/** Interface untuk store market */
interface MarketState {
  // State aplikasi
  activeSymbol: AssetSymbol;
  timeframe: Timeframe;
  isLive: boolean;
  
  // Data market
  candles: Record<AssetSymbol, Candle[]>;
  metrics: Record<AssetSymbol, Metrics>;
  aiSignals: Record<AssetSymbol, AISignal>;
  predictions: PredictionEntry[];
  lastUpdated: number;
  connectionStatus: ConnectionStatus;
  
  // Actions
  setActiveSymbol: (symbol: AssetSymbol) => void;
  setTimeframe: (timeframe: Timeframe) => void;
  toggleLive: () => void;
  addPrediction: (prediction: Omit<PredictionEntry, 'id'>) => void;
  updatePrediction: (id: string, updates: Partial<PredictionEntry>) => void;
  refreshData: () => void;
  updateAISignalWithNews: (symbol: AssetSymbol, sentiment: number | null) => void;
  setCandles: (symbol: AssetSymbol, candles: Candle[]) => void;
  appendCandle: (symbol: AssetSymbol, candle: Candle) => void;
  appendCandles: (updates: { symbol: AssetSymbol; candle: Candle }[]) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
}

/** Store untuk manajemen state market */
export const useMarketStore = create<MarketState>()(
  persist(
    (set) => ({
      // Initial state
      activeSymbol: 'XAUUSD',
      timeframe: '1h',
      isLive: false,
      
      candles: Object.fromEntries(
        ALL_ASSETS.map((symbol) => [symbol, generateDummyCandles(100, BASE_PRICES[symbol])])
      ) as Record<AssetSymbol, Candle[]>,
      metrics: dummyMetrics,
      aiSignals: dummyAISignals,
      predictions: dummyPredictions,
      lastUpdated: Math.floor(Date.now() / 1000),
      connectionStatus: 'disconnected',
      
      // Actions implementation
      setActiveSymbol: (symbol) => set({ activeSymbol: symbol }),
      
      setTimeframe: (timeframe) => set({ timeframe }),
      
      toggleLive: () => set((state) => ({ isLive: !state.isLive })),
      
      addPrediction: (prediction) => set((state) => ({
        predictions: [
          ...state.predictions,
          {
            ...prediction,
            id: `pred-${Date.now()}`
          }
        ]
      })),
      
      updatePrediction: (id, updates) => set((state) => ({
        predictions: state.predictions.map(pred => 
          pred.id === id ? { ...pred, ...updates } : pred
        )
      })),
      
      refreshData: () => {
        // Simulasi refresh data dengan update timestamp
        const now = Math.floor(Date.now() / 1000);
        set((state) => ({
          aiSignals: Object.fromEntries(
            Object.entries(state.aiSignals).map(([symbol, signal]) => [
              symbol,
              { ...signal, updatedAt: now }
            ])
          ) as Record<AssetSymbol, AISignal>,
          lastUpdated: now
        }));
      },
      
      updateAISignalWithNews: (symbol: AssetSymbol, sentiment: number | null) => {
        if (sentiment === null) return;
        
        set((state) => {
          const currentSignal = state.aiSignals[symbol];
          if (!currentSignal) return state;
          
          // Adjust AI signal based on news sentiment
          const newsScore = sentiment * 50; // Map -1..1 to -50..50
          const newScore = Math.max(-100, Math.min(100, currentSignal.score + newsScore));
          
          // Update confidence based on sentiment strength
          const sentimentStrength = Math.abs(sentiment);
          const newConfidence = Math.min(1, currentSignal.confidence + sentimentStrength * 0.1);
          
          // Determine direction based on score
          let newDirection: typeof currentSignal.direction = 'NEUTRAL';
          if (newScore > 20) newDirection = 'BUY';
          else if (newScore < -20) newDirection = 'SELL';
          
          // Determine sentiment
          let newSentiment: typeof currentSignal.sentiment = 'neutral';
          if (newScore > 30) newSentiment = 'bullish';
          else if (newScore < -30) newSentiment = 'bearish';
          
          return {
            aiSignals: {
              ...state.aiSignals,
              [symbol]: {
                ...currentSignal,
                direction: newDirection,
                confidence: newConfidence,
                score: newScore,
                sentiment: newSentiment,
                updatedAt: Math.floor(Date.now() / 1000),
                summary: `${currentSignal.summary} (News sentiment: ${sentiment > 0 ? 'positive' : 'negative'})`
              }
            }
          };
        });
      },

      // Ganti semua candle untuk satu simbol (cth: hasil REST klines)
      setCandles: (symbol, candles) => set((state) => ({
        candles: { ...state.candles, [symbol]: candles }
      })),

      // Tambah/kemas kini candle terakhir dari WebSocket
      appendCandle: (symbol, candle) => set((state) => {
        const next = mergeCandle(state.candles[symbol] ?? [], candle);
        if (!next) return state;
        return { candles: { ...state.candles, [symbol]: next } };
      }),

      // Batch: kemas kini banyak simbol dalam SATU set (elak render berlebihan)
      appendCandles: (updates) => set((state) => {
        if (updates.length === 0) return state;

        const merged = { ...state.candles };
        let changed = false;

        for (const { symbol, candle } of updates) {
          const next = mergeCandle(merged[symbol] ?? [], candle);
          if (next) {
            merged[symbol] = next;
            changed = true;
          }
        }

        return changed ? { candles: merged } : state;
      }),

      // Set status koneksi WebSocket
      setConnectionStatus: (status) => set({ connectionStatus: status })
    }),
    {
      name: 'market-storage', // Key untuk localStorage
      partialize: (state) => ({
        activeSymbol: state.activeSymbol,
        timeframe: state.timeframe,
        predictions: state.predictions
      })
    }
  )
);