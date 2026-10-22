import React from 'react';
import { Check, Crown, Gem, Info, Lock, User, Users } from 'lucide-react';
import type { AffiliateStats } from '../hooks/useAffiliate';
import { useLangStore } from '../store/useLangStore';
import {
  buildAffiliateTiers,
  type AffiliateRequirementKey,
  type AffiliateTier,
  type AffiliateTierIconKey,
} from '../utils/affiliateTiers';

/** Ikon minimalis — satu keluarga stroke 1.5 untuk rupa institusi. */
const TIER_ICONS: Record<AffiliateTierIconKey, typeof User> = {
  user: User,
  users: Users,
  gem: Gem,
  crown: Crown,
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

/** Bar syarat nipis (h-1) — petunjuk halus, bukan elemen utama. */
const RequirementBar: React.FC<RequirementBarProps> = ({
  label,
  current,
  target,
  met,
}) => {
  const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span
          className={`text-[10px] leading-none ${
            met ? 'text-accent-primary/85' : 'text-text-tertiary'
          }`}
        >
          {label}
        </span>
        <span
          className={`font-mono text-[9px] leading-none tabular-nums ${
            met ? 'text-accent-primary/85' : 'text-text-tertiary/80'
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
        className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.055]"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${
            met ? 'bg-accent-primary' : 'bg-accent-primary/45'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

interface TierRowProps {
  tier: AffiliateTier;
}

const TierRow: React.FC<TierRowProps> = ({ tier }) => {
  const { t } = useLangStore();
  const Icon = TIER_ICONS[tier.icon];
  const unlocked = tier.unlocked;

  return (
    <li className="py-5 first:pt-4 last:pb-4">
      <div className="flex items-start gap-3.5">
        <Icon
          size={17}
          strokeWidth={1.5}
          aria-hidden="true"
          className={`mt-[3px] shrink-0 ${
            unlocked ? 'text-accent-primary/80' : 'text-text-tertiary'
          }`}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h4
              className={`truncate text-[13px] font-medium tracking-[0.01em] ${
                unlocked ? 'text-text-primary' : 'text-text-secondary'
              }`}
            >
              {t(tier.nameKey)}
            </h4>
            {unlocked ? (
              <Check
                size={12}
                strokeWidth={1.5}
                aria-hidden="true"
                className="shrink-0 text-accent-primary/70"
              />
            ) : (
              <Lock
                size={12}
                strokeWidth={1.5}
                aria-hidden="true"
                className="shrink-0 text-text-tertiary"
              />
            )}
            <span className="sr-only">
              {unlocked ? t('affiliate.unlocked') : t('affiliate.locked')}
            </span>
          </div>

          <p className="mt-1 text-[10.5px] leading-relaxed text-text-tertiary">
            {t(tier.descKey)}
          </p>

          {!unlocked && (
            <p className="mt-1.5 text-[10px] leading-relaxed text-text-secondary/80">
              {t(tier.requirementKey)}
            </p>
          )}

          {!unlocked && tier.requirements.length > 0 && (
            <div className="mt-3.5 space-y-2.5">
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
        </div>

        <div className="shrink-0 pl-1 text-right">
          <p
            className={`font-mono text-[20px] font-semibold leading-none tracking-tight tabular-nums ${
              unlocked ? 'text-accent-primary' : 'text-accent-primary/55'
            }`}
          >
            {t(tier.cashRateKey)}
            <span className="ml-1 text-[8.5px] font-normal uppercase tracking-[0.16em] text-text-tertiary">
              {t('affiliate.cash')}
            </span>
          </p>
          <p className="mt-1.5 font-mono text-[10px] leading-none tabular-nums text-text-tertiary">
            +{t(tier.rateKey)} {t('affiliate.credits')}
          </p>
        </div>
      </div>

      {tier.id === 4 && unlocked && (
        <div className="mt-3 flex items-center gap-1.5 pl-[30px] text-[9px] font-medium uppercase tracking-[0.16em] text-accent-primary/80">
          <Crown size={11} strokeWidth={1.5} aria-hidden="true" />
          {t('affiliate.foundingAffiliate')}
        </div>
      )}

      {tier.slotsFull && (
        <p
          role="status"
          className="mt-2.5 pl-[30px] text-[9.5px] leading-relaxed text-accent-down"
        >
          {t('affiliate.foundingFull')}
        </p>
      )}
    </li>
  );
};

interface AffiliateEmpireMapProps {
  stats: AffiliateStats;
}

/**
 * Peta Empayar Affiliate — senarai institusi 4 tingkat.
 *
 * Gaya: baris berdivider, ikon halus, peratus tunai sebagai angka utama.
 * Tiada kad tebal, piramid, atau butang status besar.
 */
export const AffiliateEmpireMap: React.FC<AffiliateEmpireMapProps> = ({ stats }) => {
  const { t } = useLangStore();
  const tiers = buildAffiliateTiers(stats);

  return (
    <section aria-label={t('affiliate.empireTitle')} className="relative mt-8">
      <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-3">
        <div>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-text-secondary">
            {t('affiliate.empireTitle')}
          </h3>
          <p className="mt-1.5 text-[10px] leading-relaxed text-text-tertiary">
            {t('affiliate.empireSubtitle')}
          </p>
        </div>
        <span className="shrink-0 pb-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-text-tertiary">
          4 {t('affiliate.tiers')}
        </span>
      </div>

      <ol className="divide-y divide-white/[0.06]">
        {[...tiers].reverse().map((tier) => (
          <TierRow key={tier.id} tier={tier} />
        ))}
      </ol>

      <div className="mt-1 flex items-start gap-2 border-t border-white/[0.06] pt-4">
        <Info
          size={12}
          strokeWidth={1.5}
          aria-hidden="true"
          className="mt-px shrink-0 text-text-tertiary"
        />
        <p className="text-[9.5px] leading-relaxed text-text-tertiary">
          {t('affiliate.topupOnlyNote')}
        </p>
      </div>
    </section>
  );
};
