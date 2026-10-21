import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarClock,
  FileText,
  Fingerprint,
  ShieldCheck,
} from 'lucide-react';
import { useLangStore } from '../../store/useLangStore';
import { DashboardMockup } from './DashboardMockup';
import { fadeUp, staggerContainer, EASE } from './motion';

const TRUST_POINTS = [
  { icon: ShieldCheck, labelKey: 'landing.hero.trust.soc2' },
  { icon: Fingerprint, labelKey: 'landing.hero.trust.gdpr' },
  { icon: FileText, labelKey: 'landing.hero.trust.auditable' },
];

export function Hero() {
  const { t } = useLangStore();

  return (
    <section id="platform" className="relative overflow-hidden">
      {/* Latar: grid halus + cahaya gold */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_75%_65%_at_55%_0%,#000_15%,transparent_100%)]" />
        <div className="absolute -top-56 right-[-12%] h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.17),transparent_66%)] blur-2xl" />
        <div className="absolute left-[-18%] top-1/3 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.055),transparent_70%)] blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent to-[#07070A]" />
      </div>

      <div className="mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:pb-28 lg:pt-24">
        <div className="grid items-center gap-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="relative z-10"
          >
            <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent-primary/25 bg-accent-primary/[0.06] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-primary opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-primary" />
                </span>
                {t('landing.hero.badge')}
              </span>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              className="mt-7 text-[2.7rem] font-semibold leading-[0.98] tracking-[-0.045em] text-text-primary sm:text-[3.6rem] lg:text-[3.9rem] xl:text-[4.35rem]"
            >
              <span className="block">{t('landing.hero.titleLine1')}</span>
              <span className="text-gold-gradient mt-1 block pb-1">
                {t('landing.hero.titleLine2')}
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="mt-7 max-w-xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-[16px]"
            >
              {t('landing.hero.lead')}
            </motion.p>

            <motion.div variants={fadeUp} className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="#traction"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-[#07070A] transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
              >
                {t('landing.hero.ctaPrimary')}
                <ArrowUpRight
                  size={16}
                  strokeWidth={2.2}
                  className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </a>
              <a
                href="mailto:support@blackvant.space?subject=BlackVant%20demo%20request"
                className="group inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary backdrop-blur transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
              >
                <CalendarClock
                  size={16}
                  strokeWidth={1.8}
                  className="text-white/50 transition-colors group-hover:text-accent-primary"
                />
                {t('landing.hero.ctaSecondary')}
              </a>
            </motion.div>

            <motion.p variants={fadeUp} className="mt-4 text-[11px] text-white/40">
              {t('landing.hero.note')}
            </motion.p>

            <motion.div
              variants={fadeUp}
              className="mt-10 grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-6 sm:grid-cols-3"
            >
              {TRUST_POINTS.map((point) => (
                <div key={point.labelKey} className="flex items-center gap-2">
                  <point.icon size={14} strokeWidth={1.6} className="shrink-0 text-accent-primary" />
                  <span className="text-[11px] text-white/60">{t(point.labelKey)}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.25, ease: EASE }}
            className="relative z-0 lg:pl-2"
          >
            <DashboardMockup />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
