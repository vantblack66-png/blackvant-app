import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BrainCircuit,
  Landmark,
  Mail,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, scaleIn, staggerContainer, VIEWPORT } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

/**
 * Halaman awam `/about`.
 *
 * Copy berdasarkan bukti yang tersimpan dalam kode produksi — tidak ada klaim
 * yang tidak dapat diverifikasi (win rate 87.4%, latensi 42ms, 1.2M sinyal/hari,
 * sertifikasi SOC 2 / ISO / GDPR sebagai jaminan) karena tidak ada dokumentasi
 * dukungan di repositori. Layanan pihak ketiga (Supabase Auth, Binance, gold-api,
 * DeepSeek, Dodo, NOWPayments) disebut sebagai dependensi, bukan jaminan BLACKVANT.
 */
export const AboutPage: React.FC = () => {
  useSeo({
    title: 'About BlackVant — Independent AI Market Intelligence Platform',
    description:
      'BlackVant is an independent AI market intelligence platform for crypto, gold and global markets. Built on Supabase Auth, real-time market data, neural analysis and Alpha Vault simulation.',
    path: '/about',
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
    <motion.div
      id="top"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
    >
      <ProductNav />

      <main>
        {/* ══════════ Hero ══════════ */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="landing-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_75%_65%_at_55%_0%,#000_15%,transparent_100%)]" />
            <div className="absolute -top-48 right-[-10%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.16),transparent_66%)] blur-2xl" />
            <div className="absolute left-[-16%] top-1/2 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.05),transparent_70%)] blur-3xl" />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg-base" />
          </div>

          <div className="mx-auto max-w-7xl px-5 pb-20 pt-20 sm:px-8 sm:pb-24 sm:pt-24 lg:pb-28 lg:pt-28">
            <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="max-w-4xl">
              <motion.p
                variants={fadeUp}
                className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-accent-primary"
              >
                <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                Independent market intelligence
              </motion.p>

              <motion.h1
                variants={fadeUp}
                className="mt-7 text-balance text-[2.7rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[3.6rem] lg:text-[4.2rem]"
              >
                About BLACKVANT.
              </motion.h1>

              <motion.p
                variants={fadeUp}
                className="mt-5 text-[1.15rem] font-medium tracking-[-0.02em] text-gold-gradient sm:text-[1.35rem]"
              >
                Market intelligence, not investment advice.
              </motion.p>

              <motion.p
                variants={fadeUp}
                className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
              >
                BlackVant is an independent AI market intelligence platform. We turn complex market
                data into clearer, risk-aware insight for traders in crypto, precious metals and global
                markets — without promising outcomes we cannot verify.
              </motion.p>

              <motion.div variants={fadeUp} className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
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
                  href="#mission"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary backdrop-blur transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
                >
                  Our mission
                </a>
              </motion.div>

              <motion.div
                variants={fadeUp}
                className="mt-10 flex flex-wrap gap-2.5 border-t border-white/[0.07] pt-6"
              >
                {[
                  'AI market intelligence',
                  'Risk-focused by design',
                  'Independent & unverified claims',
                ].map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-white/50"
                  >
                    <Sparkles size={11} className="text-accent-primary" />
                    {badge}
                  </span>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* ══════════ Mission ══════════ */}
        <section id="mission" className="relative scroll-mt-24 overflow-hidden border-t border-white/[0.05]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
              <motion.div variants={staggerContainer} initial="hidden" whileInView="visible" viewport={VIEWPORT}>
                <SectionHeading eyebrow="Mission" title="Why BLACKVANT exists" />
                <motion.p variants={fadeUp} className="mt-6 max-w-xl text-pretty text-sm leading-relaxed text-white/55 sm:text-[15px]">
                  Markets move faster than the tools most traders use. BlackVant was built to close that
                  gap — one intelligence layer across crypto, gold and global markets, with AI commentary
                  that explains its reasoning instead of hiding it.
                </motion.p>
                <motion.p variants={fadeUp} className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-white/55 sm:text-[15px]">
                  We do not guarantee profits, and we do not sell signals as certainty. Our goal is better
                  context before conviction, with risk controls visible at every step.
                </motion.p>
                <div className="mt-7 space-y-3">
                  {[
                    'Explainable AI commentary behind every signal.',
                    'Probabilistic outputs — confidence shown, never promised.',
                    'Simulated trading keeps risk separate from real funds.',
                    'Real execution only where the secure backend is connected.',
                  ].map((point) => (
                    <motion.div
                      key={point}
                      variants={fadeUp}
                      className="flex items-start gap-2.5 text-[12px] leading-relaxed text-white/60"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                        <ShieldCheck size={11} strokeWidth={2} />
                      </span>
                      {point}
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              <motion.div variants={scaleIn} initial="hidden" whileInView="visible" viewport={VIEWPORT} className="relative mx-auto w-full max-w-lg">
                <div className="relative aspect-square overflow-hidden rounded-[2rem] border border-accent-primary/20 bg-[radial-gradient(circle_at_50%_38%,rgba(255,184,0,0.15),rgba(21,24,33,0.55)_42%,rgba(7,7,10,0.92))] shadow-[0_0_80px_-24px_rgba(255,184,0,0.35)]">
                  <div className="landing-grid absolute inset-0 opacity-25" aria-hidden="true" />
                  <div className="absolute inset-[12%] rounded-full border border-accent-primary/15" aria-hidden="true" />
                  <div className="absolute inset-[24%] rounded-full border border-white/[0.08]" aria-hidden="true" />
                  <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-primary shadow-[0_0_24px_6px_rgba(255,184,0,0.45)]" aria-hidden="true" />

                  <img
                    src="/branding/logo-watermark-512.webp"
                    alt=""
                    width={512}
                    height={512}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 m-auto h-[68%] w-[68%] object-contain opacity-90 drop-shadow-[0_0_45px_rgba(255,184,0,0.28)]"
                  />

                  <div className="absolute inset-x-5 bottom-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 backdrop-blur-md">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
                        Independent platform
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-300">
                        No regulatory certification claimed
                      </p>
                    </div>
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-primary opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-primary" />
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ══════════ Technology ══════════ */}
        <section className="relative border-t border-white/[0.05]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
            <SectionHeading
              eyebrow="Technology"
              title="What powers the platform"
              description="Third-party services are dependencies, not endorsements or guarantees of BlackVant performance."
            />

            <motion.div variants={staggerContainer} initial="hidden" whileInView="visible" viewport={VIEWPORT} className="mt-12 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: BrainCircuit,
                  title: 'Neural Market Engine',
                  description: 'AI-generated market commentary scoring price action, liquidity, volatility and sentiment.',
                },
                {
                  title: 'Real-time data',
                  description: 'Binance and gold-api.com feeds, labelled live, delayed or unavailable.',
                },
                {
                  title: 'Alpha Vault',
                  description: 'Trading simulation, portfolio intelligence and risk controls — separate from real funds.',
                },
                {
                  title: 'Authentication',
                  description: 'Supabase Auth for accounts, email/password login and session management.',
                },
                {
                  title: 'Payments',
                  description: 'Dodo (card) and NOWPayments (crypto) top-ups. Fees and taxes are recorded, not credited.',
                },
                {
                  title: 'AI proxy',
                  description: 'DeepSeek accessed through a secure backend proxy — keys never reach the browser.',
                },
              ].map((item) => {
                const Icon = item.icon || Sparkles;
                return (
                  <motion.article
                    key={item.title}
                    variants={fadeUp}
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 backdrop-blur-md transition-colors duration-300 hover:border-accent-primary/30 hover:bg-white/[0.04] sm:p-6"
                  >
                    <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.12),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary">
                      <Icon size={18} strokeWidth={1.6} />
                    </span>
                    <h3 className="mt-5 text-[15px] font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-white/50">{item.description}</p>
                  </motion.article>
                );
              })}
            </motion.div>
          </div>
        </section>

        {/* ══════════ Trust & Security ══════════ */}
        <section className="relative border-t border-white/[0.05]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute left-1/2 top-1/2 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.05),transparent_70%)] blur-3xl" />
          </div>

          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
            <div className="grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-14">
              <motion.div variants={staggerContainer} initial="hidden" whileInView="visible" viewport={VIEWPORT}>
                <motion.span variants={fadeUp} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-primary/30 bg-accent-primary/[0.08] text-accent-primary shadow-[0_0_30px_-8px_rgba(255,184,0,0.45)]">
                  <ShieldCheck size={22} strokeWidth={1.6} />
                </motion.span>
                <SectionHeading eyebrow="Security posture" title="Security without overclaiming" description="BlackVant does not claim SOC 2 certification, regulatory approval or external audits unless documentary evidence exists." className="mt-5" />
                <motion.p variants={fadeUp} className="mt-5 max-w-sm text-[10px] leading-relaxed text-white/35">
                  Claims such as “SOC 2 ready”, “GDPR aligned” or “bank-grade” are marketing language,
                  not verified certifications. Where we describe a control, it reflects an implementation
                  intent — not an audit result.
                </motion.p>
              </motion.div>

              <motion.div variants={staggerContainer} initial="hidden" whileInView="visible" viewport={VIEWPORT} className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    icon: Landmark,
                    title: 'Independent',
                    description: 'BlackVant is an independent platform — not a broker, exchange or investment adviser.',
                  },
                  {
                    icon: Scale,
                    title: 'Transparency',
                    description: 'Market data sources and AI outputs are labelled; simulated results are clearly marked.',
                  },
                ].map((item) => (
                  <motion.div key={item.title} variants={fadeUp} className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 backdrop-blur-md sm:p-6">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary">
                      <item.icon size={17} strokeWidth={1.6} />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-white/50">{item.description}</p>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        {/* ══════════ Contact & Disclaimer ══════════ */}
        <section className="border-t border-white/[0.05]">
          <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
              <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={VIEWPORT}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-primary mb-3">Get in touch</p>
                <p className="mb-4 text-[13px] leading-relaxed text-white/55">
                  Questions about the platform, data sources or beta access? Contact the team directly.
                </p>
                <a
                  href="mailto:support@blackvant.space"
                  className="inline-flex items-center gap-2 rounded-full border border-accent-primary/30 bg-accent-primary/[0.06] px-5 py-3 text-xs font-semibold text-accent-primary transition-colors hover:bg-accent-primary/[0.12]"
                >
                  <Mail size={15} strokeWidth={1.8} />
                  support@blackvant.space
                </a>
              </motion.div>

              <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={VIEWPORT} className="rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-5 sm:p-6">
                <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-down mb-3">
                  <ShieldCheck size={13} strokeWidth={1.8} className="text-accent-down" />
                  Risk disclosure
                </p>
                <p className="max-w-2xl text-[11px] leading-relaxed text-white/50">
                  BlackVant provides market intelligence software and technology infrastructure, not
                  investment advice. Nothing on this page is an offer to buy or sell any asset. Trading
                  crypto, gold and other markets involves substantial risk of loss, including loss of
                  capital. Past performance and simulated results are not guarantees of future results.
                  Illustrative figures are not verified operational results.
                </p>
              </motion.div>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </motion.div>
  );
};

export default AboutPage;
