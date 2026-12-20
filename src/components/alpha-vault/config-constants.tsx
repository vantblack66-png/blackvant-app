import React from 'react';
import { Flame, Shield, Zap } from 'lucide-react';

/** Strategi auto-trade yang dikongsi oleh Simulation dan Real Trading */
export const STRATEGIES = [
  { key: 'safe_haven', risk: 'low', icon: <Shield size={16} strokeWidth={1.5} /> },
  { key: 'momentum_scalper', risk: 'medium', icon: <Zap size={16} strokeWidth={1.5} /> },
  { key: 'degen_alpha', risk: 'high', icon: <Flame size={16} strokeWidth={1.5} /> },
] as const;

/** Klas risk untuk panel UI */
export const RISK_CLASS: Record<'low' | 'medium' | 'high', string> = {
  low: 'text-up border-up/30 bg-up/10',
  medium: 'text-accent-primary border-accent-primary/30 bg-accent-primary/10',
  high: 'text-down border-down/30 bg-down/10',
};

/** Pasaran yang terpilih untuk Real Trading Binance Spot */
export const REAL_TRADING_SYMBOLS = new Set<
  /** AssetSymbol type from types/market */
  string
>([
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

/** Senarai yang dipaparkan di tab Real Trading — ditapis berdasarkan REAL_TRADING_SYMBOLS */
export const REAL_TRADING_MARKETS = (() => {
  const ALL_REAL_TRADING_MARKETS = [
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
  ] as const;
  return ALL_REAL_TRADING_MARKETS.filter((market) => REAL_TRADING_SYMBOLS.has(market.key));
})();
