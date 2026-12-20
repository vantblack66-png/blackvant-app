import { MotionConfig, motion } from 'framer-motion';
import { BrainCircuit, Database, ShieldCheck, Link } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

export function NeuralMarketEnginePage() {
  useSeo({
    title: 'Neural Market Engine — AI Market Analysis Methodology | BlackVant',
    description:
      'How the BLACKVANT Neural Market Engine works: explainable AI market analysis, price action scoring, liquidity, volatility and sentiment interpretation.',
    path: '/methodology/neural-market-engine',
    type: 'website',
    organization: {
      name: 'BlackVant',
      url: 'https://blackvant.space/',
      logo: 'https://blackvant.space/branding/logo-mark.png',
      email: 'support@blackvant.space',
      sameAs: [],
    },
  });

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#methodology"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to methodology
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
                  Neural Market Engine
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  How BLACKVANT turns market data into explainable intelligence — price action,
                  liquidity, volatility and sentiment scored into probabilistic signals with
                  visible reasoning.
                </motion.p>
              </motion.div>
            </div>
          </section>

          <section id="methodology" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="How it works"
                title="From data to intelligence"
                description="Four stages transform raw market data into explainable AI commentary."
              />

              <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: '01',
                    title: 'Ingest',
                    body:
                      'Market data flows from Binance (crypto), gold-api.com (precious metals) and macro sources. Each feed is labelled live, delayed or unavailable.',
                    icon: Database,
                  },
                  {
                    step: '02',
                    title: 'Score',
                    body:
                      'The engine scores price action, liquidity, volatility and sentiment per opportunity. Each input is weighted by reliability and recency.',
                    icon: ShieldCheck,
                  },
                  {
                    step: '03',
                    title: 'Interpret',
                    body:
                      'AI-generated commentary explains the reasoning behind each signal. Outputs are probabilistic — confidence is shown, never promised.',
                    icon: BrainCircuit,
                  },
                  {
                    step: '04',
                    title: 'Deliver',
                    body:
                        'Intelligence reaches users through the dashboard, AI chat and research briefings. Simulated trading stays separate from real funds.',
                    icon: Link,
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

          <section className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 sm:p-8">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary mb-3">
                  Important limitations
                </p>
                <ul className="space-y-3 text-[13px] leading-relaxed text-white/55">
                  <li className="flex gap-2">
                    <span className="shrink-0 text-accent-down">⚠</span>
                    <span>Outputs are probabilistic, not guaranteed predictions.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 text-accent-down">⚠</span>
                    <span>Market data may be delayed during exchange maintenance.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 text-accent-down">⚠</span>
                    <span>AI commentary is analysis, not financial advice.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 text-accent-down">⚠</span>
                    <span>Simulated results do not represent actual trading performance.</span>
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

export default NeuralMarketEnginePage;
