import React from 'react';
import { LivePrice } from './LivePrice';
import type { AssetSymbol } from '../types/market';
import { useMarketStore, ALL_ASSETS } from '../store/useMarketStore';

// Duplikat items untuk seamless loop
const TICKER_DUPLICATES = 3;

const TickerTapeItem: React.FC<{ symbol: AssetSymbol }> = ({ symbol }) => {
  const { candles } = useMarketStore();
  const currentCandles = candles[symbol];
  const volume = currentCandles?.[currentCandles.length - 1]?.volume || 0;

  return (
    <div className="flex items-center space-x-4 px-4 py-2 border-r border-border/50">
      <span className="font-semibold text-sm">{symbol}</span>
      <LivePrice symbol={symbol} />
      <span className="text-xs text-text-secondary">
        Vol: {volume.toLocaleString('en-US', { maximumFractionDigits: 0 })}
      </span>
    </div>
  );
};

export const TickerTape: React.FC = () => {
  // Buat array dengan duplikasi untuk seamless loop
  const tickerItems = Array(TICKER_DUPLICATES)
    .fill(null)
    .flatMap(() => ALL_ASSETS)
    .map((symbol, index) => ({ symbol, id: `${symbol}-${index}` }));

  return (
    <div className="h-10 bg-panel border-b border-border overflow-hidden">
      <div className="flex h-full animate-ticker motion-reduce:animate-none">
        {tickerItems.map(({ symbol, id }) => (
          <TickerTapeItem key={id} symbol={symbol} />
        ))}
      </div>
    </div>
  );
};