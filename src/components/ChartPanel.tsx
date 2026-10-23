import { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, Time } from 'lightweight-charts';
import { useMarketStore } from '../store/useMarketStore';
import { useLangStore } from '../store/useLangStore';
import { useThemeStore } from '../store/useThemeStore';
import { change24h, formatChange } from '../utils/marketChange';
import { priceFractionDigits } from '../utils/format';
import { useMediaQuery } from '../hooks/useMediaQuery';
import type { AssetSymbol, Candle } from '../types/market';

type CandlePoint = { time: Time; open: number; high: number; low: number; close: number };

/** Bilangan candle dipaparkan secara lalai pada mobile (elak nampak "sesak") */
const MOBILE_VISIBLE_CANDLES = 50;

/** Lebar minimum paksi harga — elak label harga bertindih */
const PRICE_AXIS_MIN_WIDTH = 64;

/** Rujukan kosong yang stabil (elak re-render tak henti) */
const EMPTY_CANDLES: Candle[] = [];

/** Palet chart mengikut tema aktif. */
function chartPalette(theme: 'dark' | 'light') {
  const light = theme === 'light';
  return {
    background: light ? '#FFFFFF' : '#151821',
    text: light ? '#475569' : '#9ca3af',
    grid: light ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.04)',
    border: light ? '#E2E8F0' : '#232a35',
    crosshair: light ? '#94A3B8' : '#4b5563',
    crosshairLabel: light ? '#E2E8F0' : '#374151',
  };
}

/** Format & bersihkan candle untuk lightweight-charts (detik, OHLC nombor, unik, menaik) */
function formatCandles(symbolCandles: Candle[]): CandlePoint[] {
  const formatted = symbolCandles.map((c) => ({
    time: Math.floor(c.time > 1e12 ? c.time / 1000 : c.time) as Time,
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
  }));
  formatted.sort((a, b) => (a.time as number) - (b.time as number));
  return formatted.filter((c, i, arr) => i === 0 || c.time !== arr[i - 1].time);
}

/** Tetapkan julat paparan: 50 candle pada mobile, semua pada desktop */
function applyVisibleRange(chart: IChartApi, count: number, isMobile: boolean): void {
  if (isMobile) {
    const from = Math.max(0, count - MOBILE_VISIBLE_CANDLES);
    chart.timeScale().setVisibleLogicalRange({ from, to: count + 2 });
  } else {
    chart.timeScale().fitContent();
  }
}

