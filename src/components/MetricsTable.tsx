import React, { useEffect, useRef } from 'react';
import { Activity, BarChart3, LineChart, Waves, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';
import { useLiveMetrics } from '../hooks/useLiveMetrics';
import type { Candle } from '../types/market';

/** Rujukan kosong yang stabil (elak re-render tak henti) */
const EMPTY_CANDLES: Candle[] = [];

/** Warna badge status */
const TONE: Record<'up' | 'down' | 'neutral' | 'accent', string> = {
  up: 'bg-accent-up/15 text-accent-up',
  down: 'bg-accent-down/15 text-accent-down',
  neutral: 'bg-bg-hover text-text-secondary',
  accent: 'bg-accent-ai/20 text-accent-ai',
};

type Trend = 'up' | 'down' | 'flat';

const TrendIcon: React.FC<{ trend: Trend }> = ({ trend }) => {
  if (trend === 'up') return <TrendingUp size={12} className="text-accent-up shrink-0" />;
  if (trend === 'down') return <TrendingDown size={12} className="text-accent-down shrink-0" />;
  return <Minus size={12} className="text-text-tertiary shrink-0" />;
};

interface MetricItemProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueClass?: string;
  trend: Trend;
  statusText?: string;
  statusTone?: 'up' | 'down' | 'neutral' | 'accent';
  barPercent?: number;
}

const MetricItem: React.FC<MetricItemProps> = ({
  icon,
  label,
  value,
  valueClass,
  trend,
  statusText,
  statusTone = 'neutral',
  barPercent,
}) => (
  <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between bg-border/20 md:bg-transparent rounded-md md:rounded-none px-3 py-3 md:px-0 md:border-b md:border-white/10 md:last:border-b-0">
    {/* Label + ikon */}
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="text-text-tertiary shrink-0">{icon}</span>
      <span className="text-xs md:text-sm text-text-secondary uppercase md:normal-case truncate">
        {label}
      </span>
    </div>

    {/* Status + trend + nilai */}
    <div className="flex flex-wrap items-center gap-1 md:flex-nowrap md:justify-end">
      {statusText && (
        <span className={`px-1.5 py-0.5 rounded text-[9px] md:text-[10px] font-medium whitespace-nowrap ${TONE[statusTone]}`}>
          {statusText}
        </span>
      )}
      <TrendIcon trend={trend} />
      <span className={`font-mono font-medium tabular-nums ${valueClass ?? 'text-text-primary'}`}>{value}</span>
    </div>

    {/* Bar visual (mobile) — khas untuk RSI */}
    {barPercent !== undefined && (
      <div className="w-full md:hidden h-1 bg-border rounded-full overflow-hidden">
        <div
          className={`h-1 rounded-full ${
            barPercent > 70 ? 'bg-accent-down' : barPercent < 30 ? 'bg-accent-up' : 'bg-accent-ai'
          }`}
          style={{ width: `${Math.max(2, Math.min(100, barPercent))}%` }}
        />
      </div>
    )}
  </div>
);

