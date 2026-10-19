import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, Check, Gift, Radar, Sparkles } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useAuthStore } from '../store/useAuthStore';
import { getStoredReferral } from '../lib/referral';
import { LanguageMenu } from '../components/LanguageMenu';
import { buildMetrics } from '../utils/indicators';
import { binanceSymbolFor, fetchKlines } from '../services/binanceService';
import { useSeo } from '../hooks/useSeo';
import type { Candle } from '../types/market';

/**
 * Data hero diambil dari Binance REST (PAXG/USDT sebagai proksi emas spot).
 * Tiada angka hardcoded — kalau feed gagal, papar "data tidak tersedia"
 * dan bukan nilai palsu.
 */
const HERO_TIMEFRAME = '1h';
const HERO_CANDLE_LIMIT = 60;
const HERO_VISIBLE_CANDLES = 18;
const HERO_REFRESH_MS = 30_000;
const HERO_STALE_MS = 150_000;

/** Endpoint ticker 24j Binance (mirror CORS-friendly dahulu) */
const TICKER_BASES = ['https://data-api.binance.vision', 'https://api.binance.com'];

interface GoldTicker {
  price: number;
  changePct: number;
}

interface HeroData extends GoldTicker {
  candles: Candle[];
  rsi: number;
  macd: number;
  ma20: number;
  at: number;
}

