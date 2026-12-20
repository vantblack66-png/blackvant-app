import { MotionConfig } from 'framer-motion';
import { ArrowUpRight, Coins, Sparkles, Users } from 'lucide-react';
import { ProductNav } from '../components/layout/ProductNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { Affiliate } from '../components/landing/Affiliate';
import { SectionHeading } from '../components/landing/SectionHeading';
import { useSeo } from '../hooks/useSeo';
import { useAuthStore } from '../store/useAuthStore';

const HIGHLIGHTS = [
  { icon: Users, label: '4-tier referral network' },
  { icon: Coins, label: '10% cash on direct top-ups' },
  { icon: Sparkles, label: 'Credits unlock as your team grows' },
];

/**
 * Halaman awam `/affiliate`.
 * Memasang semula seksyen Affiliate landing supaya pautan navbar mempunyai
 * halaman tersendiri, tanpa menyalin kandungan.
 */
export function AffiliatePage() {
  const authenticated = useAuthStore((s) => s.status === 'authenticated');

  useSeo({
    title: 'Affiliate Programme — Share the Signal | BlackVant',
    description:
      'Earn AI credits and cash commissions when your network tops up. Four affiliate tiers, transparent payouts and a unique referral link on every BlackVant account.',
    path: '/affiliate',
  });

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#affiliate"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to programme details
        </a>

        <ProductNav />

        <main>
          <section className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,#000_10%,transparent_100%)]" />
              <div className="absolute -top-48 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.11),transparent_68%)] blur-2xl" />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-bg-base" />
            </div>

            <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16 lg:py-20">
              <p className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-accent-primary">
                <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                BlackVant partner programme
              </p>

              <h1 className="mt-6 max-w-3xl text-balance text-[2.6rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[3.4rem]">
                Share the signal.
                <br />
                <span className="text-gold-gradient">Build an empire.</span>
              </h1>

              <p className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-white/55">
                Invite traders to BlackVant and earn as your network grows. Bonuses are tied to
                real top-ups — not empty sign-ups — so rewards stay honest on both sides.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href={authenticated ? '/app' : '/login'}
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3.5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]"
                >
                  {authenticated ? 'Open your affiliate dashboard' : 'Start inviting'}
                  <ArrowUpRight
                    size={16}
                    strokeWidth={2.2}
                    className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </a>
                <a
                  href="/platform"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.025] px-6 py-3.5 text-sm font-medium text-text-primary transition-all duration-300 hover:border-white/25 hover:bg-white/[0.06]"
                >
                  Explore the platform
                </a>
              </div>

              <div className="mt-10 grid gap-3 border-t border-white/[0.07] pt-6 sm:grid-cols-3">
                {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-center gap-2.5 text-[11px] text-white/55">
                    <Icon size={14} strokeWidth={1.7} className="shrink-0 text-accent-primary" />
                    {label}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <Affiliate />

          {/* FAQ */}
          <section id="affiliate-faq" className="relative scroll-mt-24 border-t border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
              <SectionHeading
                eyebrow="Frequently asked questions"
                title="Programme FAQ"
                description="Commissions, payouts and eligibility — explained plainly."
              />

              <div className="mt-12 space-y-3 text-[13px] leading-relaxed">
                {[
                  {
                    q: 'How do I earn commissions?',
                    a: 'Share your unique referral link. You earn AI credits and a cash commission only when a referred user makes a real top-up — sign-ups alone do not qualify.',
                  },
                  {
                    q: 'What are the four tiers?',
                    a: 'Direct Friends (+90 credits + 10% cash), Squad (+10 credits + 3% cash), Legion (+5 credits + 2% cash) and Empire (+2 credits + 1% cash). Higher tiers require more active referrals and top-ups.',
                  },
                  {
                    q: "Do I get paid for sign-ups?",
                    a: 'No. Rewards are paid only on successful top-ups by your downline. This keeps payouts honest on both sides.',
                  },
                  {
                    q: 'Can I change my referral code?',
                    a: 'No. Every account receives a fixed unique referral link that cannot be changed or transferred.',
                  },
                  {
                    q: 'Are commissions guaranteed?',
                    a: 'No. Commissions depend on real top-ups by referred users and are subject to the programme terms in the app.',
                  },
                  {
                    q: 'Who can join the programme?',
                    a: 'Any BlackVant account holder. Sign in to access your referral link and affiliate dashboard.',
                  },
                ].map(({ q, a }) => (
                  <details
                    key={q}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5"
                  >
                    <summary
                      className="flex items-center justify-between cursor-pointer list-none font-medium text-text-primary"
                    >
                      {q}
                      <span className="shrink-0 text-accent-primary">→</span>
                    </summary>
                    <p className="mt-3 text-white/55">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
}

export default AffiliatePage;
