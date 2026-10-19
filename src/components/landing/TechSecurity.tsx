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
import { SectionHeading } from './SectionHeading';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

const PIPELINE = [
  {
    step: '01',
    icon: Radio,
    title: 'Ingest',
    description:
      'Price, order-book, macro and on-chain feeds are normalised into one real-time data fabric.',
    chip: '12+ live feeds',
  },
  {
    step: '02',
    icon: BrainCircuit,
    title: 'Reason',
    description:
      'A transformer ensemble and regime detector score every opportunity with calibrated confidence.',
    chip: '40+ features',
  },
  {
    step: '03',
    icon: Workflow,
    title: 'Execute',
    description:
      'The risk engine sizes, routes and monitors each order end-to-end, with hard guardrails.',
    chip: 'Sub-50ms',
  },
];

const SECURITY_LAYERS = [
  {
    icon: Fingerprint,
    title: 'Identity',
    description: 'MFA, least-privilege roles and short-lived service credentials.',
  },
  {
    icon: LockKeyhole,
    title: 'Encryption',
    description: 'AES-256 at rest and TLS 1.3 in transit. Keys are rotated and isolated.',
  },
  {
    icon: Layers,
    title: 'Isolation',
    description: 'Tenant-level sandboxes separate data, compute and execution paths.',
  },
  {
    icon: ScanEye,
    title: 'Observability',
    description: 'Immutable audit logs capture every access and model decision.',
  },
];

const COMPLIANCE = ['SOC 2 Type II ready', 'GDPR aligned', 'ISO 27001 aligned'];

export function TechSecurity() {
  return (
    <section id="technology" className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute right-[-15%] top-1/4 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.07),transparent_70%)] blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <SectionHeading
          eyebrow="Core technology & security"
          title="Intelligence at speed. Security without compromise."
          description="Two systems, one standard: every signal must be explainable, and every action must be verifiable. That is the architecture institutional capital expects."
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
                  01 / Intelligence
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-primary/25 bg-accent-primary/[0.08] text-accent-primary">
                    <BrainCircuit size={20} strokeWidth={1.6} />
                  </span>
                  <h3 className="text-2xl font-semibold tracking-[-0.025em] text-text-primary">
                    Neural Market Engine
                  </h3>
                </div>
              </div>
            </div>

            <p className="relative mt-5 max-w-lg text-[13px] leading-relaxed text-white/55">
              A multi-model ensemble that turns raw market data into explainable,
              executable signals — not another dashboard of lagging indicators.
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
                          {item.title}
                        </p>
                        <span className="rounded-full border border-accent-primary/20 bg-accent-primary/[0.06] px-2 py-0.5 font-mono text-[9px] text-accent-primary/90">
                          {item.chip}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/40">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="relative mt-6 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-5">
              {[
                { label: 'Markets', value: '20+' },
                { label: 'Signals / day', value: '1.2M' },
                { label: 'Coverage', value: '24/7' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-[16px] font-medium text-text-primary sm:text-lg">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-white/40">
                    {stat.label}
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
                  02 / Security
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-up/20 bg-up/[0.06] text-up">
                    <ShieldCheck size={20} strokeWidth={1.6} />
                  </span>
                  <h3 className="text-2xl font-semibold tracking-[-0.025em] text-text-primary">
                    Zero-Trust Architecture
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
              No user, service, or network is implicitly trusted. Every request is
              verified, scoped, and logged before it can touch a position.
            </p>

            <div className="relative mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SECURITY_LAYERS.map((layer) => (
                <div
                  key={layer.title}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition-colors duration-300 hover:border-white/[0.12]"
                >
                  <div className="flex items-center gap-2">
                    <layer.icon size={13} strokeWidth={1.8} className="text-accent-primary/80" />
                    <p className="text-[11.5px] font-semibold text-text-primary">{layer.title}</p>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
                    {layer.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative mt-5 rounded-xl border border-white/[0.06] bg-[#0A0A0F]/60 px-4 py-3.5">
              <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">
                Trust boundary · every request
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
                {['Request', 'Verify', 'Scope', 'Execute', 'Audit'].map((step, index, steps) => (
                  <span
                    key={step}
                    className="inline-flex items-center gap-1.5 text-[10px] text-white/45"
                  >
                    {step}
                    {index < steps.length - 1 && (
                      <ChevronRight size={9} className="text-accent-primary/50" />
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mt-5 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-5">
              {[
                { label: 'At rest', value: 'AES-256' },
                { label: 'Actions logged', value: '100%' },
                { label: 'Monitoring', value: '24/7' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-[16px] font-medium text-text-primary">{stat.value}</p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-white/40">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative mt-5 border-t border-white/[0.06] pt-5">
              <div className="flex flex-wrap gap-2">
                {COMPLIANCE.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] text-white/45"
                  >
                    <FileCheck2 size={10} className="text-accent-primary/70" />
                    {item}
                  </span>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-2 text-[10px] text-white/40">
                <Database size={11} />
                Independent penetration testing · Quarterly access reviews
              </p>
            </div>
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
}