async function fetchGoldTicker(): Promise<GoldTicker | null> {
  const symbol = (binanceSymbolFor('XAUUSD') ?? 'paxgusdt').toUpperCase();

  for (const base of TICKER_BASES) {
    try {
      const res = await fetch(`${base}/api/v3/ticker/24hr?symbol=${symbol}`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { lastPrice?: string; priceChangePercent?: string };
      const price = Number(data.lastPrice);
      const changePct = Number(data.priceChangePercent);
      if (Number.isFinite(price) && price > 0) {
        return { price, changePct: Number.isFinite(changePct) ? changePct : 0 };
      }
    } catch {
      // cuba base seterusnya
    }
  }
  return null;
}

/** Selepas 2 minit tanpa kemas kini, data dilabel "delayed" (bukan LIVE). */
function useHeroMarket(): { data: HeroData | null; loading: boolean; stale: boolean } {
  const [data, setData] = useState<HeroData | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let disposed = false;

    const load = async () => {
      try {
        const [ticker, candles] = await Promise.all([
          fetchGoldTicker(),
          fetchKlines('XAUUSD', HERO_TIMEFRAME, HERO_CANDLE_LIMIT),
        ]);
        if (disposed || !ticker || candles.length < 30) return;

        const metrics = buildMetrics(candles);
        setData({
          ...ticker,
          candles,
          rsi: metrics.rsi,
          macd: metrics.macd,
          ma20: metrics.ma20,
          at: Date.now(),
        });
      } catch (err) {
        console.warn('[Landing] data hero gagal dimuat:', err);
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    void load();
    const refresh = setInterval(() => void load(), HERO_REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 15_000);

    return () => {
      disposed = true;
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, []);

  const stale = data !== null && now - data.at > HERO_STALE_MS;
  return { data, loading, stale };
}

const formatPrice = (value: number): string =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatSigned = (value: number, digits = 2): string =>
  `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

/** Carta candle ringkas — skala dikira dari data sebenar */
const HeroChart: React.FC<{ candles: Candle[] }> = ({ candles }) => {
  const view = candles.slice(-HERO_VISIBLE_CANDLES);

  if (view.length === 0) {
    return (
      <div className="mt-3 flex h-32 w-full items-center justify-center rounded-lg border border-dashed border-white/10 text-[11px] text-text-tertiary sm:h-36">
        —
      </div>
    );
  }

  const highs = view.map((c) => c.high);
  const lows = view.map((c) => c.low);
  const max = Math.max(...highs);
  const min = Math.min(...lows);
  const pad = (max - min) * 0.08 || 1;
  const hi = max + pad;
  const lo = min - pad;
  const toY = (value: number): number => 132 - ((value - lo) / (hi - lo)) * 120;

  const slot = 320 / view.length;
  const bodyWidth = Math.min(11, slot * 0.62);
  const lastClose = view[view.length - 1].close;

  return (
    <svg
      viewBox="0 0 320 140"
      className="mt-3 h-32 w-full sm:h-36"
      role="img"
      aria-label={`Gold chart, ${view.length} hourly candles, last price ${formatPrice(lastClose)} USD`}
    >
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1="0"
          x2="320"
          y1={140 * ratio}
          y2={140 * ratio}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="1"
        />
      ))}

      <line
        x1="0"
        x2="320"
        y1={toY(lastClose)}
        y2={toY(lastClose)}
        stroke="#FFB800"
        strokeWidth="1"
        strokeDasharray="3 3"
        opacity="0.5"
      />

      {view.map((candle, index) => {
        const up = candle.close >= candle.open;
        const color = up ? '#0ecb81' : '#f6465d';
        const center = slot * index + slot / 2;

        return (
          <g key={candle.time}>
            <line
              x1={center}
              x2={center}
              y1={toY(candle.high)}
              y2={toY(candle.low)}
              stroke={color}
              strokeWidth="1"
            />
            <rect
              x={center - bodyWidth / 2}
              y={toY(Math.max(candle.open, candle.close))}
              width={bodyWidth}
              height={Math.max(1.5, Math.abs(toY(candle.open) - toY(candle.close)))}
              fill={color}
              rx="1"
            />
          </g>
        );
      })}
    </svg>
  );
};

/** Mockup terminal (CSS + SVG, data harga sebenar) */
const HeroMock: React.FC = () => {
  const { t } = useLangStore();
  const { data, loading, stale } = useHeroMarket();

  const badge = data === null ? null : stale ? t('landing.hero.delayed') : t('landing.hero.live');
  const badgeColor = stale ? 'text-accent-primary' : 'text-up';

  return (
    <div className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-4 sm:p-5">
      {/* Bar atas */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="ml-2 text-[11px] font-medium text-text-primary">XAUUSD</span>
          <span className="text-[10px] text-text-tertiary">· 1H</span>
        </div>
        {badge && (
          <span className={`flex items-center gap-1.5 text-[10px] ${badgeColor}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${stale ? 'bg-accent-primary' : 'bg-up'}`} />
            {badge}
          </span>
        )}
      </div>

      {/* Harga */}
      <div className="mt-4 flex items-baseline gap-3">
        <span className="font-mono text-2xl font-semibold tabular-nums text-text-primary sm:text-3xl">
          {data ? formatPrice(data.price) : '—'}
        </span>
        {data && (
          <span
            className={`font-mono text-xs ${data.changePct >= 0 ? 'text-up' : 'text-down'}`}
          >
            {formatSigned(data.changePct)}%
          </span>
        )}
      </div>
      <p className="mt-0.5 text-[11px] text-text-tertiary">
        Gold Spot · USD
        {loading && !data ? ` · ${t('landing.hero.loading')}` : ''}
        {!loading && !data ? ` · ${t('landing.hero.unavailable')}` : ''}
      </p>

      <HeroChart candles={data?.candles ?? []} />

      {/* Metrik */}
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/5 pt-3">
        {[
          { label: 'RSI', value: data ? data.rsi.toFixed(1) : '—' },
          { label: 'MACD', value: data ? formatSigned(data.macd, 1) : '—' },
          { label: 'MA20', value: data ? formatPrice(data.ma20) : '—' },
        ].map((metric) => (
          <div key={metric.label}>
            <p className="text-[9px] uppercase tracking-wider text-text-tertiary">{metric.label}</p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-text-primary">{metric.value}</p>
          </div>
        ))}
      </div>

      {/* Sumber + masa kemas kini — telus, tiada dakwaan palsu */}
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-text-tertiary">
        <span>{t('landing.hero.source')}</span>
        {data && (
          <span>
            · {t('landing.hero.updatedAt', {
              time: new Date(data.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            })}
          </span>
        )}
      </p>
    </div>
  );
};

/**
 * Landing page awam — laluan `/`.
 * Dibina dengan CSS/SVG sahaja (tiada imej berat) dan dwibahasa ID/EN.
 */
const LANDING_SEO: Record<string, { title: string; description: string }> = {
  en: {
    title: 'Blackvant — AI Market Analysis for Gold, Silver & Crypto',
    description:
      'Private market intelligence terminal: live gold, silver and crypto data, RSI/MACD metrics, pattern alerts and AI analysis. Free early access, no card required.',
  },
  id: {
    title: 'Blackvant — Analisis Pasaran AI untuk Emas, Perak & Kripto',
    description:
      'Terminal intelijen pasaran peribadi: data emas, perak dan kripto secara langsung, metrik RSI/MACD, amaran pola dan analisis AI. Akses awal percuma, tanpa kad.',
  },
  zh: {
    title: 'Blackvant — 黄金、白银与加密货币 AI 市场分析',
    description:
      '私人市场情报终端：黄金、白银与加密货币实时数据，RSI/MACD 指标、形态提醒与 AI 分析。免费早期访问，无需信用卡。',
  },
  es: {
    title: 'Blackvant — Análisis de mercado con IA para oro, plata y cripto',
    description:
      'Terminal privado de inteligencia de mercado: datos en vivo de oro, plata y cripto, métricas RSI/MACD, alertas de patrones y análisis con IA. Acceso anticipado gratis.',
  },
};

export const LandingPage: React.FC = () => {
  const { t, language } = useLangStore();
  const seo = LANDING_SEO[language] ?? LANDING_SEO.en;
  useSeo({ title: seo.title, description: seo.description, path: '/' });
  const authStatus = useAuthStore((s) => s.status);
  const authenticated = authStatus === 'authenticated';
  const invited = useMemo(() => getStoredReferral() !== null, []);

  const primaryCta = invited ? t('landing.hero.ctaInvited') : t('landing.hero.cta');

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* â•â• Navbar â•â• */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-bg-base/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <a href="/" className="flex items-center gap-2.5 shrink-0" aria-label="BlackVant">
            <img
              src="/branding/logo-mark-160.webp"
              alt=""
              width={32}
              height={32}
              decoding="async"
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-sm sm:text-base tracking-wider leading-none whitespace-nowrap">
              <span className="text-silver-500">BLACK</span>
              <span className="text-gold-500">VANT</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-text-secondary">
            <a href="#features" className="hover:text-text-primary transition-colors">
              {t('landing.nav.features')}
            </a>
            <a href="#pricing" className="hover:text-text-primary transition-colors">
              {t('landing.nav.pricing')}
            </a>
            <a href="#affiliate" className="hover:text-text-primary transition-colors">
              {t('landing.nav.affiliate')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageMenu />

            {authenticated ? (
              <a
                href="/app"
                className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {t('landing.nav.dashboard')}
                <ArrowRight size={14} />
              </a>
            ) : (
              <>
                <a
                  href="/login"
                  className="hidden sm:inline-flex text-sm text-text-secondary hover:text-text-primary transition-colors px-1"
                >
                  {t('landing.nav.login')}
                </a>
                <a
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
                >
                  {t('landing.nav.getStarted')}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* â•â• Hero â•â• */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-12 sm:pt-20 pb-14 sm:pb-24">
        {invited && !authenticated && (
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent-primary/30 bg-accent-primary/5 px-3.5 py-1.5 text-xs text-accent-primary">
            <Gift size={13} strokeWidth={1.5} />
            {t('landing.invited')}
          </div>
        )}

        <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.hero.tagline')}
            </p>

            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight text-text-primary">
              {t('landing.hero.title')}
            </h1>

            <p className="mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-text-secondary">
              {t('landing.hero.subtitle')}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-accent-primary px-5 py-3 text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {primaryCta}
                <ArrowRight size={16} />
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-md border border-white/10 px-5 py-3 text-sm font-medium text-text-primary hover:bg-white/5 transition-colors"
              >
                {t('landing.hero.secondary')}
              </a>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/5 pt-6">
              {[
                { value: t('landing.stats.assets'), label: t('landing.stats.assetsLabel') },
                { value: t('landing.stats.live'), label: t('landing.stats.liveLabel') },
                { value: t('landing.stats.scan'), label: t('landing.stats.scanLabel') },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="font-mono text-lg text-text-primary">{stat.value}</dt>
                  <dd className="mt-1 text-[11px] leading-snug text-text-tertiary">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroMock />
        </div>
      </section>

      {/* â•â• Features â•â• */}
      <section id="features" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.features.eyebrow')}
            </p>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
              {t('landing.features.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              {t('landing.features.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: <Sparkles size={18} strokeWidth={1.5} />,
                title: t('landing.features.ai.title'),
                desc: t('landing.features.ai.desc'),
              },
              {
                icon: <Radar size={18} strokeWidth={1.5} />,
                title: t('landing.features.radar.title'),
                desc: t('landing.features.radar.desc'),
              },
              {
                icon: <Activity size={18} strokeWidth={1.5} />,
                title: t('landing.features.metrics.title'),
                desc: t('landing.features.metrics.desc'),
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-white/10 bg-bg-panel/40 p-6 hover:border-white/20 transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-bg-base text-accent-primary">
                  {feature.icon}
                </div>
                <h3 className="mt-4 text-base font-semibold text-text-primary">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* â•â• Pricing â•â• */}
      <section id="pricing" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.pricing.eyebrow')}
            </p>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
              {t('landing.pricing.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              {t('landing.pricing.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 max-w-3xl">
            {/* Free */}
            <div className="rounded-xl border border-accent-primary/25 bg-bg-panel/40 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium uppercase tracking-wider text-text-secondary">
                  {t('landing.pricing.freeTitle')}
                </h3>
              </div>
              <p className="mt-3 font-display text-3xl text-text-primary">
                {t('landing.pricing.freePrice')}
              </p>
              <p className="mt-2 text-sm text-text-secondary">{t('landing.pricing.freeDesc')}</p>
              <ul className="mt-5 space-y-2">
                {[
                  t('landing.features.metrics.title'),
                  t('landing.features.ai.title'),
                  t('landing.features.radar.title'),
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-text-secondary">
                    <Check size={14} className="text-accent-primary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-accent-primary px-4 py-2.5 text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {t('landing.pricing.freeCta')}
              </a>
            </div>

            {/* Pro */}
            <div className="rounded-xl border border-white/10 bg-bg-panel/20 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium uppercase tracking-wider text-text-secondary">
                  {t('landing.pricing.proTitle')}
                </h3>
                <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('landing.pricing.proPrice')}
                </span>
              </div>
              <p className="mt-3 font-display text-3xl text-text-tertiary">—</p>
              <p className="mt-2 text-sm text-text-secondary">{t('landing.pricing.proDesc')}</p>
              <ul className="mt-5 space-y-2">
                {[t('landing.pricing.proDesc')].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-text-tertiary">
                    <Check size={14} className="text-text-tertiary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex w-full items-center justify-center rounded-md border border-white/10 px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-white/5 transition-colors"
              >
                {t('landing.pricing.proCta')}
              </a>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-text-tertiary">
            <span>{t('landing.pricing.note')}</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5 uppercase tracking-wider">
              {t('landing.pricing.currencyNote')}
            </span>
          </div>
        </div>
      </section>

      {/* â•â• Affiliate â•â• */}
      <section id="affiliate" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-20">
          <div className="grid gap-8 rounded-2xl border border-accent-primary/20 bg-accent-primary/[0.03] p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-accent-primary">
                <Gift size={14} strokeWidth={1.5} />
                {t('landing.affiliate.eyebrow')}
              </p>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
                {t('landing.affiliate.title')}
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-text-secondary">
                {t('landing.affiliate.desc')}
              </p>
            </div>

            <div>
              <ul className="space-y-3">
                {[
                  t('landing.affiliate.perk1'),
                  t('landing.affiliate.perk2'),
                  t('landing.affiliate.perk3'),
                ].map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5 text-sm text-text-secondary">
                    <Check size={15} className="mt-0.5 text-accent-primary shrink-0" />
                    {perk}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-md border border-accent-primary/40 bg-accent-primary/10 px-4 py-2.5 text-sm font-medium text-accent-primary hover:bg-accent-primary/15 transition-colors"
              >
                {t('landing.affiliate.cta')}
                <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* â•â• Footer â•â• */}
      <footer className="border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12">
          <div className="grid gap-8 md:grid-cols-[1.6fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/branding/logo-mark-160.webp"
                  alt=""
                  width={28}
                  height={28}
                  decoding="async"
                  className="h-7 w-7 object-contain"
                />
                <span className="font-display text-sm tracking-wider leading-none">
                  <span className="text-silver-500">BLACK</span>
                  <span className="text-gold-500">VANT</span>
                </span>
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-text-tertiary">
                {t('landing.footer.tagline')}
              </p>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                {t('landing.footer.product')}
              </p>
              <ul className="mt-3 space-y-2 text-xs text-text-tertiary">
                <li><a href="#features" className="hover:text-text-primary transition-colors">{t('landing.nav.features')}</a></li>
                <li><a href="#pricing" className="hover:text-text-primary transition-colors">{t('landing.nav.pricing')}</a></li>
                <li><a href="#affiliate" className="hover:text-text-primary transition-colors">{t('landing.nav.affiliate')}</a></li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                {t('landing.footer.account')}
              </p>
              <ul className="mt-3 space-y-2 text-xs text-text-tertiary">
                <li>
                  <a href={authenticated ? '/app' : '/login'} className="hover:text-text-primary transition-colors">
                    {authenticated ? t('landing.nav.dashboard') : t('landing.nav.login')}
                  </a>
                </li>
                <li>
                  <a href="/login" className="hover:text-text-primary transition-colors">
                    {t('landing.nav.getStarted')}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/5 pt-6">
            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-secondary">
              <a href="/privacy" className="hover:text-text-primary transition-colors">
                {t('landing.footer.privacy')}
              </a>
              <a href="/terms" className="hover:text-text-primary transition-colors">
                {t('landing.footer.terms')}
              </a>
              <a
                href="mailto:support@blackvant.space"
                className="hover:text-text-primary transition-colors"
              >
                {t('landing.footer.contact')}
              </a>
            </div>
            <p className="max-w-3xl text-[11px] leading-relaxed text-text-tertiary">
              {t('landing.footer.disclaimer')}
            </p>
            <p className="mt-4 text-[11px] text-text-tertiary">
              © {new Date().getFullYear()} BlackVant. {t('landing.footer.rights')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
