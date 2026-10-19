import React, { useMemo } from 'react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';
import { deriveSignal } from '../utils/signals';
import type { Candle } from '../types/market';

/** Rujukan kosong yang stabil (elak re-render tak henti) */
const EMPTY_CANDLES: Candle[] = [];

export const AIPanel: React.FC = () => {
  const { t, language } = useLangStore();
  // Langgan hanya candle aset AKTIF sahaja
  const activeCandles = useMarketStore((s) => s.candles[s.activeSymbol]);

  const symbolCandles = activeCandles ?? EMPTY_CANDLES;

  // Sinyal LIVE dikira dari candle aktif (bukan dummy)
  const signal = useMemo(
    () => (symbolCandles.length > 0 ? deriveSignal(symbolCandles) : null),
    [symbolCandles],
  );

  const updatedAt = symbolCandles.length > 0
    ? symbolCandles[symbolCandles.length - 1].time
    : Math.floor(Date.now() / 1000);

  const getDirectionColor = (direction: string): string => {
    switch (direction) {
      case 'BUY': return 'text-accent-up';
      case 'SELL': return 'text-accent-down';
      case 'NEUTRAL': return 'text-text-secondary';
      default: return 'text-text-secondary';
    }
  };

  const formatRelativeTime = (timestamp: number): string => {
    const diffInSeconds = Math.floor(Date.now() / 1000) - timestamp;
    
    if (language === 'id') {
      if (diffInSeconds < 60) return 'Beberapa detik lalu';
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} menit lalu`;
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} jam lalu`;
      return `${Math.floor(diffInSeconds / 86400)} hari lalu`;
    } else {
      const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
      
      if (diffInSeconds < 60) return rtf.format(-Math.floor(diffInSeconds / 1), 'second');
      if (diffInSeconds < 3600) return rtf.format(-Math.floor(diffInSeconds / 60), 'minute');
      if (diffInSeconds < 86400) return rtf.format(-Math.floor(diffInSeconds / 3600), 'hour');
      return rtf.format(-Math.floor(diffInSeconds / 86400), 'day');
    }
  };

  if (!signal) {
    return (
      <div className="h-full bg-panel flex flex-col p-6">
        <div className="flex items-center space-x-2 mb-4">
          <div className="h-5 w-5 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
          <div className="h-6 w-32 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
        </div>
        
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i}>
              <div className="h-4 w-20 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none mb-1"></div>
              <div className="h-6 w-full bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-panel flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border flex items-center gap-2">
        <img
          src="/branding/logo-mark-160.webp"
          alt=""
          aria-hidden="true"
          className="h-6 w-6 rounded-full object-contain ring-1 ring-accent-primary/25 drop-shadow-[0_0_6px_rgba(255,184,0,0.25)]"
        />
        <h3 className="font-semibold">{t('aiPanel.brand')}</h3>
      </div>

      <div className="p-6 space-y-4 overflow-y-auto">
        {/* Signal direction */}
        <div>
          <div className="text-sm text-text-secondary mb-1">{t('aiPanel.title')}</div>
          <div className={`text-xl font-semibold tracking-wide ${getDirectionColor(signal.direction)}`}>
            {t('signals.' + signal.direction)}
          </div>
        </div>

        {/* Confidence */}
        <div>
          <div className="text-sm text-text-secondary mb-1">
            {t('aiPanel.confidence')} ({Math.round(signal.confidence * 100)}%)
          </div>
          <div className="w-full bg-border rounded-full h-2">
            <div 
              className="bg-accent-ai h-2 rounded-full transition-all duration-300"
              style={{ width: `${signal.confidence * 100}%` }}
            />
          </div>
        </div>

        {/* Sentiment */}
        <div>
          <div className="text-sm text-text-secondary mb-1">{t('aiPanel.sentiment')}</div>
          <div className={`text-sm capitalize ${
            signal.sentiment === 'bullish' ? 'text-accent-up' :
            signal.sentiment === 'bearish' ? 'text-accent-down' : 'text-text-secondary'
          }`}>
            {t('signals.' + signal.sentiment)}
          </div>
        </div>

        {/* Score */}
        <div>
          <div className="text-sm text-text-secondary mb-1">{t('aiPanel.score')}</div>
          <div className={`text-lg font-semibold ${
            signal.score > 0 ? 'text-accent-up' : 
            signal.score < 0 ? 'text-accent-down' : 'text-text-secondary'
          }`}>
            {signal.score > 0 ? '+' : ''}{signal.score}
          </div>
        </div>

        {/* Summary */}
        <div>
          <div className="text-sm text-text-secondary mb-1">{t('aiPanel.summary')}</div>
          <div className="text-sm leading-relaxed">{t('aiPanel.summaryText.' + signal.sentiment)}</div>
        </div>

        {/* Last update */}
        <div className="pt-2 border-t border-border">
          <div className="text-xs text-text-secondary">
            {t('aiPanel.lastUpdate')}: {formatRelativeTime(updatedAt)}
          </div>
        </div>
      </div>
    </div>
  );
};