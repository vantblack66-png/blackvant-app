import { MotionConfig, motion } from 'framer-motion';
import { ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

/**
 * Halaman produk `/platform`.
 *
 * Jelaskan apa yang sebenarnya disediakan BLACKVANT, diorganisir sekitar:
 * gambaran produk, Mesin Pasar Neural, infrastruktur data, Alpha Vault,
 * proses analisis AI, manajemen risiko, arsitektur keamanan, ketersediaan
 * produk, akses beta / kontak demo, dan pengungkapan risiko.
 *
 * Klaim yang tidak dapat diverifikasi ditandai sebagai ilustratif; klaim
 * sertifikasi (SOC 2, ISO, GDPR sebagai jaminan) dihapus karena tidak ada
 * bukti dokumentasi di kode produksi.
 */
export const LandingPage: React.FC = () => {
  useSeo({
    title: 'BlackVant Platform — AI Market Intelligence for Crypto, Gold & Global Markets',
    description:
      'BlackVant is an independent AI market intelligence platform. Explore the Neural Market Engine, real-time data infrastructure and Alpha Vault for trading simulation and risk management.',
    path: '/platform',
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
          href="#product-overview"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to product overview
        </a>

        <ProductNav />

        <main>
          {/* ══════════ Hero ══════════ */}
          <section id="platform-hero" className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_75%_65%_at_55%_0%,#000_15%,transparent_100%)]" />
              <div className="absolute -top-48 right-[-10%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.14),transparent_66%)] blur-2xl" />
              <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg-base" />
            </div>

            <div className="mx-auto max-w-7xl px-5 pb-24 pt-20 sm:px-8 sm:pb-28 sm:pt-24 lg:pb-32 lg:pt-28">
              <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="max-w-2xl lg:max-w-3xl">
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
                  AI Market Intelligence for Crypto, Gold &amp; Global Markets.
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-8 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  Turn complex market data into clearer insights. BlackVant combines a neural market
                  engine, unified real-time data, and a risk-focused Alpha Vault in one unified
                  terminal.
                </motion.p>

                <motion.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    href="/app"
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                  >
                    Launch Terminal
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
                    Explore Research
                  </a>
                </motion.div>

                <motion.p variants={fadeUp} className="mt-6 text-[11px] text-white/40">
                  Independent Market Intelligence · Risk-Focused Analysis · Not financial advice
                </motion.p>
              </motion.div>
            </div>
          </section>

          {/* ══════════ 1. Product overview ══════════ */}
          <section id="product-overview" className="relative scroll-mt-24 border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Product overview"
                title="What BLACKVANT provides"
                description="An independent AI market intelligence platform for traders who need context before conviction — crypto, precious metals and global markets in one terminal."
              />
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Market intelligence',
                    body:
                      'Cryptocurrency, precious metals and global macroeconomic research, with market data interpretation in one place.',
                  },
                  {
                    title: 'AI intelligence',
                    body:
                      'Neural Market Engine for explainable market analysis, market alerts and intelligence signals.',
                  },
                  {
                    title: 'Trading infrastructure',
                    body:
                      'Alpha Vault for trading simulation, portfolio monitoring and risk controls. Real execution only where actually implemented and operational.',
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <h3 className="mt-0 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* ══════════ 2-4. Core components ══════════ */}
          <section id="core-components" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Core components"
                title="The BLACKVANT intelligence system"
                description="Three components work together to turn market data into clearer, risk-aware insight."
              />
              <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Neural Market Engine',
                    body:
                      'Transforms complex market data into explainable intelligence — price action, liquidity, volatility and market sentiment, with AI-generated market commentary.',
                    status: 'Operational',
                  },
                  {
                    title: 'Real-Time Data Infrastructure',
                    body:
                      'One intelligence layer across cryptocurrency, precious metals, energy and global financial markets. Feeds are labelled live, delayed or unavailable.',
                    status: 'Live where verified',
                  },
                  {
                    title: 'Alpha Vault',
                    body:
                      'Monitor, simulate and manage trading risk — trading simulation, portfolio intelligence, risk controls and P&amp;L monitoring.',
                    status: 'Operational (simulation)',
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <div className="flex items-baseline gap-2 mb-4">
                      <h3 className="text-sm font-semibold text-text-primary">{item.title}</h3>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-primary">
                        {item.status}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* ══════════ 5-6. AI analysis process & risk management ══════════ */}
          <section id="ai-risk" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
                <div>
                  <SectionHeading
                    eyebrow="AI analysis process"
                    title="How analysis works"
                    description="Market data is interpreted by the Neural Market Engine into explainable, probabilistic signals — never guaranteed predictions."
                  />
                  <ul className="mt-8 space-y-4 text-[13px] leading-relaxed text-white/55">
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>Price action, liquidity, volatility and sentiment are scored per opportunity.</span>
                    </li>
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>AI-generated commentary explains the reasoning behind each signal.</span>
                    </li>
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>Outputs are probabilistic; confidence is shown, not promised.</span>
                    </li>
                  </ul>
                </div>
                <div>
                  <SectionHeading
                    eyebrow="Risk management"
                    title="Risk-first by design"
                    description="Trading involves substantial risk of loss, including loss of capital. Simulated results are not guarantees of future performance."
                  />
                  <ul className="mt-8 space-y-4 text-[13px] leading-relaxed text-white/55">
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>Alpha Vault simulation keeps simulated credits separate from real funds.</span>
                    </li>
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>Real trading, where available, uses your own Binance spot API key with withdrawal disabled.</span>
                    </li>
                    <li className="flex gap-3">
                      <ShieldCheck size={14} className="shrink-0 text-accent-primary mt-0.5" />
                      <span>Position sizing and stop discipline are the trader's responsibility.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* ══════════ 7. Security architecture ══════════ */}
          <section id="security" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Security architecture"
                title="Security without overclaiming"
                description="BlackVant does not claim SOC 2 certification, regulatory approval or external audits unless documentary evidence exists."
              />
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Authentication',
                    body: 'User accounts are handled by Supabase Auth (email/password, session management).',
                  },
                  {
                    title: 'API keys',
                    body:
                      'Real-trading API keys, where configured, are encrypted at rest and never exposed to the browser.',
                  },
                  {
                    title: 'Payments',
                    body:
                      'Top-ups via Dodo (card) and NOWPayments (crypto). Taxes and gateway fees are recorded, not credited.',
                  },
                ].map((item) => (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 transition-colors hover:border-white/[0.12]"
                  >
                    <h3 className="mt-0 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/55">{item.body}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* ══════════ 8-10. Availability, beta/demo, risk disclosure ══════════ */}
          <section id="availability" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-start">
                <div>
                  <SectionHeading
                    eyebrow="Product availability"
                    title="What is available now"
                    description="The dashboard, AI chat, market data and Alpha Vault simulation are available. Beta access and demo requests via contact."
                  />
                  <ul className="mt-6 space-y-3 text-[13px] leading-relaxed text-white/55">
                    <li className="flex gap-2">
                      <span className="text-accent-primary">✓</span>
                      <span>Market data (Binance, gold-api.com) — live where verified</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="text-accent-primary">✓</span>
                      <span>AI chat (DeepSeek via secure proxy)</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="text-accent-primary">✓</span>
                      <span>Alpha Vault trading simulation</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="text-accent-primary">—</span>
                      <span>Real trading — only where the secure backend is connected</span>
                    </li>
                  </ul>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary mb-3">
                    Beta access &amp; demo
                  </p>
                  <p className="mb-4 text-[13px] leading-relaxed text-white/55">
                    Request a demo or discuss beta access with the team.
                  </p>
                  <a
                    href="mailto:support@blackvant.space?subject=BlackVant%20demo%20request"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-accent-primary/30 bg-accent-primary/[0.06] px-5 py-3 text-xs font-semibold text-accent-primary transition-colors hover:bg-accent-primary/[0.12]"
                  >
                    <Mail size={15} strokeWidth={1.8} />
                    Contact Our Team
                  </a>
                </div>
              </div>

              <div className="mt-12 rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-5 sm:p-6">
                <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-down">
                  <ShieldCheck size={13} strokeWidth={1.8} className="text-accent-down" />
                  Risk disclosure
                </p>
                <p className="mt-3 max-w-2xl text-[11px] leading-relaxed text-white/50">
                  BlackVant provides market intelligence software and technology infrastructure, not
                  investment advice. Nothing on this page is an offer to buy or sell any asset. Trading
                  crypto, gold and other markets involves substantial risk of loss, including loss of
                  capital. Past performance and simulated results are not guarantees of future results.
                  Performance figures shown are illustrative or backtested and are not verified
                  operational results.
                </p>
              </div>
            </div>
          </section>

          {/* Supporting affiliate channel (secondary, not primary identity) */}
          <section className="relative border-t border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Affiliate programme"
                title="Share the signal"
                description="Earn AI credits and cash commissions when your network tops up. A supporting growth channel — not the primary identity of BLACKVANT."
              />
              <p className="mt-6 text-[13px] leading-relaxed text-white/55">
                Every account receives a unique referral link. Commissions are paid only when a
                referred user makes a real top-up — sign-ups alone do not qualify. Commission
                percentages and referral logic are unchanged.
              </p>
              <a
                href="/affiliate"
                className="mt-6 inline-flex items-center gap-2 text-[12px] font-semibold text-accent-primary transition-colors hover:text-text-primary"
              >
                View affiliate programme <span aria-hidden="true">→</span>
              </a>
            </div>
          </section>

        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
};

export default LandingPage;
