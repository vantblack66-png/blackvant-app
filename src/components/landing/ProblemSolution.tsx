import { motion } from 'framer-motion';
import {
  BrainCircuit,
  Check,
  Clock3,
  TrendingUp,
  X,
} from 'lucide-react';
import { SectionHeading } from './SectionHeading';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

const COLUMNS = [
  {
    tag: 'The problem',
    icon: Clock3,
    title: 'Legacy systems',
    subtitle: 'Slow. Manual. Opaque.',
    points: [
      'Fragmented data across six or more terminals',
      'Four to six hours of manual analysis every day',
      'Lagging signals and emotionally driven execution',
      'Black-box risk with no audit trail',
    ],
    footnote: 'The cost of inaction is alpha leakage.',
    tone: 'legacy' as const,
  },
  {
    tag: 'The solution',
    icon: BrainCircuit,
    title: 'BlackVant AI',
    subtitle: 'Fast. Automated. Data-driven.',
    points: [
      'One unified intelligence layer across every market',
      'Sub-50ms signal-to-execution infrastructure',
      'Explainable predictions with confidence scoring',
      'Deterministic risk guardrails on every order',
    ],
    footnote: 'From raw signal to execution in one loop.',
    tone: 'gold' as const,
  },
  {
    tag: 'The outcome',
    icon: TrendingUp,
    title: 'A structural edge',
    subtitle: 'Consistent. Measurable. Defensible.',
    points: [
      'Faster decisions with less cognitive overhead',
      'Repeatable process instead of discretionary calls',
      'Lower drawdown through systematic exposure',
      '24/7 coverage across global market sessions',
    ],
    footnote: 'Built to compound across market cycles.',
    tone: 'edge' as const,
  },
];

const TONE = {
  legacy: {
    card: 'border-white/[0.08] bg-white/[0.025]',
    icon: 'border-down/20 bg-down/[0.07] text-down/80',
    tag: 'text-white/40',
  },
  gold: {
    card: 'border-accent-primary/30 bg-gradient-to-b from-accent-primary/[0.09] via-white/[0.035] to-white/[0.02] shadow-[0_0_90px_-45px_rgba(255,184,0,0.55)]',
    icon: 'border-accent-primary/30 bg-accent-primary/[0.1] text-accent-primary',
    tag: 'text-accent-primary',
  },
  edge: {
    card: 'border-white/[0.08] bg-white/[0.025]',
    icon: 'border-up/20 bg-up/[0.06] text-up/80',
    tag: 'text-white/40',
  },
};

export function ProblemSolution() {
  return (
    <section className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_55%_45%_at_50%_50%,rgba(255,184,0,0.045),transparent_70%)]"
      />

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <SectionHeading
          align="center"
          eyebrow="Problem vs solution"
          title="The market moved on. The tools didn't."
          description="Institutional markets now move in milliseconds. Most workflows are still anchored to spreadsheets, chat rooms, and yesterday's data. BlackVant replaces that friction with one intelligent system."
        />

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-14 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {COLUMNS.map((column) => {
            const tone = TONE[column.tone];
            return (
              <motion.article
                key={column.title}
                variants={fadeUp}
                className={`relative flex flex-col overflow-hidden rounded-2xl border p-6 backdrop-blur-md sm:p-7 ${
                  column.tone === 'edge' ? 'md:col-span-2 lg:col-span-1' : ''
                } ${tone.card}`}
              >
                {column.tone === 'gold' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary to-transparent"
                  />
                )}

                <div className="flex items-center justify-between gap-4">
                  <span className={`text-[9px] font-medium uppercase tracking-[0.22em] ${tone.tag}`}>
                    {column.tag}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${tone.icon}`}
                  >
                    <column.icon size={16} strokeWidth={1.7} />
                  </span>
                </div>

                <h3 className="mt-7 text-xl font-semibold tracking-[-0.02em] text-text-primary sm:text-[22px]">
                  {column.title}
                </h3>
                <p className="mt-1.5 text-[12px] font-medium text-white/55">{column.subtitle}</p>

                <div className="my-5 h-px bg-white/[0.07]" />

                <ul className="space-y-3.5">
                  {column.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      {column.tone === 'legacy' ? (
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-down/[0.08]">
                          <X size={10} strokeWidth={2.5} className="text-down/70" />
                        </span>
                      ) : (
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                            column.tone === 'gold'
                              ? 'bg-accent-primary/15'
                              : 'bg-up/10'
                          }`}
                        >
                          <Check
                            size={10}
                            strokeWidth={3}
                            className={column.tone === 'gold' ? 'text-accent-primary' : 'text-up'}
                          />
                        </span>
                      )}
                      <span className="text-[12.5px] leading-relaxed text-white/55">{point}</span>
                    </li>
                  ))}
                </ul>

                <p
                  className={`mt-auto border-t border-white/[0.06] pt-5 text-[10px] uppercase tracking-[0.14em] ${
                    column.tone === 'gold' ? 'text-accent-primary/80' : 'text-white/40'
                  }`}
                >
                  {column.footnote}
                </p>
              </motion.article>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
