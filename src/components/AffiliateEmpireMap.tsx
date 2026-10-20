import React from 'react';
import { Check, Crown, Info, Lock, Shield, Swords, Users } from 'lucide-react';
import type { AffiliateStats } from '../hooks/useAffiliate';
import { useLangStore } from '../store/useLangStore';
import {
  buildAffiliateTiers,
  type AffiliateRequirementKey,
  type AffiliateTier,
  type AffiliateTierId,
} from '../utils/affiliateTiers';

const TIER_ICONS = {
  users: Users,
  shield: Shield,
  swords: Swords,
  crown: Crown,
} as const;

/** Lebar bertingkat — membentuk piramid (Tier 4 paling atas, Tier 1 asas). */
const TIER_WIDTHS: Record<AffiliateTierId, string> = {
  4: 'sm:w-[78%]',
  3: 'sm:w-[86%]',
  2: 'sm:w-[94%]',
  1: 'sm:w-full',
};

const REQUIREMENT_LABELS: Record<AffiliateRequirementKey, string> = {
  activeDirects: 'affiliate.requirementActiveDirects',
  directs: 'affiliate.requirementDirects',
  squad: 'affiliate.requirementSquad',
  founding: 'affiliate.requirementFounding',
};

interface RequirementBarProps {
  label: string;
  current: number;
  target: number;
  met: boolean;
}

