import { memo } from 'react';
import type { AssetSymbol } from '../types/market';

interface CoinIconProps {
  symbol: AssetSymbol;
  size?: number;
}

/** Warna + teks jenama bagi setiap aset */
const COIN_CONFIG: Record<AssetSymbol, { text: string; color: string; fontScale?: number }> = {
  BTCUSD: { text: '₿', color: '#f7931a' },
  ETHUSD: { text: 'Ξ', color: '#627eea' },
  XAUUSD: { text: 'Au', color: '#f0b90b' },
  XAGUSD: { text: 'Ag', color: '#c0c0c0' },
  XPTUSD: { text: 'Pt', color: '#A7B0BE' },
  XPDUSD: { text: 'Pd', color: '#6E8BB8' },
  COPPERUSD: { text: 'Cu', color: '#B87333' },
  WTIUSD: { text: 'WTI', color: '#3A3A3A' },
  BRENTUSD: { text: 'BRT', color: '#1F3A5F' },
  NATGASUSD: { text: 'NG', color: '#38BDF8' },
  USDBRLUSD: { text: 'R$', color: '#009C3B' },
  // Forex major — bendera negara asas dipaparkan sebagai lencana
  EURUSD: { text: '🇪🇺', color: '#1E3A8A', fontScale: 0.55 },
  GBPUSD: { text: '🇬🇧', color: '#012169', fontScale: 0.55 },
  USDJPY: { text: '🇯🇵', color: '#B91C1C', fontScale: 0.55 },
  AUDUSD: { text: '🇦🇺', color: '#0F766E', fontScale: 0.55 },
  USDCAD: { text: '🇨🇦', color: '#C8102E', fontScale: 0.55 },
  USDCHF: { text: '🇨🇭', color: '#D52B1E', fontScale: 0.55 },
  NZDUSD: { text: '🇳🇿', color: '#1E40AF', fontScale: 0.55 },
  GBPJPY: { text: '🇬🇧🇯🇵', color: '#B91C1C', fontScale: 0.34 },
  SPYUSD: { text: 'SPY', color: '#1E3A8A', fontScale: 0.36 },
  QQQUSD: { text: 'QQQ', color: '#6D28D9', fontScale: 0.36 },
  NVDAUSD: { text: 'NVDA', color: '#76B900', fontScale: 0.31 },
  SOLUSD: { text: 'S', color: '#14f195' },
  BNBUSD: { text: 'B', color: '#f3ba2f' },
  XRPUSD: { text: 'X', color: '#23292f' },
  ADAUSD: { text: 'A', color: '#0033ad' },
  DOGEUSD: { text: 'D', color: '#c2a633' },
  LINKUSD: { text: 'L', color: '#2a5ada' },
  AVAXUSD: { text: 'AV', color: '#E84142', fontScale: 0.36 },
  DOTUSD: { text: 'DOT', color: '#E6007A', fontScale: 0.3 },
  TRXUSD: { text: 'TRX', color: '#FF060A', fontScale: 0.3 },
  LTCUSD: { text: 'LTC', color: '#A6A9AA', fontScale: 0.3 },
  BCHUSD: { text: 'BCH', color: '#8DC351', fontScale: 0.3 },
  NEARUSD: { text: 'N', color: '#00C08B' },
  APTUSD: { text: 'APT', color: '#2DD8A7', fontScale: 0.3 },
  SUIUSD: { text: 'SUI', color: '#4DA2FF', fontScale: 0.3 },
  ARBUSD: { text: 'ARB', color: '#12AAFF', fontScale: 0.3 },
  OPUSD: { text: 'OP', color: '#FF0420', fontScale: 0.36 },
  ATOMUSD: { text: 'ATOM', color: '#2E3148', fontScale: 0.22 },
  INJUSD: { text: 'INJ', color: '#00D2FF', fontScale: 0.3 },
  PEPEUSD: { text: 'P', color: '#3EE07F' },
  TONUSD: { text: 'TON', color: '#0098EA', fontScale: 0.3 },
};

/** Lencana bulat berwarna untuk setiap aset (ganti ikon coin) */
function CoinIcon({ symbol, size = 24 }: CoinIconProps) {
  const config = COIN_CONFIG[symbol];
  if (!config) return null;

  return (
    <div
      className="flex items-center justify-center rounded-full shrink-0 font-bold border border-white/10"
      style={{
        width: size,
        height: size,
        background: config.color,
        color: '#fff',
        fontSize: size * (config.fontScale ?? 0.45),
      }}
    >
      {config.text}
    </div>
  );
}

export default memo(CoinIcon);