export default function ChartPanel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const roRef = useRef<ResizeObserver | null>(null);
  // Jejak data terakhir untuk kemas kini inkremental
  const lastMetaRef = useRef<{
    symbol: AssetSymbol;
    length: number;
    firstTime: number;
    mobile: boolean;
  } | null>(null);

  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const timeframe = useMarketStore((s) => s.timeframe);
  const { t } = useLangStore();
  const theme = useThemeStore((s) => s.theme);
  // Langgan hanya candle aset AKTIF sahaja
  const activeCandles = useMarketStore((s) => s.candles[s.activeSymbol]);
  const isMobile = useMediaQuery('(max-width: 767px)');

  const lastCandle = activeCandles && activeCandles.length > 0
    ? activeCandles[activeCandles.length - 1]
    : null;
  const lastPrice = lastCandle ? lastCandle.close : 0;
  const dayChange = change24h(activeCandles);

  // Nilai terkini untuk digunakan di dalam efek "sekali sahaja"
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  // Efek 1: Bina chart sekali sahaja
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const initTimer = setTimeout(() => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;

      try {
        const mobile = isMobileRef.current;
        const palette = chartPalette(useThemeStore.getState().theme);

        const chart = createChart(container, {
          width,
          height,
          layout: {
            background: { color: palette.background },
            textColor: palette.text,
            // Logo TradingView: kecil pada mobile (jimat ruang)
            attributionLogo: false,
          },
          grid: {
            vertLines: { color: palette.grid },
            horzLines: { color: palette.grid },
          },
          timeScale: {
            timeVisible: true,
            secondsVisible: false,
            borderColor: palette.border,
          },
          rightPriceScale: {
            borderColor: palette.border,
            minimumWidth: PRICE_AXIS_MIN_WIDTH,
          },
          crosshair: {
            vertLine: {
              color: palette.crosshair,
              width: 1,
              style: 2,
              labelBackgroundColor: palette.crosshairLabel,
            },
            horzLine: {
              color: palette.crosshair,
              width: 1,
              style: 2,
              labelBackgroundColor: palette.crosshairLabel,
            },
          },
        });

        // API lightweight-charts v5
        const candleSeries = chart.addSeries(CandlestickSeries, {
          upColor: '#26a69a',
          downColor: '#ef5350',
          borderVisible: false,
          wickUpColor: '#26a69a',
          wickDownColor: '#ef5350',
        });

        chartRef.current = chart;
        seriesRef.current = candleSeries;
        console.log('ChartPanel: sedia');

        // Muat data semasa sebaik chart siap
        const state = useMarketStore.getState();
        const initial = state.candles[state.activeSymbol] ?? [];
        if (initial.length > 0) {
          const data = formatCandles(initial);
          candleSeries.setData(data);
          applyVisibleRange(chart, data.length, mobile);
          lastMetaRef.current = {
            symbol: state.activeSymbol,
            length: data.length,
            firstTime: data[0].time as number,
            mobile,
          };
        }

        const ro = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (!entry || !chartRef.current) return;
          const { width: w, height: h } = entry.contentRect;
          if (w > 0 && h > 0) chartRef.current.applyOptions({ width: w, height: h });
        });
        ro.observe(container);
        roRef.current = ro;
      } catch (error) {
        console.error('ChartPanel: ralat init chart:', error);
      }
    }, 50);

    return () => {
      clearTimeout(initTimer);
      roRef.current?.disconnect();
      roRef.current = null;
      if (chartRef.current) chartRef.current.remove();
      chartRef.current = null;
      seriesRef.current = null;
      lastMetaRef.current = null;
    };
  }, []);

  // Efek 1b: Tukar palet chart apabila tema berubah.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const palette = chartPalette(theme);

    chart.applyOptions({
      layout: {
        background: { color: palette.background },
        textColor: palette.text,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      timeScale: { borderColor: palette.border },
      rightPriceScale: { borderColor: palette.border },
      crosshair: {
        vertLine: {
          color: palette.crosshair,
          width: 1,
          style: 2,
          labelBackgroundColor: palette.crosshairLabel,
        },
        horzLine: {
          color: palette.crosshair,
          width: 1,
          style: 2,
          labelBackgroundColor: palette.crosshairLabel,
        },
      },
    });
  }, [theme]);

  // Efek 2: Kemas kini data bila candles/symbol/mobile berubah
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;

    const symbolCandles = activeCandles ?? EMPTY_CANDLES;
    if (symbolCandles.length === 0) {
      series.setData([]);
      lastMetaRef.current = null;
      return;
    }

    const data = formatCandles(symbolCandles);
    const firstTime = data[0].time as number;
    const meta = lastMetaRef.current;

    // Guna setData penuh bila: tukar simbol / timeframe / tetingkap bergeser / tukar mod mobile
    const canIncremental =
      meta !== null &&
      meta.symbol === activeSymbol &&
      meta.firstTime === firstTime &&
      meta.mobile === isMobile &&
      meta.length > 0 &&
      data.length >= meta.length;

    try {
      if (canIncremental) {
        // Hanya kemas kini candle terakhir (atau yang baharu ditambah)
        for (let i = Math.max(0, meta!.length - 1); i < data.length; i++) {
          series.update(data[i]);
        }
      } else {
        series.setData(data);
        applyVisibleRange(chart, data.length, isMobile);
      }
      lastMetaRef.current = {
        symbol: activeSymbol,
        length: data.length,
        firstTime,
        mobile: isMobile,
      };
    } catch (e) {
      console.error('ChartPanel: ralat set data:', e);
    }
  }, [activeCandles, activeSymbol, isMobile]);

  // Efek 3: Logo TradingView ikut saiz skrin
  useEffect(() => {
    chartRef.current?.applyOptions({ layout: { attributionLogo: false } });
  }, [isMobile]);

  return (
    <div className="flex h-full w-full flex-col bg-panel">
      {/* Tajuk chart — simbol, harga, perubahan 24J, timeframe */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/5 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-mono text-sm font-semibold tracking-wide text-text-primary">
              {activeSymbol}
            </h2>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-accent-primary">
              {t('timeframe.' + timeframe)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-text-secondary">
            {t('assets.' + activeSymbol)}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="font-mono text-sm font-medium text-text-primary tabular-nums">
            {lastPrice > 0
              ? lastPrice.toLocaleString('en-US', {
                  minimumFractionDigits: priceFractionDigits(activeSymbol),
                  maximumFractionDigits: priceFractionDigits(activeSymbol),
                })
              : '—'}
          </p>
          <p
            className={`mt-0.5 font-mono text-[10px] tabular-nums ${
              dayChange === null ? 'text-text-tertiary' : dayChange >= 0 ? 'text-up' : 'text-down'
            }`}
          >
            {formatChange(dayChange)}{' '}
            <span className="font-sans text-text-tertiary">{t('heatmap.short')}</span>
          </p>
        </div>
      </div>

      {/* Chart + watermark */}
      <div className="relative min-h-0 flex-1">
        <div ref={containerRef} className="h-full w-full" style={{ minHeight: 300 }} />

        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
          <img
            src="/branding/logo-watermark-512.webp"
            alt=""
            aria-hidden="true"
            className="h-64 w-64 select-none object-contain opacity-[0.05] md:h-96 md:w-96"
          />
        </div>
      </div>
    </div>
  );
}
