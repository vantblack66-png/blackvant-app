import React from 'react';
import { useLangStore } from '../store/useLangStore';
import { useLiveSignal } from '../hooks/useLiveSignal';
import { LivePrice } from './LivePrice';
import CoinIcon from './CoinIcon';
import type { AssetSymbol } from '../types/market';

interface WatchlistItemProps {
  symbol: AssetSymbol;
  name: string;
  active: boolean;
  onClick: () => void;
}

export const WatchlistItem = React.memo(function WatchlistItem({
  symbol,
  name,
  active,
  onClick
}: WatchlistItemProps) {
  const { t } = useLangStore();
  // Sinyal LIVE dari candle aset ini (bukan dummy)
  const signal = useLiveSignal(symbol);

  // Badge bergaris (outline) — ikut mockup sidebar
  const getSignalClasses = () => {
    if (!signal) return 'border-bg-border text-text-tertiary';

    switch (signal.direction) {
      case 'BUY':
        return 'border-up text-up';
      case 'SELL':
        return 'border-down text-down';
      case 'NEUTRAL':
        return 'border-bg-border text-text-secondary';
      default:
        return 'border-bg-border text-text-tertiary';
    }
  };

  return (
    <button
      onClick={onClick}
      className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors hover:bg-bg-hover ${
        active
          ? 'border-l-2 border-accent-primary bg-white/5'
          : 'border-l-2 border-transparent'
      }`}
    >
      {/* Lencana aset */}
      <CoinIcon symbol={symbol} size={28} />

      {/* Simbol + subjudul */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-text-primary truncate">{symbol}</div>
        <div className="text-[11px] text-text-secondary truncate">{name}</div>
      </div>

      {/* Harga + badge sinyal */}
      <div className="flex flex-col items-end gap-1 shrink-0">
        <LivePrice symbol={symbol} className="text-sm" />
        {signal && (
          <span
            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide ${getSignalClasses()}`}
          >
            {t('signals.' + signal.direction)}
          </span>
        )}
      </div>
    </button>
  );
});
