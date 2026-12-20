import { MotionConfig, motion } from 'framer-motion';
import { Database, ShieldCheck } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

export function DataSourcesPage() {
  useSeo({
    title: 'Data Sources — BlackVant Market Data Transparency | BlackVant',
    description:
      'Where BLACKVANT market data comes from: Binance, gold-api.com, public exchanges and official publications. Feed status, timestamps and source attribution.',
    path: '/methodology/data-sources',
    type: 'website',
    organization: {
      name: 'BlackVant',
      url: 'https://blackvant.space/',
      logo: 'https://blackvant.space/branding/logo-mark.png',
      email: 'support@blackvant.space',
      sameAs: [],
    },
  });

  const SOURCES = [
    {
      name: 'Binance',
      type: 'Cryptocurrency market data',
      symbols: 'BTC/USD, ETH/USD, XAU/USD (via PAXG/USDT)',
      status: 'Live where verified',
      description: 'Spot klines and ticker data for cryptocurrency pairs. Feed status shown per asset.',
    },
    {
      name: 'gold-api.com',
      type: 'Precious metals spot data',
      symbols: 'XAU/USD, XAG/USD',
      status: 'Live where verified',
      description: 'Spot gold and silver prices. Used where Binance does not provide a pair.',
    },
    {
      name: 'Public exchanges',
      type: 'Market data infrastructure',
      symbols: 'Various',
      status: 'Public',
      description: 'Public exchange data for market context and reference prices.',
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#data-sources"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to data sources
        </a>

        <ProductNav />

        <main>
          <section className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_75%_60%_at_55%_0%,#000_15%,transparent_100%)]" />
              <div className="absolute -top-48 right-[-10%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.14),transparent_66%)] blur-2xl" />
            </div>

            <div className="mx-auto max-w-7xl px-5 pb-20 pt-20 sm:px-8 sm:pb-24 sm:pt-24 lg:pb-28 lg:pt-28">
              <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="max-w-3xl">
                <motion.p
                  variants={fadeUp}
                  className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-accent-primary"
                >
                  <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                  Methodology
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="mt-6 text-balance text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[4.2rem] lg:text-[5rem]"
                >
                  Market data sources
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  Transparency about where BLACKVANT market data originates, how it is labelled and
                  what limitations apply.
                </motion.p>
              </motion.div>
            </div>
          </section>

          <section id="data-sources" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Feeds"
                title="Data sources by asset class"
                description="Every feed is labelled live, delayed or unavailable. Nothing is presented as live when it is not."
              />

              <div className="mt-12">
                {SOURCES.map((source) => (
                  <div
                    key={source.name}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Database size={16} strokeWidth={1.6} className="text-accent-primary" />
                          <h3 className="text-sm font-semibold text-text-primary">{source.name}</h3>
                          <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-text-tertiary">
                            {source.type}
                          </span>
                        </div>
                        <p className="mb-4 text-[13px] leading-relaxed text-white/55">
                          {source.description}
                        </p>
                        <div className="space-y-2 text-[11px] uppercase tracking-[0.14em] text-white/40">
                          <div className="flex justify-between">
                            <span>Symbols</span>
                            <span className="text-text-primary font-mono">{source.symbols}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Status</span>
                            <span className="text-text-primary">{source.status}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-6 sm:p-8">
                <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-down mb-3">
                  <ShieldCheck size={13} strokeWidth={1.8} className="text-accent-down" />
                  Data limitations
                </p>
                <ul className="space-y-3 text-[13px] leading-relaxed text-white/55">
                  <li className="flex gap-2">
                    <span className="shrink-0 text-text-tertiary">•</span>
                    <span>Market data comes from public third-party feeds and may be delayed, incomplete or temporarily unavailable.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 text-text-tertiary">•</span>
                    <span>Indicators are calculated from that data and can be wrong.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 text-text-tertiary">•</span>
                    <span>You are solely responsible for your trading decisions and their outcomes.</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <LandingFooter />
        </main>
      </div>
    </MotionConfig>
  );
}

export default DataSourcesPage;
