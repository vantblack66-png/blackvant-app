import { MotionConfig, motion } from 'framer-motion';
import { Layout, ArrowUpRight, ShieldCheck, Clock } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

export function RiskManagementPage() {
  useSeo({
    title: 'Trading Risk Management — Position Sizing & Portfolio Risk | BlackVant',
    description:
      'BlackVant trading risk education: position sizing strategy, portfolio risk management, volatility analysis and stop placement. Risk-first framework for traders.',
    path: '/education/risk-management',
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
          href="#risk-management"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to risk management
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
                  Trading & Risk Education
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="mt-6 text-balance text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[4.2rem] lg:text-[5rem]"
                >
                  Risk-first trading education
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  Position sizing, stop placement, portfolio heat, correlation and volatility
                  analysis. Practical frameworks for surviving and compounding in volatile markets.
                </motion.p>

                <motion.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    href="/blog/2026-10-21-position-sizing-volatile-markets"
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                  >
                    Read position sizing guide
                    <ArrowUpRight size={16} strokeWidth={2.2} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </a>
                  <a
                    href="/app"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary backdrop-blur transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
                  >
                    Open terminal
                  </a>
                </motion.div>
              </motion.div>
            </div>
          </section>

          <section id="risk-management" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Frameworks"
                title="Risk management essentials"
                description="Core concepts every trader should understand before sizing a position."
              />

              <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Position sizing',
                    body: 'Derive position size from account risk and stop distance — not from conviction.',
                    icon: ShieldCheck,
                  },
                  {
                    title: 'Portfolio heat',
                    body: 'Cap total risk across open positions and manage correlated exposure.',
                    icon: Layout,
                  },
                  {
                    title: 'Volatility adjustment',
                    body: 'Size stops and positions using ATR and volatility percentiles, not fixed percentages.',
                    icon: Clock,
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
                    <h3 className="mt-1 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          <section className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-6 sm:p-8">
                <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-down mb-3">
                  <ShieldCheck size={13} strokeWidth={1.8} className="text-accent-down" />
                  Risk disclosure
                </p>
                <p className="text-[11px] leading-relaxed text-white/50">
                  Trading involves substantial risk of loss, including loss of capital. Position
                  sizing and stop discipline are the trader\u2019s responsibility. Past performance
                  and simulated results are not guarantees of future results. This is market
                  education, not financial advice.
                </p>
              </div>
            </div>
          </section>

          <LandingFooter />
        </main>
      </div>
    </MotionConfig>
  );
}

export default RiskManagementPage;
