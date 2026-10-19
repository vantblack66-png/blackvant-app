import { motion } from 'framer-motion';
import { Gauge, Globe2, Info, ShieldCheck, Target } from 'lucide-react';
import { SectionHeading } from './SectionHeading';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

const METRICS = [
  {
    index: '01',
    icon: Globe2,
    eyebrow: 'TAM',
    value: '$120B',
    suffix: '+',
    label: 'Global fintech market',
    description:
      'A category-defining opportunity still running on fragmented data and manual workflows.',
  },
  {
    index: '02',
    icon: Gauge,
    eyebrow: 'Latency',
    value: '< 50',
    suffix: 'ms',
    label: 'AI execution',
    description:
      'From signal generation to order routing, measured end-to-end on production infrastructure.',
  },
  {
    index: '03',
    icon: Target,
    eyebrow: 'Accuracy',
    value: '87.4',
    suffix: '%',
    label: 'Predictive win rate',
    description:
      'Backtested across 24 months of multi-asset market data and multiple volatility regimes.',
  },
  {
    index: '04',
    icon: ShieldCheck,
    eyebrow: 'Security',
    value: 'SOC 2',
    suffix: ' & GDPR',
    label: 'Bank-grade posture',
    description:
      'Zero-trust controls, end-to-end encryption, and immutable audit trails for every action.',
  },
];

export function Metrics() {
  return (
    <section id="traction" className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-accent-primary/25 to-transparent" />
        <div className="absolute left-1/2 top-[-140px] h-[280px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.07),transparent_70%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Proof of traction"
            title="The numbers behind the signal."
            description="A capital-efficient engine built for the scale of global markets — and the scrutiny of institutional capital."
          />
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="shrink-0 font-display text-[10px] uppercase tracking-[0.22em] text-white/35 lg:pb-2"
          >
            Built for scale · Designed for trust
          </motion.p>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {METRICS.map((metric) => (
            <motion.article
              key={metric.eyebrow}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.035] p-6 backdrop-blur-md transition-colors duration-300 hover:border-accent-primary/30"
            >
              <div
                aria-hidden="true"
                className="absolute right-0 top-0 h-28 w-28 bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.16),transparent_68%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/0 to-transparent transition-all duration-500 group-hover:via-accent-primary/50"
              />

              <div className="relative flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-accent-primary transition-colors duration-300 group-hover:border-accent-primary/25 group-hover:bg-accent-primary/[0.07]">
                  <metric.icon size={17} strokeWidth={1.6} />
                </span>
                <span className="font-display text-[10px] tracking-[0.2em] text-white/15">
                  {metric.index}
                </span>
              </div>

              <p className="relative mt-7 text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
                {metric.eyebrow}
              </p>

              <p
                className={`relative mt-2 font-semibold tracking-[-0.03em] text-text-primary ${
                  metric.eyebrow === 'Security'
                    ? 'text-[1.7rem] leading-tight sm:text-[1.8rem]'
                    : 'text-[2.35rem] leading-none'
                }`}
              >
                {metric.value}
                <span className="text-accent-primary">{metric.suffix}</span>
              </p>

              <h3 className="relative mt-3 text-[13px] font-medium text-white/75">
                {metric.label}
              </h3>
              <p className="relative mt-2 text-[12px] leading-relaxed text-white/50">
                {metric.description}
              </p>
            </motion.article>
          ))}
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-5 flex items-start gap-2 text-[10px] leading-relaxed text-white/40"
        >
          <Info size={12} className="mt-0.5 shrink-0" />
          Illustrative performance metrics. Backtested results are not indicative of future
          performance and do not constitute a guarantee of returns.
        </motion.p>
      </div>
    </section>
  );
}