export const MetricsTable: React.FC = () => {
  const { t, language } = useLangStore();
  // Langgan hanya candle aset AKTIF sahaja
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const activeCandles = useMarketStore((s) => s.candles[s.activeSymbol]);
  // Metrik LIVE dikira dari candle aktif (bukan angka dummy)
  const metrics = useLiveMetrics(activeSymbol);

  const currentCandles = activeCandles ?? EMPTY_CANDLES;
  const latestPrice = currentCandles[currentCandles.length - 1]?.close || 0;
  const lastVolume = currentCandles[currentCandles.length - 1]?.volume ?? 0;

  // ── Debug: sahkan metrik dikira dari simbol & candle yang betul ──
  const debugSymbolRef = useRef<string>('');
  useEffect(() => {
    if (!metrics || currentCandles.length === 0) return;
    if (debugSymbolRef.current === activeSymbol) return; // log sekali per simbol
    debugSymbolRef.current = activeSymbol;

    if (import.meta.env.DEV) {
      const last20 = currentCandles.slice(-20).map((c) => c.close);
      console.log('=== Metrics Debug ===');
      console.log('Symbol:', activeSymbol);
      console.log('Candles length:', currentCandles.length);
      console.log('Last candle:', JSON.stringify(currentCandles[currentCandles.length - 1]));
      console.log('Metrics:', JSON.stringify(metrics));
      console.log(
        'Julat 20 close terakhir:',
        JSON.stringify({ min: Math.min(...last20), max: Math.max(...last20), latestPrice }),
      );
    }
  }, [activeSymbol, metrics, currentCandles, latestPrice]);

  const formatNumber = (value: number, decimals: number = 2): string => {
    return new Intl.NumberFormat(language === 'id' ? 'id-ID' : 'en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  };

  if (!metrics) {
    return (
      <div className="panel p-6">
        <div className="h-6 w-32 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none mb-3"></div>
        <div className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex justify-between">
              <div className="h-4 w-20 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
              <div className="h-4 w-16 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── RSI ────────────────────────────────────────────────────────────────
  const rsi = metrics.rsi;
  const rsiStatus = rsi > 70 ? 'overbought' : rsi < 30 ? 'oversold' : 'neutral';
  const rsiTone: 'up' | 'down' | 'neutral' =
    rsi > 70 ? 'down' : rsi < 30 ? 'up' : 'neutral';
  const rsiTrend: Trend = rsi > 70 ? 'down' : rsi < 30 ? 'up' : 'flat';
  const rsiValueClass =
    rsi > 70 ? 'text-accent-down' : rsi < 30 ? 'text-accent-up' : 'text-text-secondary';

  // ── MACD ───────────────────────────────────────────────────────────────
  const macdBullish = metrics.macd > 0;
  const macdValueClass = macdBullish ? 'text-accent-up' : 'text-accent-down';
  const macdTrend: Trend = macdBullish ? 'up' : 'down';

  // ── MACD Signal (bandingkan MACD vs signal) ───────────────────────────
  const macdVsSignal = metrics.macd > metrics.macdSignal;
  const signalTrend: Trend = macdVsSignal ? 'up' : 'down';

  // ── MA20 / MA50 (bandingkan harga terkini) ────────────────────────────
  const aboveMa20 = latestPrice > metrics.ma20;
  const aboveMa50 = latestPrice > metrics.ma50;

  // ── Volume (bandingkan volume candle terakhir vs purata) ──────────────
  const volumeRatio = metrics.volume > 0 ? lastVolume / metrics.volume : 1;
  const volumeStatus = volumeRatio >= 1.5 ? 'high' : volumeRatio <= 0.5 ? 'low' : 'normal';
  const volumeTone: 'up' | 'down' | 'neutral' | 'accent' =
    volumeStatus === 'high' ? 'accent' : volumeStatus === 'low' ? 'neutral' : 'neutral';
  const volumeTrend: Trend = volumeStatus === 'high' ? 'up' : volumeStatus === 'low' ? 'down' : 'flat';

  return (
    <div className="panel p-4 md:p-6">
      <h3 className="font-semibold mb-3">{t('metrics.title')}</h3>

      <div className="grid grid-cols-2 gap-3 md:block md:space-y-0 text-sm">
        {/* RSI */}
        <MetricItem
          icon={<Activity size={12} />}
          label={t('metrics.rsi')}
          value={formatNumber(rsi, 1)}
          valueClass={rsiValueClass}
          trend={rsiTrend}
          statusText={t('metrics.status.' + rsiStatus)}
          statusTone={rsiTone}
          barPercent={rsi}
        />

        {/* MACD */}
        <MetricItem
          icon={<BarChart3 size={12} />}
          label={t('metrics.macd')}
          value={formatNumber(metrics.macd, 2)}
          valueClass={macdValueClass}
          trend={macdTrend}
          statusText={t('metrics.status.' + (macdBullish ? 'bullish' : 'bearish'))}
          statusTone={macdBullish ? 'up' : 'down'}
        />

        {/* MACD Signal */}
        <MetricItem
          icon={<Waves size={12} />}
          label={t('metrics.macdSignal')}
          value={formatNumber(metrics.macdSignal, 2)}
          valueClass={macdVsSignal ? 'text-accent-up' : 'text-accent-down'}
          trend={signalTrend}
          statusText={t('metrics.status.' + (macdVsSignal ? 'bullish' : 'bearish'))}
          statusTone={macdVsSignal ? 'up' : 'down'}
        />

        {/* MA20 */}
        <MetricItem
          icon={<LineChart size={12} />}
          label={t('metrics.ma20')}
          value={formatNumber(metrics.ma20, 2)}
          valueClass={aboveMa20 ? 'text-accent-up' : 'text-accent-down'}
          trend={aboveMa20 ? 'up' : 'down'}
          statusText={t('metrics.status.' + (aboveMa20 ? 'above' : 'below'))}
          statusTone={aboveMa20 ? 'up' : 'down'}
        />

        {/* MA50 */}
        <MetricItem
          icon={<LineChart size={12} />}
          label={t('metrics.ma50')}
          value={formatNumber(metrics.ma50, 2)}
          valueClass={aboveMa50 ? 'text-accent-up' : 'text-accent-down'}
          trend={aboveMa50 ? 'up' : 'down'}
          statusText={t('metrics.status.' + (aboveMa50 ? 'above' : 'below'))}
          statusTone={aboveMa50 ? 'up' : 'down'}
        />

        {/* Volume */}
        <MetricItem
          icon={<BarChart3 size={12} />}
          label={t('metrics.volume')}
          value={formatNumber(metrics.volume, 1)}
          valueClass="text-text-primary"
          trend={volumeTrend}
          statusText={t('metrics.status.' + volumeStatus)}
          statusTone={volumeTone}
        />
      </div>
    </div>
  );
};
