import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Clock,
  Layout,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import {
  categoryFor,
  formatBlogDate,
  formatBlogDateCompact,
  postUrl,
} from '../lib/blog';
import { getAllPosts } from '../services/blogService';
import {
  fetchKlines,
  binanceSymbolFor,
} from '../services/binanceService';
import { fetchMetalSpot } from '../services/metalService';
import type { AssetSymbol } from '../types/market';
import { priceFractionDigits } from '../utils/format';
import { ProductNav } from '../components/layout/ProductNav';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { SectionHeading } from '../components/landing/SectionHeading';

const HERO_CTA_PRIMARY = 'Explore Market Terminal';
const HERO_CTA_SECONDARY = 'Explore Research';
const FINAL_CTA_PRIMARY = 'Explore BLACKVANT';
const FINAL_CTA_SECONDARY = 'Contact Our Team';

interface MarketQuote {
  symbol: AssetSymbol;
  name: string;
  display: string;
  price: number | null;
  changePct: number | null;
  timestamp: number | null;
  source: string;
  status: 'live' | 'delayed' | 'unavailable';
}

/** Sumber data pasar yang tersedia dan terverifikasi di kode produksi. */
const MARKET_ASSETS: Array<{
  symbol: AssetSymbol;
  name: string;
  display: string;
}> = [
  { symbol: 'BTCUSD', name: 'Bitcoin', display: 'BTC/USD' },
  { symbol: 'ETHUSD', name: 'Ethereum', display: 'ETH/USD' },
  { symbol: 'XAUUSD', name: 'Gold', display: 'XAU/USD' },
  { symbol: 'XAGUSD', name: 'Silver', display: 'XAG/USD' },
];

function formatPrice(value: number, symbol: AssetSymbol): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: priceFractionDigits(symbol),
    maximumFractionDigits: priceFractionDigits(symbol),
  });
}

function formatTimestamp(ts: number | null): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

/**
 * Ambil kuat harga real untuk satu aset.
 * - Binance (BTC, ETH, XAU via PAXG): klines 1 jam → harga + perubahan + stempel waktu.
 * - XAG: harga spot gold-api.com → harga + stempel waktu (perubahan pada segarnya tersedia).
 * Tidak pernah membuat data palsu — gagal → status 'unavailable'.
 */
function useMarketQuotes(): MarketQuote[] {
  const [quotes, setQuotes] = useState<MarketQuote[]>(
    MARKET_ASSETS.map((a) => ({
      symbol: a.symbol,
      name: a.name,
      display: a.display,
      price: null,
      changePct: null,
      timestamp: null,
      source: '',
      status: 'unavailable',
    })),
  );

  const previousPrice = useRef<Record<string, number>>({});

  const fetchQuotes = useCallback(async () => {
    const results = await Promise.allSettled(
      MARKET_ASSETS.map(async (asset) => {
        const binance = binanceSymbolFor(asset.symbol);
        if (binance) {
          const candles = await fetchKlines(asset.symbol, '1h', 200);
          if (candles.length < 2) {
            return {
              ...asset,
              price: null,
              changePct: null,
              timestamp: null,
              source: 'Binance',
              status: 'unavailable' as const,
            };
          }
          const last = candles[candles.length - 1];
          const prev = candles[candles.length - 2];
          const changePct = ((last.close - prev.close) / prev.close) * 100;
          return {
            ...asset,
            price: last.close,
            changePct,
            timestamp: last.time,
            source: 'Binance',
            status: 'live' as const,
          };
        }
        // XAG — Binance tidak menyediakan pasangan perak. Gunakan spot gold-api.com.
        const spot = await fetchMetalSpot(asset.symbol as AssetSymbol);
        if (!spot) {
          return {
            ...asset,
            price: null,
            changePct: null,
            timestamp: null,
            source: 'gold-api.com',
            status: 'unavailable' as const,
          };
        }
        const prev = previousPrice.current[asset.symbol];
        const changePct =
          prev && prev > 0 ? ((spot.price - prev) / prev) * 100 : null;
        previousPrice.current[asset.symbol] = spot.price;
        return {
          ...asset,
          price: spot.price,
          changePct,
          timestamp: spot.at,
          source: spot.source,
          status: 'live' as const,
        };
      }),
    );

    setQuotes(
      results.map((result, index) => {
        if (result.status === 'rejected') {
          return {
            ...MARKET_ASSETS[index],
            price: null,
            changePct: null,
            timestamp: null,
            source: MARKET_ASSETS[index].symbol === 'XAGUSD' ? 'gold-api.com' : 'Binance',
            status: 'unavailable' as const,
          };
        }
        return result.value;
      }),
    );
  }, []);

  useEffect(() => {
    void fetchQuotes();
    const timer = setInterval(() => void fetchQuotes(), 60_000);
    return () => clearInterval(timer);
  }, [fetchQuotes]);

  return quotes;
}

