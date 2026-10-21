import { motion } from 'framer-motion';
import {
  BrainCircuit,
  ChevronRight,
  Database,
  FileCheck2,
  Fingerprint,
  Layers,
  LockKeyhole,
  Radio,
  ScanEye,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { useLangStore } from '../../store/useLangStore';
import { SectionHeading } from './SectionHeading';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

const PIPELINE = [
  { step: '01', icon: Radio, key: 'ingest' },
  { step: '02', icon: BrainCircuit, key: 'reason' },
  { step: '03', icon: Workflow, key: 'execute' },
];

const SECURITY_LAYERS = [
  { icon: Fingerprint, key: 'identity' },
  { icon: LockKeyhole, key: 'encryption' },
  { icon: Layers, key: 'isolation' },
  { icon: ScanEye, key: 'observability' },
];

const COMPLIANCE_KEYS = [
  'landing.tech.security.compliance.0',
  'landing.tech.security.compliance.1',
  'landing.tech.security.compliance.2',
];

const INTELLIGENCE_STATS = [
  { labelKey: 'landing.tech.intelligence.stats.marketsLabel', valueKey: 'landing.tech.intelligence.stats.markets' },
  { labelKey: 'landing.tech.intelligence.stats.signalsLabel', valueKey: 'landing.tech.intelligence.stats.signals' },
  { labelKey: 'landing.tech.intelligence.stats.coverageLabel', valueKey: 'landing.tech.intelligence.stats.coverage' },
];

const SECURITY_STATS = [
  {
    labelKey: 'landing.tech.security.stats.atRestLabel',
    valueKey: 'landing.tech.security.stats.atRestValue',
  },
  {
    labelKey: 'landing.tech.security.stats.loggedLabel',
    valueKey: 'landing.tech.security.stats.loggedValue',
  },
  {
    labelKey: 'landing.tech.security.stats.monitoringLabel',
    valueKey: 'landing.tech.security.stats.monitoringValue',
  },
];

export function TechSecurity() {
  const { t } = useLangStore();

  return (
    <section id="technology" className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute right-[-15%] top-1/4 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.07),transparent_70%)] blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <SectionHeading
          eyebrow={t('landing.tech.eyebrow')}
          title={t('landing.tech.title')}
          description={t('landing.tech.description')}
        />

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
          {/* Neural Market Engine */}
          <motion.article
            variants={fadeUp}
            className="group relative overflow-hidden rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-md sm:p-8"
          >
            <div
              aria-hidden="true"
              className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.1),transparent_70%)] blur-2xl"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/40 to-transparent"
            />

            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="font-display text-[9px] uppercase tracking-[0.24em] text-accent-primary/70">
                  {t('landing.tech.intelligence.kicker')}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-primary/25 bg-accent-primary/[0.08] text-accent-primary">
                    <BrainCircuit size={20} strokeWidth={1.6} />
                  </span>
                  <h3 className="text-2xl font-semibold tracking-[-0.025em] text-text-primary">
                    {t('landing.tech.intelligence.title')}
                  </h3>
                </div>
              </div>
            </div>

            <p className="relative mt-5 max-w-lg text-[13px] leading-relaxed text-white/55">
              {t('landing.tech.intelligence.description')}
            </p>

            <div className="relative mt-8">
              <motion.div
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.1, ease: 'easeOut', delay: 0.2 }}
                style={{ originY: 0 }}
                className="absolute bottom-6 left-[17px] top-6 w-px bg-gradient-to-b from-accent-primary/60 via-white/15 to-up/50"
              />

              <ol className="space-y-4">
                {PIPELINE.map((item) => (
                  <li key={item.step} className="relative flex gap-4">
                    <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#0B0B10] text-white/60">
                      <item.icon size={14} strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0 flex-1 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-text-primary">
                          <span className="mr-2 font-mono text-[9px] text-white/35">
                            {item.step}
                          </span>
                          {t(`landing.tech.intelligence.pipeline.${item.key}.title`)}
                        </p>
                        <span className="rounded-full border border-accent-primary/20 bg-accent-primary/[0.06] px-2 py-0.5 font-mono text-[9px] text-accent-primary/90">
                          {t(`landing.tech.intelligence.pipeline.${item.key}.chip`)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/40">
                        {t(`landing.tech.intelligence.pipeline.${item.key}.description`)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="relative mt-6 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-5">
              {INTELLIGENCE_STATS.map((stat) => (
                <div key={stat.labelKey}>
                  <p className="font-mono text-[16px] font-medium text-text-primary sm:text-lg">
                    {t(stat.valueKey)}
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-white/40">
                    {t(stat.labelKey)}
                  </p>
                </div>
              ))}
            </div>
          </motion.article>

          {/* Zero-Trust Architecture */}
          <motion.article
            variants={fadeUp}
            className="group relative overflow-hidden rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-md sm:p-8"
          >
            <div
              aria-hidden="true"
              className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(14,203,129,0.07),transparent_70%)] blur-2xl"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />

            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="font-display text-[9px] uppercase tracking-[0.24em] text-white/45">
                  {t('landing.tech.security.kicker')}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-up/20 bg-up/[0.06] text-up">
                    <ShieldCheck size={20} strokeWidth={1.6} />
                  </span>
                  <h3 className="text-2xl font-semibold tracking-[-0.025em] text-text-primary">
                    {t('landing.tech.security.title')}
                  </h3>
                </div>
              </div>

              <div className="relative hidden h-16 w-16 shrink-0 sm:block" aria-hidden="true">
                <span className="absolute inset-0 rounded-full border border-white/[0.08]" />
                <span className="absolute inset-2 rounded-full border border-accent-primary/20" />
                <span className="absolute inset-4 rounded-full border border-white/[0.1]" />
                <span className="absolute inset-[26px] rounded-full bg-accent-primary/70 blur-[1px]" />
                <span className="absolute inset-0 animate-pulse-soft rounded-full bg-accent-primary/[0.05]" />
              </div>
            </div>

            <p className="relative mt-5 max-w-lg text-[13px] leading-relaxed text-white/55">
              {t('landing.tech.security.description')}
            </p>

            <div className="relative mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SECURITY_LAYERS.map((layer) => (
                <div
                  key={layer.key}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition-colors duration-300 hover:border-white/[0.12]"
                >
                  <div className="flex items-center gap-2">
                    <layer.icon size={13} strokeWidth={1.8} className="text-accent-primary/80" />
                    <p className="text-[11.5px] font-semibold text-text-primary">
                      {t(`landing.tech.security.layers.${layer.key}.title`)}
                    </p>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
                    {t(`landing.tech.security.layers.${layer.key}.description`)}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative mt-5 rounded-xl border border-white/[0.06] bg-[#0A0A0F]/60 px-4 py-3.5">
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">
                {t('landing.tech.security.boundary')}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
                {['step1', 'step2', 'step3', 'step4', 'step5'].map((step, index, steps) => (
                  <span
                    key={step}
                    className="inline-flex items-center gap-1.5 text-[10px] text-white/45"
                  >
                    {t(`landing.tech.security.steps.${index}`)}
                    {index < steps.length - 1 && (
                      <ChevronRight size={9} className="text-accent-primary/50" />
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mt-5 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-5">
              {SECURITY_STATS.map((stat) => (
                <div key={stat.labelKey}>
                  <p className="font-mono text-[16px] font-medium text-text-primary">
                    {t(stat.valueKey)}
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-white/40">
                    {t(stat.labelKey)}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative mt-5 border-t border-white/[0.06] pt-5">
              <div className="flex flex-wrap gap-2">
                {COMPLIANCE_KEYS.map((itemKey) => (
                  <span
                    key={itemKey}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] text-white/45"
                  >
                    <FileCheck2 size={10} className="text-accent-primary/70" />
                    {t(itemKey)}
                  </span>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-2 text-[10px] text-white/40">
                <Database size={11} />
                {t('landing.tech.security.pentest')}
              </p>
            </div>
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
}
