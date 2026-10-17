import React from 'react';
import { useLangStore } from '../store/useLangStore';
import { ALL_ASSETS, useMarketStore } from '../store/useMarketStore';
import type { Candle } from '../types/market';

const DAY_SECONDS = 24 * 60 * 60;

/** Perubahan 24 jam dari candle sedia ada di store */
function changePct(candles: Candle[] | undefined): number | null {
  if (!candles || candles.length < 2) return null;

  const last = candles[candles.length - 1];
  const target = last.time - DAY_SECONDS;
  const ref = candles.find((candle) => candle.time >= target) ?? candles[0];

  if (!ref || ref.close <= 0) return null;
  return ((last.close - ref.close) / ref.close) * 100;
}

/** Warna Finviz-style: hijau/merah terang untuk pergerakan >2% */
function tone(pct: number | null): string {
  if (pct === null || Math.abs(pct) < 0.005) {
    return 'border-white/5 bg-white/5 text-text-secondary';
  }
  if (pct > 2) return 'border-up bg-up text-bg-base';
  if (pct > 0) return 'border-up/30 bg-up/20 text-up';
  if (pct < -2) return 'border-down bg-down text-bg-base';
  return 'border-down/30 bg-down/20 text-down';
}

/**
 * Market Heatmap — grid semua aset (klik untuk tukar chart utama).
 * Dipaparkan dalam Sidebar (toggle List / Heatmap).
 */
export const MarketHeatmap: React.FC = () => {
  const { t } = useLangStore();
  const candles = useMarketStore((s) => s.candles);
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const setActiveSymbol = useMarketStore((s) => s.setActiveSymbol);

  return (
    <div className="p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
          {t('heatmap.change')}
        </span>
        <span className="font-mono text-[10px] text-text-tertiary">{ALL_ASSETS.length}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {ALL_ASSETS.map((symbol) => {
          const pct = changePct(candles[symbol]);
          const active = symbol === activeSymbol;

          return (
            <button
              key={symbol}
              type="button"
              onClick={() => setActiveSymbol(symbol)}
              title={t('assets.' + symbol)}
              aria-pressed={active}
              className={`rounded-md border px-1.5 py-2 text-left transition-transform hover:scale-[1.02] ${tone(pct)} ${
                active ? 'ring-1 ring-accent-primary' : ''
              }`}
            >
              <span className="block truncate text-[10px] font-semibold leading-none">
                {symbol.replace('USD', '')}
              </span>
              <span className="mt-1 block font-mono text-[10px] tabular-nums">
                {pct === null ? '—' : `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MarketHeatmap;
