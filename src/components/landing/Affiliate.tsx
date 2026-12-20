import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Crown,
  Gem,
  Lock,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { SectionHeading } from './SectionHeading';
import { EASE, fadeUp, staggerContainer, VIEWPORT } from './motion';

/**
 * Seksyen Affiliate di landing page.
 *
 * Kadar komisen dan syarat membuka talian berdasarkan data yang ada dalam
 * repositori (zh.ts tier block). Tidak ada perubahan kepada peratus komisen,
 * imbasan atau logik rujukan.
 */
const TIERS = [
  {
    tier: '01',
    icon: Users,
    unlocked: true,
    name: 'Direct Friends',
    credits: '+90',
    cash: '10%',
    desc:
      'Earn 90 AI credits and a 10% cash commission on every top-up by a direct referral.',
    requirement: 'Base tier — no minimum requirement.',
    requirementMet: true,
  },
  {
    tier: '02',
    icon: Shield,
    unlocked: false,
    name: 'Squad',
    credits: '+10',
    cash: '3%',
    desc:
      'Earn 10 AI credits and a 3% cash commission on every top-up by a squad referral.',
    requirement: '3 active direct referrals.',
    requirementMet: false,
  },
  {
    tier: '03',
    icon: Gem,
    unlocked: false,
    name: 'Legion',
    credits: '+5',
    cash: '2%',
    desc:
      'Earn 5 AI credits and a 2% cash commission on every top-up by a legion referral.',
    requirement: '10 direct referrals and 5 active squad members.',
    requirementMet: false,
  },
  {
    tier: '04',
    icon: Crown,
    unlocked: false,
    name: 'Empire',
    credits: '+2',
    cash: '1%',
    desc:
      'Earn 2 AI credits and a 1% cash commission on every top-up by an empire referral.',
    requirement: '10 successful referral top-ups + Founding Affiliate badge.',
    requirementMet: false,
  },
] as const;

export function Affiliate() {
  const authenticated = useAuthStore((s) => s.status === 'authenticated');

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
            eyebrow="Affiliate programme"
            title="Share the signal"
            description="Share your unique invite link. Unlock four tiers as your network grows — every bonus is paid only when your downline tops up."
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
              4-Tier Empire
            </span>
          </motion.div>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {TIERS.map((tier) => {
            const Icon = tier.icon;
            return (
              <motion.article
                key={tier.tier}
                variants={fadeUp}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className={`group relative overflow-hidden rounded-2xl border p-6 backdrop-blur-md transition-colors duration-300 ${
                  tier.unlocked
                    ? 'border-accent-primary/35 bg-[linear-gradient(135deg,rgba(255,226,122,0.12),rgba(255,184,0,0.05)_48%,rgba(255,255,255,0.025))] hover:border-accent-primary/55'
                    : 'border-white/[0.09] bg-white/[0.035] hover:border-accent-primary/30'
                }`}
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
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                      tier.unlocked
                        ? 'border-accent-primary/35 bg-accent-primary/[0.12] text-accent-primary shadow-[0_0_28px_-12px_rgba(255,184,0,0.8)]'
                        : 'border-white/10 bg-white/[0.035] text-white/55'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.6} />
                  </span>
                  <span className="font-display text-[10px] tracking-[0.2em] text-white/15">
                    {tier.tier}
                  </span>
                </div>

                <div className="relative mt-7">
                  <div className="flex items-baseline gap-2">
                    <p
                      className={`inline-block text-[2.35rem] font-semibold leading-none tracking-[-0.03em] ${
                        tier.unlocked ? 'text-white' : 'text-white/70'
                      }`}
                    >
                      {tier.credits}
                    </p>
                    <span className="text-[10px] uppercase tracking-[0.14em] text-white/35">
                      AI credits
                    </span>
                  </div>
                  <p className="text-gold-gradient mt-2 inline-block font-mono text-[15px] font-semibold leading-none">
                    {tier.cash} cash commission
                  </p>
                </div>

                <p className="relative mt-2 text-[13px] font-semibold text-white/85">
                  {tier.name}
                </p>
                <p className="relative mt-2 max-w-[17rem] text-[13px] leading-relaxed text-white/55">
                  {tier.desc}
                </p>

                <div
                  className={`relative mt-4 flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] leading-tight ${
                    tier.unlocked
                      ? 'border-accent-primary/30 bg-accent-primary/[0.07] text-accent-primary'
                      : 'border-white/[0.07] bg-black/20 text-white/45'
                  }`}
                >
                  {tier.unlocked ? (
                    <Check size={11} strokeWidth={2.4} aria-hidden="true" />
                  ) : (
                    <Lock size={11} strokeWidth={2.1} aria-hidden="true" />
                  )}
                  <span>{tier.requirement}</span>
                </div>
              </motion.article>
            );
          })}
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
                AI credits and cash commissions are paid only when your downline makes a real top-up.
                Sign-ups alone do not qualify.
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/35">
                Unique referral link on every account
              </p>
            </div>
          </div>

          <a
            href={authenticated ? '/app' : '/login'}
            className="group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent-primary px-5 py-2.5 text-[12px] font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_30px_-8px_rgba(255,184,0,0.55)]"
          >
            Start inviting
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
