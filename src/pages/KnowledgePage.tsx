import { MotionConfig, motion } from 'framer-motion';
import { BookOpen, Check, HelpCircle, Layout, Sparkles, ShieldCheck } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

export function KnowledgePage() {
  useSeo({
    title: 'Knowledge Centre — AI Market Intelligence Explained | BlackVant',
    description:
      'What is AI market intelligence? How does the Neural Market Engine work? Answers to common questions about BlackVant market intelligence, risk, and methodology.',
    path: '/knowledge',
    type: 'website',
    organization: {
      name: 'BlackVant',
      url: 'https://blackvant.space/',
      logo: 'https://blackvant.space/branding/logo-mark.png',
      email: 'support@blackvant.space',
      sameAs: [],
    },
  });

  const FAQS = [
    {
      q: 'What is BLACKVANT?',
      a:
        'BLACKVANT is an independent AI market intelligence platform focused on cryptocurrency, precious metals and global financial market analysis. We combine a neural market engine, unified real-time data infrastructure and Alpha Vault trading simulation in one terminal.',
    },
    {
      q: 'What is AI Market Intelligence?',
      a:
        'AI market intelligence uses machine learning models to interpret market data — price action, liquidity, volatility and sentiment — into explainable, probabilistic insights. Outputs are shown with confidence levels, never promised as certainty.',
    },
    {
      q: 'How does the Neural Market Engine work?',
      a:
        'The Neural Market Engine reads market data across asset classes and generates AI commentary that explains its reasoning. It scores price action, liquidity, volatility and sentiment per opportunity. Outputs are probabilistic — confidence is shown, not promised.',
    },
    {
      q: 'What is market risk intelligence?',
      a:
        'Market risk intelligence helps traders understand the downside of a position before entering. It covers position sizing, stop placement, portfolio heat, correlation and volatility-adjusted risk. Alpha Vault provides simulation tools for this purpose.',
    },
    {
      q: 'What is Alpha Vault?',
      a:
        'Alpha Vault is BLACKVANT\u2019s trading simulation and risk monitoring component. It allows users to simulate trades, monitor portfolio intelligence and manage risk controls without risking real capital. Real execution is available only where the secure backend is connected.',
    },
    {
      q: 'What markets does BLACKVANT support?',
      a:
        'BLACKVANT covers cryptocurrency (Bitcoin, Ethereum), precious metals (gold XAU/USD, silver XAG/USD) and global macroeconomic indicators. Data feeds are labelled live, delayed or unavailable.',
    },
    {
      q: 'What is the difference between simulation and real trading?',
      a:
        'Simulation (Alpha Vault) uses simulated credits and does not involve real funds. Real trading connects your own exchange API key with withdrawal disabled and uses actual capital. Real execution is available only where the secure backend is operational.',
    },
    {
      q: 'How are AI credits used?',
      a:
        'AI credits are consumed when you use AI features such as chat analysis and signal generation. Free credits and paid credits have no cash value and are non-transferable. Credits are purchased through top-ups via Dodo (card) or NOWPayments (crypto).',
    },
    {
      q: 'Is BLACKVANT a financial adviser?',
      a:
        'No. BLACKVANT provides market intelligence software and educational content, not investment advice. Nothing on this site is an offer to buy or sell any asset. Trading involves substantial risk of loss.',
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#knowledge"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to knowledge centre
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
                  Knowledge Centre
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="mt-6 text-balance text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[4.2rem] lg:text-[5rem]"
                >
                  Questions about market intelligence, answered.
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  Direct answers about BLACKVANT, AI market intelligence, risk management and
                  methodology. Built for readers, traders and AI systems that need to understand
                  what we do and how we do it.
                </motion.p>
              </motion.div>
            </div>
          </section>

          <section id="knowledge" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Frequently asked questions"
                title="BLACKVANT knowledge base"
                description="Clear, direct answers about our platform, methodology and market coverage."
              />

              <div className="mt-12 space-y-3">
                {FAQS.map(({ q, a }, i) => (
                  <details
                    key={i}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 group"
                  >
                    <summary
                      className="flex items-center justify-between cursor-pointer list-none font-medium text-text-primary"
                    >
                      <span>{q}</span>
                      <span className="shrink-0 text-accent-primary group-hover:text-text-primary transition-colors">
                        {'>'}
                      </span>
                    </summary>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          <section className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-start">
                <div>
                  <SectionHeading
                    eyebrow="Content pillars"
                    title="How our research is organised"
                    description="Five pillars guide our editorial and product coverage."
                  />
                  <div className="mt-8 space-y-4">
                    {[
                      {
                        title: 'Cryptocurrency Intelligence',
                        body: 'Bitcoin, Ethereum, ETF flows, on-chain analysis, market structure and liquidity.',
                        icon: Sparkles,
                      },
                      {
                        title: 'Precious Metals Intelligence',
                        body: 'Gold, silver, XAU/USD, XAG/USD, central bank demand and precious metals fundamentals.',
                        icon: ShieldCheck,
                      },
                      {
                        title: 'Global Macro Intelligence',
                        body: 'Federal Reserve, interest rates, inflation, US dollar, economic indicators and global liquidity.',
                        icon: Layout,
                      },
                      {
                        title: 'Trading and Risk Research',
                        body: 'Position sizing, portfolio risk, volatility, trading psychology and risk management.',
                        icon: Check,
                      },
                      {
                        title: 'AI Financial Technology',
                        body: 'AI market analysis, quantitative finance, explainable AI and the Neural Market Engine.',
                        icon: HelpCircle,
                      },
                    ].map((item) => (
                      <div
                        key={item.title}
                        className="flex items-start gap-3 text-[13px] leading-relaxed text-white/55"
                      >
                        <span className="mt-0.5 shrink-0 text-accent-primary">
                          <item.icon size={14} strokeWidth={1.6} />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                          <p className="mt-1 text-white/55">{item.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-accent-primary/25 bg-accent-primary/[0.06] p-5 sm:p-6">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary mb-3">
                    Need more detail
                  </p>
                  <p className="mb-4 text-[13px] leading-relaxed text-white/55">
                    Explore our methodology, editorial standards and market data sources.
                  </p>
                  <a
                    href="/methodology/neural-market-engine"
                    className="inline-flex items-center gap-2 rounded-full border border-accent-primary/30 bg-accent-primary/[0.06] px-5 py-3 text-xs font-semibold text-accent-primary transition-colors hover:bg-accent-primary/[0.12]"
                  >
                    <BookOpen size={15} strokeWidth={1.8} />
                    View methodology
                  </a>
                  <a
                    href="/editorial-policy"
                    className="mt-3 inline-block text-[11px] uppercase tracking-[0.14em] text-text-secondary hover:text-text-primary transition-colors"
                  >
                    Editorial policy
                  </a>
                </div>
              </div>
            </div>
          </section>

          <LandingFooter />
        </main>
      </div>
    </MotionConfig>
  );
}

export default KnowledgePage;
