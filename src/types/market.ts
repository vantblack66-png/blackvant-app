/**
 * Tipe data untuk aplikasi Blackvant (Market Analysis Dashboard)
 * Semua tipe didefinisikan dengan strict TypeScript
 */

/** Label pendek untuk paparan (XAUUSD → XAU, USDBRLUSD → USDBRL, EURUSD → EURUSD) */
export function shortAssetLabel(symbol: AssetSymbol): string {
  if (symbol === "USDBRLUSD") return "USDBRL";
  // Pasangan FX dikekalkan penuh: "EURUSD" bukan "EUR" (elak keliru dengan logam).
  if (isForexSymbol(symbol)) return symbol;
  return symbol.replace(/USD$/, "");
}

/** Simbol aset yang didukung dalam aplikasi */
export type AssetSymbol =
  | "XAUUSD" | "XAGUSD"                          // Logam spot
  | "XPTUSD" | "XPDUSD" | "COPPERUSD"            // Logam TradFi (Binance Futures)
  | "WTIUSD" | "BRENTUSD" | "NATGASUSD"          // Tenaga TradFi (Binance Futures)
  | "USDBRLUSD"                                  // Forex TradFi (Binance Futures)
  | "EURUSD" | "GBPUSD" | "USDJPY" | "AUDUSD"    // Forex major (Twelve Data)
  | "USDCAD" | "USDCHF" | "NZDUSD" | "GBPJPY"
  | "SPYUSD" | "QQQUSD" | "NVDAUSD"              // Indeks & saham TradFi (Binance Futures)
  | "BTCUSD" | "ETHUSD" | "SOLUSD" | "BNBUSD"    // Crypto
  | "XRPUSD" | "ADAUSD" | "DOGEUSD"
  | "LINKUSD"                                    // Chainlink
  | "AVAXUSD" | "DOTUSD" | "TRXUSD" | "LTCUSD"   // Crypto (Binance Spot)
  | "BCHUSD" | "NEARUSD" | "APTUSD" | "SUIUSD"
  | "ARBUSD" | "OPUSD" | "ATOMUSD" | "INJUSD"
  | "PEPEUSD" | "TONUSD";                        // Pepe, Toncoin (Binance Spot)

/** 8 pasangan Forex major — Binance tiada pasangan FX, data dari Twelve Data */
export type ForexSymbol =
  | "EURUSD" | "GBPUSD" | "USDJPY" | "AUDUSD"
  | "USDCAD" | "USDCHF" | "NZDUSD" | "GBPJPY";

/** Senarai pasangan Forex yang disokong (urutan paparan) */
export const FOREX_SYMBOLS: readonly ForexSymbol[] = [
  "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "GBPJPY",
];

/** Type guard: adakah simbol ini pasangan Forex (Twelve Data)? */
export function isForexSymbol(symbol: AssetSymbol): symbol is ForexSymbol {
  return (FOREX_SYMBOLS as readonly string[]).includes(symbol);
}


/** Timeframe untuk chart dan analisis */
export type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";

/** Struktur data candlestick untuk charting */
export interface Candle {
  time: number;   // Unix timestamp dalam detik
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number; // Opsional: volume trading
}

/** Arah sinyal trading dari AI */
export type SignalDirection = "BUY" | "SELL" | "NEUTRAL";

/** Sentimen market secara umum */
export type Sentiment = "bullish" | "bearish" | "neutral";

/** Sinyal prediksi AI untuk aset tertentu */
export interface AISignal {
  symbol: AssetSymbol;
  direction: SignalDirection;
  confidence: number;   // Tingkat kepercayaan 0 hingga 1
  score: number;        // Skor -100 (bearish kuat) hingga 100 (bullish kuat)
  sentiment: Sentiment;
  summary: string;      // Ringkasan analisis, mengikuti bahasa aktif
  updatedAt: number;    // Unix timestamp terakhir update
}

