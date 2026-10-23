import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Landmark,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useSeo } from '../hooks/useSeo';
import { LandingNav } from '../components/landing/LandingNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { SectionHeading } from '../components/landing/SectionHeading';
import {
  EASE,
  fadeUp,
  scaleIn,
  staggerContainer,
  VIEWPORT,
} from '../components/landing/motion';

const TECH_ICONS = [BrainCircuit, Activity, TrendingUp] as const;

/**
 * About BlackVant — halaman awam `/about`.
 * Tema Vantablack + gold, glassmorphism, dan animasi fade-in Framer Motion.
 */
export const AboutPage: React.FC = () => {
  const { t } = useLangStore();

  useSeo({
    title: t('about.meta.title'),
    description: t('about.meta.description'),
    path: '/about',
  });

  const badges = [
    t('about.hero.badge1'),
    t('about.hero.badge2'),
    t('about.hero.badge3'),
  ];

  const missionPoints = [
    t('about.mission.point1'),
    t('about.mission.point2'),
    t('about.mission.point3'),
  ];

  const technologies = [
    {
      icon: TECH_ICONS[0],
      title: t('about.technology.items.neural.title'),
      description: t('about.technology.items.neural.desc'),
    },
    {
      icon: TECH_ICONS[1],
      title: t('about.technology.items.data.title'),
      description: t('about.technology.items.data.desc'),
    },
    {
      icon: TECH_ICONS[2],
      title: t('about.technology.items.vault.title'),
      description: t('about.technology.items.vault.desc'),
    },
  ];

  return (
    <motion.div
      id="top"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
    >
      <LandingNav />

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
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="max-w-4xl"
            >
              <motion.p
                variants={fadeUp}
                className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-accent-primary"
              >
                <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                {t('about.eyebrow')}
              </motion.p>

              <motion.h1
                variants={fadeUp}
                className="mt-7 text-balance text-[2.7rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[3.6rem] lg:text-[4.2rem]"
              >
                {t('about.title')}
              </motion.h1>

              <motion.p
                variants={fadeUp}
                className="mt-5 text-[1.15rem] font-medium tracking-[-0.02em] text-gold-gradient sm:text-[1.35rem]"
              >
                {t('about.tagline')}
              </motion.p>

              <motion.p
                variants={fadeUp}
                className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
              >
                {t('about.description')}
              </motion.p>

              <motion.div
                variants={fadeUp}
                className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <a
                  href="/app"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                >
                  {t('about.cta.platform')}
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
                  {t('about.cta.mission')}
                </a>
              </motion.div>

              <motion.div
                variants={fadeUp}
                className="mt-10 flex flex-wrap gap-2.5 border-t border-white/[0.07] pt-6"
              >
                {badges.map((badge) => (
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
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT}
              >
                <SectionHeading
                  eyebrow={t('about.mission.eyebrow')}
                  title={t('about.mission.title')}
                />

                <motion.p
                  variants={fadeUp}
                  className="mt-6 max-w-xl text-pretty text-sm leading-relaxed text-white/55 sm:text-[15px]"
                >
                  {t('about.mission.body1')}
                </motion.p>
                <motion.p
                  variants={fadeUp}
                  className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-white/55 sm:text-[15px]"
                >
                  {t('about.mission.body2')}
                </motion.p>

                <div className="mt-7 space-y-3">
                  {missionPoints.map((point) => (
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

              <motion.div
                variants={scaleIn}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT}
                className="relative mx-auto w-full max-w-lg"
              >
                <div className="relative aspect-square overflow-hidden rounded-[2rem] border border-accent-primary/20 bg-[radial-gradient(circle_at_50%_38%,rgba(255,184,0,0.15),rgba(255,255,255,0.75)_42%,rgba(249,250,251,0.92))] shadow-[0_0_80px_-24px_rgba(255,184,0,0.35)] dark:bg-[radial-gradient(circle_at_50%_38%,rgba(255,184,0,0.15),rgba(21,24,33,0.55)_42%,rgba(7,7,10,0.92))]">
                  <div className="landing-grid absolute inset-0 opacity-25" aria-hidden="true" />
                  <div
                    className="absolute inset-[12%] rounded-full border border-accent-primary/15"
                    aria-hidden="true"
                  />
                  <div
                    className="absolute inset-[24%] rounded-full border border-white/[0.08]"
                    aria-hidden="true"
                  />
                  <div
                    className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-primary shadow-[0_0_24px_6px_rgba(255,184,0,0.45)]"
                    aria-hidden="true"
                  />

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
                        {t('about.mission.visualLabel')}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-300">
                        {t('about.mission.visualCaption')}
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
              eyebrow={t('about.technology.eyebrow')}
              title={t('about.technology.title')}
              description={t('about.technology.description')}
              align="center"
            />

            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT}
              className="mt-12 grid gap-4 md:grid-cols-3"
            >
              {technologies.map((item) => (
                <motion.article
                  key={item.title}
                  variants={fadeUp}
                  className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 backdrop-blur-md transition-colors duration-300 hover:border-accent-primary/30 hover:bg-white/[0.04] sm:p-6"
                >
                  <div
                    className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.12),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary">
                    <item.icon size={18} strokeWidth={1.6} />
                  </span>
                  <h3 className="mt-5 text-[15px] font-semibold text-text-primary">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/50">
                    {item.description}
                  </p>
                </motion.article>
              ))}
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
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT}
              >
                <motion.span
                  variants={fadeUp}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-primary/30 bg-accent-primary/[0.08] text-accent-primary shadow-[0_0_30px_-8px_rgba(255,184,0,0.45)]"
                >
                  <ShieldCheck size={22} strokeWidth={1.6} />
                </motion.span>
                <SectionHeading
                  eyebrow={t('about.trust.eyebrow')}
                  title={t('about.trust.title')}
                  description={t('about.trust.description')}
                  className="mt-5"
                />
                <motion.p
                  variants={fadeUp}
                  className="mt-5 max-w-sm text-[10px] leading-relaxed text-white/35"
                >
                  {t('about.trust.note')}
                </motion.p>
              </motion.div>

              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT}
                className="grid gap-3 sm:grid-cols-2"
              >
                {[
                  {
                    icon: Landmark,
                    title: t('about.trust.independent.title'),
                    description: t('about.trust.independent.desc'),
                  },
                  {
                    icon: Scale,
                    title: t('about.trust.transparency.title'),
                    description: t('about.trust.transparency.desc'),
                  },
                ].map((item) => (
                  <motion.div
                    key={item.title}
                    variants={fadeUp}
                    className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 backdrop-blur-md sm:p-6"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary">
                      <item.icon size={17} strokeWidth={1.6} />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-text-primary">{item.title}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-white/50">
                      {item.description}
                    </p>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        {/* ══════════ Disclaimer ══════════ */}
        <section className="border-t border-white/[0.05]">
          <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 backdrop-blur sm:p-6"
            >
              <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-accent-primary">
                <ShieldCheck size={13} strokeWidth={1.8} />
                {t('about.disclaimer.title')}
              </p>
              <p className="mt-3 max-w-4xl text-[10px] leading-relaxed text-white/40 sm:text-[11px]">
                {t('about.disclaimer.body')}
              </p>
            </motion.div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </motion.div>
  );
};

export default AboutPage;
