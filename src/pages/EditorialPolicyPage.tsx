import { MotionConfig, motion } from 'framer-motion';
import { ShieldCheck, Mail } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import { fadeUp, staggerContainer } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';

export function EditorialPolicyPage() {
  useSeo({
    title: 'Editorial Policy — BlackVant Research Standards | BlackVant',
    description:
      'BlackVant editorial mission, research standards, source selection, data verification, AI usage disclosure, corrections policy and risk disclaimer.',
    path: '/editorial-policy',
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
          href="#editorial-policy"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to editorial policy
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
                  Editorial policy
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="mt-6 text-balance text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[4.2rem] lg:text-[5rem]"
                >
                  Editorial standards & transparency
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                >
                  How BLACKVANT research is produced, verified and corrected. Our commitment to
                  accuracy, original analysis and clear risk communication.
                </motion.p>
              </motion.div>
            </div>
          </section>

          <section id="editorial-policy" className="relative border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <div className="grid gap-12 lg:grid-cols-2">
                <div className="space-y-8">
                  <SectionHeading
                    eyebrow="1. Editorial mission"
                    title="Independent market intelligence"
                    className="mt-0"
                  />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    BLACKVANT publishes original market intelligence and educational content for
                    traders in crypto, precious metals and global markets. We separate observation
                    from interpretation, and every briefing ends with risk — never a promise.
                  </p>

                  <SectionHeading eyebrow="2. Research standards" title="Original, evidence-led analysis" />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    Every financial article includes a clear headline, executive summary,
                    publication date, author attribution, data timestamp, market data source,
                    market observations, interpretation, risk considerations and sources. We do
                    not publish AI-generated text as verified human research. We do not invent
                    quotations or sources. We do not copy or superficially rewrite third-party
                    articles.
                  </p>

                  <SectionHeading eyebrow="3. Source selection" title="Authoritative references" />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    Market data comes from verified spot feeds and public exchanges. Where macro
                    data is referenced, we prioritise official publications such as the US Federal
                    Reserve, Bureau of Labor Statistics and Bureau of Economic Analysis. All data
                    sources are cited where available.
                  </p>

                  <SectionHeading eyebrow="4. Data verification" title="Timestamps and accuracy" />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    All time-sensitive market data records its source, retrieval timestamp,
                    timezone, instrument symbol, currency and whether data is live or delayed. We
                    never invent market prices or economic releases. Old prices are never
                    presented as current data.
                  </p>

                  <SectionHeading eyebrow="5. AI usage disclosure" title="Transparent about AI" />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    Where AI generates analysis or commentary, it is identified as such. AI
                    outputs are probabilistic and are never presented as verified human research
                    or guaranteed predictions. Human editorial review applies to published
                    financial content.
                  </p>
                </div>

                <div className="space-y-8">
                  <SectionHeading eyebrow="6. Corrections policy" title="Accuracy first" />
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
                    <p className="text-[13px] leading-relaxed text-white/55">
                      If a published article contains a factual error, we issue a correction. The
                      original publication date is preserved, and a genuine update date is added
                      with an explanation of material changes. Historical context is never
                      overwritten to make content appear current.
                    </p>
                  </div>

                  <SectionHeading eyebrow="7. Article update policy" title="Keeping content current" />
                  <p className="text-[13px] leading-relaxed text-white/55">
                    Articles are reviewed periodically for outdated market references, broken
                    external sources and expired data. Updates preserve the original publication
                    date and add a genuine update date.
                  </p>

                  <SectionHeading eyebrow="8. Risk disclaimer" title="Not financial advice" />
                  <div className="rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-5 sm:p-6">
                    <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-down mb-3">
                      <ShieldCheck size={13} strokeWidth={1.8} className="text-accent-down" />
                      Risk disclosure
                    </p>
                    <p className="text-[11px] leading-relaxed text-white/50">
                      BLACKVANT provides market intelligence software and technology
                      infrastructure, not investment advice. Nothing on this site is an offer to
                      buy or sell any asset. Trading crypto, gold and other markets involves
                      substantial risk of loss, including loss of capital. Past performance and
                      simulated results are not guarantees of future results. Always consult a
                      qualified financial professional before making investment decisions.
                    </p>
                  </div>

                  <SectionHeading eyebrow="9. Contact" title="Questions and corrections" />
                  <div className="flex items-start gap-3 text-[13px] leading-relaxed text-white/55">
                    <div className="shrink-0">
                      <Mail size={16} strokeWidth={1.8} className="text-accent-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-text-primary">Editorial inquiries</p>
                      <a href="mailto:support@blackvant.space" className="text-accent-primary hover:text-text-primary transition-colors">
                        support@blackvant.space
                      </a>
                    </div>
                  </div>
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

export default EditorialPolicyPage;
