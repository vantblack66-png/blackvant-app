import { motion } from 'framer-motion';
import { ArrowUpRight, Sparkles, Users } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useLangStore } from '../../store/useLangStore';
import { SectionHeading } from './SectionHeading';
import { EASE, fadeUp, staggerContainer, VIEWPORT } from './motion';

/**
 * Seksyen Affiliate di landing page.
 *
 * Menjelaskan Tiered Reward secara visual — setiap peringkat mempunyai
 * kad glassmorphism sendiri dengan jumlah ganjaran berwarna gold.
 */
export function Affiliate() {
  const { t } = useLangStore();
  const authenticated = useAuthStore((s) => s.status === 'authenticated');

  const tiers = [
    {
      icon: '🎁',
      index: '01',
      amount: t('landing.affiliate.rewardSignupAmount'),
      text: t('landing.affiliate.rewardSignupText'),
    },
    {
      icon: '💰',
      index: '02',
      amount: t('landing.affiliate.rewardTopupAmount'),
      text: t('landing.affiliate.rewardTopupText'),
    },
    {
      icon: '💸',
      index: '03',
      amount: t('landing.affiliate.rewardCommissionAmount'),
      text: t('landing.affiliate.rewardCommissionText'),
    },
  ];

  return (
    <section id="affiliate" className="relative scroll-mt-24 overflow-hidden border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_65%_70%_at_50%_40%,#000_10%,transparent_100%)]" />
        <div className="absolute left-1/2 top-[-160px] h-[360px] w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.09),transparent_70%)] blur-3xl" />
        <div className="absolute bottom-[-25%] right-[-10%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.055),transparent_70%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow={t('landing.affiliate.eyebrow')}
            title={t('landing.affiliate.title')}
            description={t('landing.affiliate.desc')}
          />

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
            className="flex shrink-0 items-center gap-2.5 rounded-full border border-accent-primary/20 bg-accent-primary/[0.06] px-4 py-2 lg:mb-2"
          >
            <Sparkles size={13} className="text-accent-primary" strokeWidth={1.8} />
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary/90">
              Tiered Reward
            </span>
          </motion.div>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-12 grid grid-cols-1 gap-3 md:grid-cols-3"
        >
          {tiers.map((tier) => (
            <motion.article
              key={tier.index}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.035] p-6 backdrop-blur-md transition-colors duration-300 hover:border-accent-primary/30"
            >
              <div
                aria-hidden="true"
                className="absolute right-0 top-0 h-32 w-32 bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.16),transparent_68%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/0 to-transparent transition-all duration-500 group-hover:via-accent-primary/50"
              />

              <div className="relative flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-primary/20 bg-gradient-to-br from-accent-primary/[0.12] to-white/[0.02] text-lg shadow-[0_0_28px_-12px_rgba(255,184,0,0.65)]">
                  {tier.icon}
                </span>
                <span className="font-display text-[10px] tracking-[0.2em] text-white/15">
                  {tier.index}
                </span>
              </div>

              <p className="text-gold-gradient relative mt-7 inline-block text-[2.35rem] font-semibold leading-none tracking-[-0.03em]">
                {tier.amount}
              </p>

              <p className="relative mt-3 max-w-[17rem] text-[13px] leading-relaxed text-white/55">
                {tier.text}
              </p>
            </motion.article>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
          className="mt-4 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-5 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.035] text-accent-primary">
              <Users size={13} strokeWidth={1.7} />
            </span>
            <div>
              <p className="text-[12px] leading-relaxed text-white/65">
                {t('landing.affiliate.note')}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/35">
                {t('landing.affiliate.perk1')}
              </p>
            </div>
          </div>

          <a
            href={authenticated ? '/app' : '/login'}
            className="group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent-primary px-5 py-2.5 text-[12px] font-semibold text-[#07070A] transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_30px_-8px_rgba(255,184,0,0.55)]"
          >
            {t('landing.affiliate.cta')}
            <ArrowUpRight
              size={14}
              strokeWidth={2.2}
              className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
