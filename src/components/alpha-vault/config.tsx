import React from 'react';
import { Flame, Shield, Zap } from 'lucide-react';
import type { BotAsset, BotStrategy } from '../../hooks/useActiveBot';
import type { AssetSymbol } from '../../types/market';

/** Strategi auto-trade yang dikongsi oleh Simulation dan Real Trading */
export const STRATEGIES: ReadonlyArray<{
  key: BotStrategy;
  risk: 'low' | 'medium' | 'high';
  icon: React.ReactNode;
}> = [
  { key: 'safe_haven', risk: 'low', icon: <Shield size={16} strokeWidth={1.5} /> },
  { key: 'momentum_scalper', risk: 'medium', icon: <Zap size={16} strokeWidth={1.5} /> },
  { key: 'degen_alpha', risk: 'high', icon: <Flame size={16} strokeWidth={1.5} /> },
];

export const RISK_CLASS: Record<'low' | 'medium' | 'high', string> = {
  low: 'text-up border-up/30 bg-up/10',
  medium: 'text-accent-primary border-accent-primary/30 bg-accent-primary/10',
  high: 'text-down border-down/30 bg-down/10',
};

/** Pasaran yang tersedia untuk bot simulasi — semua 42 aset platform. */
export const MARKETS: ReadonlyArray<{ key: BotAsset; label: string }> = [
  // Kripto
  { key: 'BTCUSD', label: 'BTC' },
  { key: 'ETHUSD', label: 'ETH' },
  { key: 'SOLUSD', label: 'SOL' },
  { key: 'BNBUSD', label: 'BNB' },
  { key: 'XRPUSD', label: 'XRP' },
  { key: 'ADAUSD', label: 'ADA' },
  { key: 'DOGEUSD', label: 'DOGE' },
  { key: 'LINKUSD', label: 'LINK' },
  { key: 'AVAXUSD', label: 'AVAX' },
  { key: 'DOTUSD', label: 'DOT' },
  { key: 'TRXUSD', label: 'TRX' },
  { key: 'LTCUSD', label: 'LTC' },
  { key: 'BCHUSD', label: 'BCH' },
  { key: 'NEARUSD', label: 'NEAR' },
  { key: 'APTUSD', label: 'APT' },
  { key: 'SUIUSD', label: 'SUI' },
  { key: 'ARBUSD', label: 'ARB' },
  { key: 'OPUSD', label: 'OP' },
  { key: 'ATOMUSD', label: 'ATOM' },
  { key: 'INJUSD', label: 'INJ' },
  { key: 'PEPEUSD', label: 'PEPE' },
  { key: 'TONUSD', label: 'TON' },
  // Logam
  { key: 'XAUUSD', label: 'XAU' },
  { key: 'XAGUSD', label: 'XAG' },
  { key: 'XPTUSD', label: 'XPT' },
  { key: 'XPDUSD', label: 'XPD' },
  { key: 'COPPERUSD', label: 'CU' },
  // Tenaga
  { key: 'WTIUSD', label: 'WTI' },
  { key: 'BRENTUSD', label: 'BRT' },
  { key: 'NATGASUSD', label: 'NG' },
  // Forex
  { key: 'USDBRLUSD', label: 'BRL' },
  { key: 'EURUSD', label: 'EURUSD' },
  { key: 'GBPUSD', label: 'GBPUSD' },
  { key: 'USDJPY', label: 'USDJPY' },
  { key: 'AUDUSD', label: 'AUDUSD' },
  { key: 'USDCAD', label: 'USDCAD' },
  { key: 'USDCHF', label: 'USDCHF' },
  { key: 'NZDUSD', label: 'NZDUSD' },
  { key: 'GBPJPY', label: 'GBPJPY' },
  // Indeks & saham
  { key: 'SPYUSD', label: 'SPY' },
  { key: 'QQQUSD', label: 'QQQ' },
  { key: 'NVDAUSD', label: 'NVDA' },
];

/**
 * Real Trading Binance Spot — pasangan kripto sahaja.
 * Logam, tenaga, forex, indeks dan saham tidak dibenarkan di sini kerana
 * Binance Spot API tidak menyokong aset TradFi. GBPJPY (Forex) sengaja
 * disembunyikan; TONUSD disokong melalui pasangan TONUSDT.
 */
export const REAL_TRADING_SYMBOLS: ReadonlySet<AssetSymbol> = new Set<AssetSymbol>([
  'BTCUSD',
  'ETHUSD',
  'SOLUSD',
  'BNBUSD',
  'XRPUSD',
  'ADAUSD',
  'DOGEUSD',
  'LINKUSD',
  'AVAXUSD',
  'DOTUSD',
  'TRXUSD',
  'LTCUSD',
  'BCHUSD',
  'NEARUSD',
  'APTUSD',
  'SUIUSD',
  'ARBUSD',
  'OPUSD',
  'ATOMUSD',
  'INJUSD',
  'PEPEUSD',
  'TONUSD',
]);

const ALL_REAL_TRADING_MARKETS: ReadonlyArray<{ key: AssetSymbol; label: string }> = [
  { key: 'BTCUSD', label: 'BTC' },
  { key: 'ETHUSD', label: 'ETH' },
  { key: 'SOLUSD', label: 'SOL' },
  { key: 'BNBUSD', label: 'BNB' },
  { key: 'XRPUSD', label: 'XRP' },
  { key: 'ADAUSD', label: 'ADA' },
  { key: 'DOGEUSD', label: 'DOGE' },
  { key: 'LINKUSD', label: 'LINK' },
  { key: 'AVAXUSD', label: 'AVAX' },
  { key: 'DOTUSD', label: 'DOT' },
  { key: 'TRXUSD', label: 'TRX' },
  { key: 'LTCUSD', label: 'LTC' },
  { key: 'BCHUSD', label: 'BCH' },
  { key: 'NEARUSD', label: 'NEAR' },
  { key: 'APTUSD', label: 'APT' },
  { key: 'SUIUSD', label: 'SUI' },
  { key: 'ARBUSD', label: 'ARB' },
  { key: 'OPUSD', label: 'OP' },
  { key: 'ATOMUSD', label: 'ATOM' },
  { key: 'INJUSD', label: 'INJ' },
  { key: 'PEPEUSD', label: 'PEPE' },
  { key: 'TONUSD', label: 'TON' },
];

/** Senarai yang dipaparkan di tab Real Trading — ditapis secara eksplisit. */
export const REAL_TRADING_MARKETS: ReadonlyArray<{ key: AssetSymbol; label: string }> =
  ALL_REAL_TRADING_MARKETS.filter((market) => REAL_TRADING_SYMBOLS.has(market.key));