function StatusBadge({ status }: { status: MarketQuote['status'] }) {
  const config: Record<MarketQuote['status'], { label: string; color: string }> = {
    live: { label: 'Live', color: 'text-up bg-up/10' },
    delayed: { label: 'Delayed', color: 'text-accent-primary bg-accent-primary/10' },
    unavailable: { label: 'Data unavailable', color: 'text-text-tertiary bg-text-tertiary/10' },
  };
  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] border ${
      c.color.split(' ')[1]
    } ${c.color.split(' ')[0]}`}>
      <span
        className="w-1.5 h-1.5 rounded-full bg-current"
        style={
          status === 'live'
            ? { animation: 'pulse-soft 2s ease-in-out infinite' }
            : undefined
        }
      />
      {c.label}
    </span>
  );
}

function MarketCard({ quote }: { quote: MarketQuote }) {
  const isUp = quote.changePct !== null && quote.changePct > 0;
  const isDown = quote.changePct !== null && quote.changePct < 0;
  const hasData = quote.price !== null && quote.changePct !== null;

  return (
    <article
      className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 transition-colors hover:border-white/[0.12]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.03]">
            <Layout size={16} strokeWidth={1.6} className="text-text-secondary" />
          </div>
          <div>
            <p className="text-xs font-semibold text-text-primary">{quote.display}</p>
            <p className="mt-0.5 text-[10px] text-text-tertiary">{quote.name}</p>
          </div>
        </div>
        <StatusBadge status={quote.status} />
      </div>

      <div className="mt-4 flex items-end gap-2">
        {hasData ? (
          <>
            <span className="font-mono font-semibold tabular-nums text-text-primary">
              ${formatPrice(quote.price!, quote.symbol)}
            </span>
            <span
              className={`text-xs font-semibold tabular-nums ${
                isUp ? 'text-up' : isDown ? 'text-down' : 'text-text-tertiary'
              }`}
            >
              {isUp ? '+' : ''}{quote.changePct!.toFixed(2)}%
            </span>
          </>
        ) : (
          <span className="font-mono text-text-tertiary">—</span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-text-tertiary">
        <Clock size={10} className="text-text-tertiary" strokeWidth={1.6} />
        <span>{quote.source}</span>
        <span className="h-0.5 w-0.5 rounded-full bg-white/10" aria-hidden="true" />
        <time dateTime={quote.timestamp ? new Date(quote.timestamp * 1000).toISOString() : undefined}>
          {formatTimestamp(quote.timestamp)}
        </time>
      </div>
    </article>
  );
}

/**
 * Halaman utama `/` — produk pertama.
 *
 * Daily Signal tetap tersedia sebagai saluran penelitian melalui "/research",
 * tetapi tidak lagi mendominasi identitas merek seluruhnya.
 */
export function HomePage() {
  const posts = getAllPosts();
  const featured = posts[0];
  const latest = posts.slice(1);
  const quotes = useMarketQuotes();

  useSeo({
    title: 'BlackVant — Signal, Not Noise. AI Market Intelligence for Crypto, Gold & Global Markets',
    description:
      'Independent AI market intelligence platform. Understand crypto, gold and global markets beyond the noise. Explore AI-powered market analysis, real-time intelligence and risk-focused research in one unified terminal.',
    path: '/',
    type: 'website',
    organization: {
      name: 'BlackVant',
      url: 'https://blackvant.space/',
      logo: 'https://blackvant.space/branding/logo-mark.png',
      email: 'support@blackvant.space',
      sameAs: [],
    },
  });

  const categoryLabel = (tags: string[]): string => {
    const map: Record<string, string> = {
      crypto: 'Crypto Intelligence',
      bitcoin: 'Crypto Intelligence',
      altcoins: 'Crypto Intelligence',
      etf: 'Crypto Intelligence',
      gold: 'Precious Metals',
      silver: 'Precious Metals',
      macro: 'Macro Intelligence',
      'central banks': 'Macro Intelligence',
      'real yields': 'Macro Intelligence',
      'risk management': 'Trading & Risk',
      trading: 'Trading & Risk',
      education: 'Trading & Risk',
      'market structure': 'Trading & Risk',
      'market news': 'Markets',
    };
    const tag = tags[0]?.trim().toLowerCase();
    return map[tag] || categoryFor(tags);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#how-it-works"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to how it works
        </a>

        <ProductNav />

        <main>
          {/* ══════════ Section 1 — Premium Hero ══════════ */}
          <section id="hero" className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_75%_65%_at_55%_0%,#000_15%,transparent_100%)]" />
              <div className="absolute -top-48 right-[-10%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.14),transparent_66%)] blur-2xl" />
              <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg-base" />
            </div>

            <div className="mx-auto max-w-7xl px-5 pb-24 pt-20 sm:px-8 sm:pb-28 sm:pt-24 lg:pb-32 lg:pt-28">
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="max-w-2xl lg:max-w-3xl"
              >
                <motion.p
                  variants={fadeUp}
                  className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-accent-primary"
                >
                  <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                  Independent Market Intelligence
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="mt-6 text-balance text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] text-text-primary sm:text-[4.2rem] lg:text-[5rem]"
                >
                  Understand the Market.
                  <br />
                  <span className="text-gold-gradient">Beyond the Noise.</span>
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-8 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  AI-Powered Intelligence for Crypto, Gold &amp; Global Markets.
                </motion.p>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[14px] leading-relaxed text-white/50 sm:text-[15px]"
                >
                  Turn complex market data into clearer insights. Explore AI-powered market analysis,
                  real-time market intelligence and risk-focused research in one unified platform.
                </motion.p>

                <motion.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    href="/app"
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                  >
                    {HERO_CTA_PRIMARY}
                    <ArrowUpRight
                      size={16}
                      strokeWidth={2.2}
                      className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </a>
                  <a
                    href="/research"
                    className="group inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary backdrop-blur transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
                  >
                    {HERO_CTA_SECONDARY}
                  </a>
                </motion.div>

                <motion.p variants={fadeUp} className="mt-6 text-[11px] text-white/40">
                  Independent Market Intelligence · Risk-Focused Analysis
                </motion.p>
              </motion.div>
            </div>
          </section>

          {/* ══════════ Section 2 — Market Overview ══════════ */}
          <section id="markets" className="relative scroll-mt-24 border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Market overview"
                title="Markets under watch"
                description="Spot prices from verified exchange feeds. Data source, freshness and status are shown for every asset — nothing is simulated unless labelled."
              />

              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {quotes.map((quote) => (
                  <MarketCard key={quote.symbol} quote={quote} />
                ))}
              </div>

              <p className="mt-8 text-[10px] leading-relaxed text-text-tertiary">
                BTC, ETH and XAU are streamed live from Binance (XAU via PAXG/USDT). XAG spot is
                sourced from gold-api.com. Prices refresh automatically. Where a feed cannot be
                reached, the asset is marked unavailable — no price is ever fabricated. Data may be
                delayed during exchange maintenance.
              </p>
            </div>
          </section>

          {/* ══════════ Section 3 — The BLACKVANT Intelligence System ══════════ */}
          <section id="intelligence" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="The BLACKVANT intelligence system"
                title="One intelligence layer across every market"
                description="Three components work together: a neural engine that explains market moves, a unified data layer across asset classes, and a vault to monitor, simulate and manage trading risk."
              />

              <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Neural Market Engine',
                    eyebrow: 'A. Explainable intelligence',
                    body:
                      'Transforms complex market data into explainable intelligence — reading price action, liquidity, volatility and market sentiment, with AI-generated market commentary that shows its reasoning.',
                    icon: Sparkles,
                  },
                  {
                    title: 'Real-Time Data Infrastructure',
                    eyebrow: 'B. Unified data layer',
                    body:
                      'One intelligence layer across cryptocurrency, precious metals, energy and global financial markets. Feeds are labelled live, delayed or unavailable — never presented as live when they are not.',
                    icon: Layout,
                  },
                  {
                    title: 'Alpha Vault',
                    eyebrow: 'C. Risk & simulation',
                    body:
                      'Monitor, simulate and manage trading risk. Trading simulation, portfolio intelligence, risk controls and P&amp;L monitoring in one place. Real execution only where actually implemented and operational.',
                    icon: ShieldCheck,
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary mb-4">
                      <item.icon size={17} strokeWidth={1.6} />
                    </div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary mb-2">
                      {item.eyebrow}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">
                      {item.body}
                    </p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* ══════════ Section 4 — How BLACKVANT Works ══════════ */}
          <section id="how-it-works" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="How BLACKVANT works"
                title="From signal to decision"
                description="A clear four-step journey for reading markets, analysing conditions and managing risk."
              />

              <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: '01',
                    title: 'Discover',
                    icon: Layout,
                    body:
                      'Access market information and financial data across crypto, gold and global markets in one unified view.',
                  },
                  {
                    step: '02',
                    title: 'Analyze',
                    icon: Sparkles,
                    body:
                      'Let the AI intelligence system interpret market conditions — price action, liquidity, volatility and sentiment — into explainable signals.',
                  },
                  {
                    step: '03',
                    title: 'Monitor',
                    icon: ShieldCheck,
                    body:
                      'Follow market signals, risk conditions and portfolio information through the Alpha Vault and real-time data layer.',
                  },
                  {
                    step: '04',
                    title: 'Manage',
                    icon: BookOpen,
                    body:
                      'Use available analysis, simulation and execution tools to make better-informed trading decisions.',
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary mb-4">
                      <item.icon size={16} strokeWidth={1.6} />
                    </div>
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-accent-primary/20 bg-accent-primary/[0.08] text-[10px] font-semibold text-accent-primary">
                      {item.step}
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* ══════════ Section 5 — Research & Market Intelligence ══════════ */}
          <section id="research" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-[1fr_320px] lg:items-start">
                <div className="max-w-2xl">
                  <SectionHeading
                    eyebrow="Research &amp; market intelligence"
                    title="The Daily Signal — market briefings"
                    description="Independent crypto, gold and macro briefings written for traders who want context before conviction. Organised by category with real publication dates and reading times."
                  />
                  <p className="mt-6 text-[13px] leading-relaxed text-white/55">
                    Daily Signal remains an important research channel. Every briefing separates
                    observation from interpretation and ends with risk — never a promise.
                  </p>
                </div>

                <aside className="hidden lg:block flex flex-col gap-4">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary mb-3">
                      Categories
                    </p>
                    <ul className="space-y-2">
                      {[
                        'Crypto Intelligence',
                        'Precious Metals',
                        'Macro Intelligence',
                        'Trading &amp; Risk',
                        'AI Financial Technology',
                      ].map((label) => (
                        <li key={label}>
                          <a
                            href="/research"
                            className="block text-[13px] text-white/55 transition-colors hover:text-text-primary"
                          >
                            {label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              </div>

              {/* Featured */}
              {featured && (
                <section className="mt-16 border-t border-white/[0.07] pt-10 sm:pt-14">
                  <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                        Featured research
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                        {featured.title}
                      </h2>
                    </div>
                    <a
                      href={postUrl(featured)}
                      className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-primary transition-colors hover:text-text-primary"
                    >
                      Read briefing <span aria-hidden="true">→</span>
                    </a>
                  </div>

                  <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <motion.article
                      key={featured.slug}
                      variants={fadeUp}
                      className="group overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 mb-4">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-sm border border-accent-primary/25 bg-accent-primary/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-primary"
                        >
                          {categoryLabel(featured.tags)}
                        </span>
                        <time
                          dateTime={featured.date}
                          className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30"
                        >
                          {formatBlogDateCompact(featured.date)}
                        </time>
                      </div>
                      <h3 className="mt-1 text-[16px] font-semibold leading-snug tracking-[-0.02em] text-text-primary transition-colors group-hover:text-accent-highlight">
                        {featured.title}
                      </h3>
                      <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-white/55">
                        {featured.description}
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                        <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-white/30">
                          <span>{postedBy(featured.author)}</span>
                          <span className="h-0.5 w-0.5 rounded-full bg-white/15" aria-hidden="true" />
                          <span>{formatBlogDate(featured.date)}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-white/30">
                          {featured.readingMinutes} min read
                        </span>
                      </div>
                    </motion.article>

                    {latest.slice(0, 2).map((post) => (
                      <motion.article
                        key={post.slug}
                        variants={fadeUp}
                        className="group overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                      >
                        <div className="flex flex-wrap items-center gap-2.5 mb-4">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-sm border border-accent-primary/25 bg-accent-primary/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-primary"
                          >
                            {categoryLabel(post.tags)}
                          </span>
                          <time
                            dateTime={post.date}
                            className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30"
                          >
                            {formatBlogDateCompact(post.date)}
                          </time>
                        </div>
                        <h3 className="mt-1 text-[15px] font-semibold leading-snug tracking-[-0.02em] text-text-primary transition-colors group-hover:text-accent-highlight">
                          {post.title}
                        </h3>
                        <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-white/55">
                          {post.description}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                          <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-white/30">
                            <span>{postedBy(post.author)}</span>
                            <span className="h-0.5 w-0.5 rounded-full bg-white/15" aria-hidden="true" />
                            <span>{formatBlogDate(post.date)}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-white/30">
                            {post.readingMinutes} min read
                          </span>
                        </div>
                      </motion.article>
                    ))}
                  </div>

                  {latest.length > 2 && (
                    <div className="mt-8 flex justify-end">
                      <a
                        href="/research"
                        className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-primary transition-colors hover:text-text-primary"
                      >
                        View all briefings
                        <ChevronRight size={14} strokeWidth={2} />
                      </a>
                    </div>
                  )}
                </section>
              )}
            </div>
          </section>

          {/* ══════════ Section 6 — Trust & Transparency ══════════ */}
          <section id="trust" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Trust &amp; transparency"
                title="Independent by design"
                description="BlackVant is an independent market intelligence platform. We do not claim certifications, regulatory approvals or external audits unless documentary evidence exists."
              />

              <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Independent platform',
                    body:
                      'BlackVant operates as an independent market intelligence platform and is not affiliated with any financial institution, broker, or investment fund.',
                    icon: ShieldCheck,
                  },
                  {
                    title: 'AI methodology',
                    body:
                      'Signals are generated by models that read price action, liquidity, volatility and sentiment. Outputs are explainable and probabilistic — never guaranteed predictions.',
                    icon: Sparkles,
                  },
                  {
                    title: 'Market data limitations',
                    body:
                      'Market data comes from verified spot feeds and public exchanges. Feeds are labelled live, delayed or unavailable. Prices may be delayed during exchange maintenance.',
                    icon: Layout,
                  },
                  {
                    title: 'Risk management',
                    body:
                      'Trading involves substantial risk of loss, including loss of capital. Past performance and simulated results are not guarantees of future results. Position sizing and stop discipline matter.',
                    icon: ShieldCheck,
                  },
                  {
                    title: 'Security practices',
                    body:
                      'User authentication is handled by Supabase Auth. API keys for real trading, where configured, are encrypted at rest and never exposed to the browser.',
                    icon: ShieldCheck,
                  },
                  {
                    title: 'Privacy &amp; terms',
                    body:
                      'Read our Privacy Policy and Terms of Service for how data is collected, used and protected.',
                    icon: Mail,
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary mb-4">
                      <item.icon size={16} strokeWidth={1.6} />
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>

              <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-white/[0.06] pt-8">
                <a
                  href="/privacy"
                  className="text-[12px] text-white/55 transition-colors hover:text-text-primary"
                >
                  Privacy Policy
                </a>
                <a
                  href="/terms"
                  className="text-[12px] text-white/55 transition-colors hover:text-text-primary"
                >
                  Terms of Service
                </a>
                <a
                  href="/app"
                  className="text-[12px] font-semibold text-text-primary transition-colors hover:text-accent-primary"
                >
                  Open the terminal{' '}
                  <ArrowUpRight size={14} strokeWidth={2.2} />
                </a>
              </div>
            </div>
          </section>

          {/* ══════════ Section 7 — Final Conversion ══════════ */}
          <section id="conversion" className="relative overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="absolute left-1/2 top-1/2 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.06),transparent_70%)] blur-3xl" />
            </div>

            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
              <div className="relative overflow-hidden rounded-2xl border border-accent-primary/20 bg-[linear-gradient(115deg,rgba(255,184,0,0.10),rgba(255,184,0,0.02)_42%,rgba(7,7,10,0.45))] p-8 sm:p-12">
                <div className="landing-grid absolute inset-0 opacity-15" aria-hidden="true" />
                <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-xl">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent-primary">
                      From insight to decision
                    </p>
                    <h2 className="mt-2.5 text-balance text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
                      Make Better-Informed Market Decisions.
                    </h2>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/50">
                      Explore an intelligence platform designed to help traders understand market
                      conditions, evaluate risks and make more informed decisions.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2.5 sm:items-end sm:flex-row">
                    <a
                      href="/app"
                      className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                    >
                      {FINAL_CTA_PRIMARY}
                      <ArrowUpRight
                        size={16}
                        strokeWidth={2.2}
                        className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </a>
                    <a
                      href="mailto:support@blackvant.space?subject=BlackVant%20contact%20request"
                      className="group inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary backdrop-blur transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
                    >
                      <Mail size={16} strokeWidth={1.8} className="text-white/50 transition-colors group-hover:text-accent-primary" />
                      {FINAL_CTA_SECONDARY}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </MotionConfig>
  );
}

function postedBy(author: string): string {
  return `By ${author}`;
}

export default HomePage;
