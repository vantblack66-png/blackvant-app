import { motion } from 'framer-motion';
import {
  BrainCircuit,
  Check,
  Clock3,
  TrendingUp,
  X,
} from 'lucide-react';
import { useLangStore } from '../../store/useLangStore';
import { SectionHeading } from './SectionHeading';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

const COLUMNS = [
  {
    tagKey: 'landing.problem.legacy.tag',
    icon: Clock3,
    titleKey: 'landing.problem.legacy.title',
    subtitleKey: 'landing.problem.legacy.subtitle',
    pointKeys: [
      'landing.problem.legacy.points.0',
      'landing.problem.legacy.points.1',
      'landing.problem.legacy.points.2',
      'landing.problem.legacy.points.3',
    ],
    footnoteKey: 'landing.problem.legacy.footnote',
    tone: 'legacy' as const,
  },
  {
    tagKey: 'landing.problem.solution.tag',
    icon: BrainCircuit,
    titleKey: 'landing.problem.solution.title',
    subtitleKey: 'landing.problem.solution.subtitle',
    pointKeys: [
      'landing.problem.solution.points.0',
      'landing.problem.solution.points.1',
      'landing.problem.solution.points.2',
      'landing.problem.solution.points.3',
    ],
    footnoteKey: 'landing.problem.solution.footnote',
    tone: 'gold' as const,
  },
  {
    tagKey: 'landing.problem.edge.tag',
    icon: TrendingUp,
    titleKey: 'landing.problem.edge.title',
    subtitleKey: 'landing.problem.edge.subtitle',
    pointKeys: [
      'landing.problem.edge.points.0',
      'landing.problem.edge.points.1',
      'landing.problem.edge.points.2',
      'landing.problem.edge.points.3',
    ],
    footnoteKey: 'landing.problem.edge.footnote',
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
  const { t } = useLangStore();

  return (
    <section className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_55%_45%_at_50%_50%,rgba(255,184,0,0.045),transparent_70%)]"
      />

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <SectionHeading
          align="center"
          eyebrow={t('landing.problem.eyebrow')}
          title={t('landing.problem.title')}
          description={t('landing.problem.description')}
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
                key={column.titleKey}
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
                    {t(column.tagKey)}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${tone.icon}`}
                  >
                    <column.icon size={16} strokeWidth={1.7} />
                  </span>
                </div>

                <h3 className="mt-7 text-xl font-semibold tracking-[-0.02em] text-text-primary sm:text-[22px]">
                  {t(column.titleKey)}
                </h3>
                <p className="mt-1.5 text-[12px] font-medium text-white/55">
                  {t(column.subtitleKey)}
                </p>

                <div className="my-5 h-px bg-white/[0.07]" />

                <ul className="space-y-3.5">
                  {column.pointKeys.map((pointKey) => (
                    <li key={pointKey} className="flex items-start gap-2.5">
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
                      <span className="text-[12.5px] leading-relaxed text-white/55">
                        {t(pointKey)}
                      </span>
                    </li>
                  ))}
                </ul>

                <p
                  className={`mt-auto border-t border-white/[0.06] pt-5 text-[10px] uppercase tracking-[0.14em] ${
                    column.tone === 'gold' ? 'text-accent-primary/80' : 'text-white/40'
                  }`}
                >
                  {t(column.footnoteKey)}
                </p>
              </motion.article>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