const RequirementBar: React.FC<RequirementBarProps> = ({
  label,
  current,
  target,
  met,
}) => {
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[9.5px] leading-tight ${
            met ? 'font-medium text-accent-primary/90' : 'text-text-tertiary'
          }`}
        >
          {label}
        </span>
        <span
          className={`font-mono text-[9px] tabular-nums ${
            met ? 'text-accent-primary' : 'text-text-tertiary'
          }`}
        >
          {percent}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={current}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full border border-white/[0.07] bg-black/35"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${
            met
              ? 'bg-[linear-gradient(90deg,#B8860B_0%,#FFB800_55%,#FFE27A_100%)] shadow-[0_0_12px_rgba(255,184,0,0.55)]'
              : 'bg-[linear-gradient(90deg,rgba(184,134,11,0.65),rgba(255,184,0,0.55))]'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

interface TierCardProps {
  tier: AffiliateTier;
}

const TierCard: React.FC<TierCardProps> = ({ tier }) => {
  const { t } = useLangStore();
  const Icon = TIER_ICONS[tier.icon];
  const unlocked = tier.unlocked;

  return (
    <li className={`relative mx-auto w-full ${TIER_WIDTHS[tier.id]}`}>
      <div
        className={`relative overflow-hidden rounded-xl border p-3.5 backdrop-blur transition-colors duration-300 ${
          unlocked
            ? 'border-accent-primary/45 bg-[linear-gradient(135deg,rgba(255,226,122,0.16),rgba(255,184,0,0.07)_48%,rgba(255,255,255,0.02))] shadow-[0_0_34px_-14px_rgba(255,184,0,0.72)]'
            : 'border-white/10 bg-white/[0.025] hover:border-white/15'
        }`}
      >
        {unlocked && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-accent-highlight/80 to-transparent"
          />
        )}

        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              unlocked
                ? 'border-accent-primary/40 bg-accent-primary/15 text-accent-primary shadow-[0_0_22px_-8px_rgba(255,184,0,0.8)]'
                : 'border-white/10 bg-white/[0.035] text-text-tertiary'
            }`}
          >
            <Icon size={16} strokeWidth={1.7} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                className={`text-[9px] font-medium uppercase tracking-[0.18em] ${
                  unlocked ? 'text-accent-primary/75' : 'text-text-tertiary'
                }`}
              >
                {t('affiliate.tierLabel', { tier: tier.id })}
              </span>
              <span className="text-sm font-semibold text-text-primary">
                {t(tier.nameKey)}
              </span>
            </div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-text-secondary">
              {t(tier.descKey)}
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-text-tertiary">
              {t(tier.requirementKey)}
            </p>
          </div>

          <div className="shrink-0 rounded-lg border border-white/[0.07] bg-black/25 px-2.5 py-2 text-right">
            <p
              className={`font-mono text-base leading-none tabular-nums ${
                unlocked ? 'text-text-primary' : 'text-text-secondary'
              }`}
            >
              +{t(tier.rateKey)}
            </p>
            <p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-text-tertiary">
              {t('affiliate.credits')}
            </p>
            <p className="text-gold-gradient mt-1.5 inline-block font-mono text-sm font-semibold leading-none tabular-nums">
              {t(tier.cashRateKey)}
            </p>
            <p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-text-tertiary">
              {t('affiliate.cash')}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${
              unlocked
                ? 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary'
                : 'border-white/10 bg-white/[0.03] text-text-tertiary'
            }`}
          >
            {unlocked ? (
              <Check size={10} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <Lock size={10} strokeWidth={2.2} aria-hidden="true" />
            )}
            {unlocked ? t('affiliate.unlocked') : t('affiliate.locked')}
          </span>
          <span className="text-[9px] leading-tight text-text-tertiary">
            {unlocked ? t('affiliate.unlockedHint') : t('affiliate.lockedHint')}
          </span>
        </div>

        {!unlocked && tier.requirements.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
            {tier.requirements.map((req) => {
              const label = t(REQUIREMENT_LABELS[req.key], {
                current: req.current,
                target: req.target,
              });
              return (
                <RequirementBar
                  key={req.key}
                  label={label}
                  current={req.current}
                  target={req.target}
                  met={req.met}
                />
              );
            })}
          </div>
        )}

        {tier.slotsFull && (
          <p
            role="status"
            className="mt-2.5 rounded-md border border-accent-down/25 bg-accent-down/[0.08] px-2.5 py-1.5 text-[9.5px] leading-relaxed text-accent-down"
          >
            {t('affiliate.foundingFull')}
          </p>
        )}

        {tier.id === 4 && unlocked && (
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-accent-primary/20 pt-2.5 text-[10px] font-semibold tracking-wide text-accent-primary">
            <Crown size={12} strokeWidth={2} aria-hidden="true" />
            {t('affiliate.foundingAffiliate')}
          </div>
        )}
      </div>
    </li>
  );
};

interface AffiliateEmpireMapProps {
  stats: AffiliateStats;
}

/**
 * Peta Empayar Affiliate — piramid 4 tingkat dengan status Lock/Unlock,
 * progress bar syarat, dan aksen gold untuk tier yang sudah terbuka.
 */
export const AffiliateEmpireMap: React.FC<AffiliateEmpireMapProps> = ({ stats }) => {
  const { t } = useLangStore();
  const tiers = buildAffiliateTiers(stats);

  return (
    <section
      aria-label={t('affiliate.empireTitle')}
      className="relative mt-5 overflow-hidden rounded-xl border border-accent-primary/15 bg-[linear-gradient(180deg,rgba(255,184,0,0.055),rgba(255,255,255,0.02)_38%,rgba(255,255,255,0.01))] p-4 backdrop-blur"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/45 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.14),transparent_68%)] blur-2xl"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary/85">
            {t('affiliate.empireTitle')}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-text-tertiary">
            {t('affiliate.empireSubtitle')}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-accent-primary/25 bg-accent-primary/[0.07] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-accent-primary/90">
          4 {t('affiliate.tiers')}
        </span>
      </div>

      <ol className="relative mt-4 space-y-2.5">
        {[...tiers].reverse().map((tier) => (
          <TierCard key={tier.id} tier={tier} />
        ))}
      </ol>

      <div className="relative mt-3.5 flex items-start gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2.5">
        <Info
          size={12}
          strokeWidth={1.7}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-accent-primary/65"
        />
        <p className="text-[9.5px] leading-relaxed text-text-tertiary">
          {t('affiliate.topupOnlyNote')}
        </p>
      </div>
    </section>
  );
};
