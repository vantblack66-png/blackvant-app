import React from 'react';
import { Flame, Shield, Zap } from 'lucide-react';
import type { BotAsset, BotStrategy } from '../../hooks/useActiveBot';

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

/** Pasaran yang tersedia untuk bot */
export const MARKETS: ReadonlyArray<{ key: BotAsset; label: string }> = [
  { key: 'BTCUSD', label: 'BTC' },
  { key: 'ETHUSD', label: 'ETH' },
  { key: 'XPTUSD', label: 'XPT' },
  { key: 'XPDUSD', label: 'XPD' },
  { key: 'COPPERUSD', label: 'CU' },
  { key: 'WTIUSD', label: 'WTI' },
  { key: 'BRENTUSD', label: 'BRT' },
  { key: 'NATGASUSD', label: 'NG' },
  { key: 'USDBRLUSD', label: 'BRL' },
  { key: 'SPYUSD', label: 'SPY' },
  { key: 'QQQUSD', label: 'QQQ' },
  { key: 'NVDAUSD', label: 'NVDA' },
];