/** Metrik teknikal untuk analisis market */
export interface Metrics {
  rsi: number;          // Relative Strength Index (0-100)
  macd: number;         // Moving Average Convergence Divergence
  macdSignal: number;   // Garis signal MACD
  ma20: number;         // Moving Average 20 periode
  ma50: number;         // Moving Average 50 periode
  volume: number;       // Volume trading terkini
}

/** Entri riwayat prediksi yang dibuat AI */
export interface PredictionEntry {
  id: string;              // ID unik (UUID atau timestamp-based)
  symbol: AssetSymbol;
  direction: SignalDirection;
  confidence: number;      // Kepercayaan saat prediksi dibuat
  entryPrice: number;      // Harga saat prediksi dibuat
  createdAt: number;       // Unix timestamp pembuatan
  resolvedAt?: number;     // Unix timestamp resolusi (jika sudah selesai)
  result?: "WIN" | "LOSS" | "PENDING"; // Hasil prediksi
  pnlPercent?: number;     // Profit/Loss dalam persentase
}

/** Status koneksi WebSocket ke sumber data (Binance) */
export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

/** Mapping timeframe aplikasi ke interval Binance */
export const TIMEFRAME_TO_BINANCE: Record<Timeframe, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

/** Mapping AssetSymbol ke stream symbol Binance (lowercase). XAGUSD tiada — guna sumber logam */
export const SYMBOL_TO_BINANCE: Partial<Record<AssetSymbol, string>> = {
  // XAUUSD dijejaki melalui PAXG/USDT (token emas) — proksi hampir kepada harga emas spot
  XAUUSD: "paxgusdt",
  BTCUSD: "btcusdt",
  ETHUSD: "ethusdt",
  SOLUSD: "solusdt",
  BNBUSD: "bnbusdt",
  XRPUSD: "xrpusdt",
  ADAUSD: "adausdt",
  DOGEUSD: "dogeusdt",
  LINKUSD: "linkusdt",
  AVAXUSD: "avaxusdt",
  DOTUSD: "dotusdt",
  TRXUSD: "trxusdt",
  LTCUSD: "ltcusdt",
  BCHUSD: "bchusdt",
  NEARUSD: "nearusdt",
  APTUSD: "aptusdt",
  SUIUSD: "suiusdt",
  ARBUSD: "arbusdt",
  OPUSD: "opusdt",
  ATOMUSD: "atomusdt",
  INJUSD: "injusdt",
  PEPEUSD: "pepeusdt",
  TONUSD: "tonusdt",
  // XAGUSD: Binance tiada pasangan perak — dikendalikan oleh metalService (gold-api)
};

/**
 * Mapping AssetSymbol ke simbol Binance **Futures** (TradFi commodities).
 * Data live: fapi.binance.com (REST) + fstream.binance.com (WebSocket).
 */
export const SYMBOL_TO_FUTURES: Partial<Record<AssetSymbol, string>> = {
  XPTUSD: "xptusdt",
  XPDUSD: "xpdusdt",
  COPPERUSD: "copperusdt",
  WTIUSD: "clusdt",
  BRENTUSD: "bzusdt",
  NATGASUSD: "natgasusdt",
  USDBRLUSD: "usdbrlusdt",
  SPYUSD: "spyusdt",
  QQQUSD: "qqqusdt",
  NVDAUSD: "nvdausdt",
};

/**
 * Mapping AssetSymbol Forex → simbol Twelve Data (`BASE/QUOTE`).
 * Binance tiada pasangan FX; data candle & harga datang dari Twelve Data.
 */
export const SYMBOL_TO_TWELVE_DATA: Record<ForexSymbol, string> = {
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  USDCHF: "USD/CHF",
  NZDUSD: "NZD/USD",
  GBPJPY: "GBP/JPY",
};

/** Mapping timeframe aplikasi ke interval Twelve Data */
export const TIMEFRAME_TO_TWELVE_DATA: Record<Timeframe, string> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "1h": "1h",
  "4h": "4h",
  "1d": "1day",
};
