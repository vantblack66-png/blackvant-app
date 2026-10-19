import React from 'react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';
import { change24h, formatChange } from '../utils/marketChange';
import { shortAssetLabel, type AssetSymbol } from '../types/market';

/** Aset utama untuk strip pasaran mobile */
const SYMBOLS: AssetSymbol[] = [
  'XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD',
  'WTIUSD', 'NATGASUSD', 'SPYUSD', 'NVDAUSD',
];

/**
 * Market strip mobile (gaya Bloomberg) — chip boleh skrol,
 * tunjuk simbol + perubahan 24J, klik tukar chart.
 */
export const MobileMarketBar: React.FC = () => {
  const { t } = useLangStore();
  const candles = useMarketStore((s) => s.candles);
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const setActiveSymbol = useMarketStore((s) => s.setActiveSymbol);

  return (
    <div className="border-b border-white/5 bg-bg-base md:hidden">
      <div
        className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5"
        role="list"
        aria-label={t('sidebar.watchlist')}
      >
        {SYMBOLS.map((symbol) => {
          const pct = change24h(candles[symbol]);
          const active = symbol === activeSymbol;

          return (
            <button
              key={symbol}
              type="button"
              role="listitem"
              onClick={() => setActiveSymbol(symbol)}
              aria-pressed={active}
              className={`shrink-0 rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? 'border-accent-primary/50 bg-accent-primary/10'
                  : 'border-white/10 bg-bg-panel/40'
              }`}
            >
              <span className={`block text-[10px] font-semibold tracking-wide ${active ? 'text-accent-primary' : 'text-text-primary'}`}>
                {shortAssetLabel(symbol)}
              </span>
              <span
                className={`mt-0.5 block font-mono text-[11px] tabular-nums ${
                  pct === null ? 'text-text-tertiary' : pct >= 0 ? 'text-up' : 'text-down'
                }`}
              >
                {formatChange(pct)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MobileMarketBar;
