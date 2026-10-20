/**
 * Logik paparan Peta Empayar Affiliate 4-Tingkat.
 *
 * Tier 1 (Direct) sentiasa terbuka. Tier 2–4 memerlukan syarat rangkaian
 * yang berbeza. Semua ganjaran hanya dibayar apabila downline membuat
 * Top-Up — pendaftaran sahaja tidak mengira.
 */

import type { AffiliateStats } from '../hooks/useAffiliate';

export const FOUNDING_TARGET = 10;
export const TIER2_ACTIVE_DIRECTS_TARGET = 3;
export const TIER3_DIRECTS_TARGET = 10;
export const TIER3_SQUAD_TARGET = 5;

export type AffiliateTierId = 1 | 2 | 3 | 4;
export type AffiliateTierIconKey = 'users' | 'shield' | 'swords' | 'crown';
export type AffiliateRequirementKey = 'activeDirects' | 'directs' | 'squad' | 'founding';

export interface AffiliateTierRequirement {
  key: AffiliateRequirementKey;
  current: number;
  target: number;
  met: boolean;
}

export interface AffiliateTier {
  id: AffiliateTierId;
  nameKey: string;
  /** Kadar kredit AI (contoh: 90). */
  rateKey: string;
  /** Kadar komisen tunai (contoh: 10%). */
  cashRateKey: string;
  descKey: string;
  requirementKey: string;
  icon: AffiliateTierIconKey;
  unlocked: boolean;
  requirements: AffiliateTierRequirement[];
  /** Founding Affiliate slots sudah penuh tetapi pengguna belum memegang badge. */
  slotsFull: boolean;
}

function requirement(
  key: AffiliateRequirementKey,
  current: number,
  target: number,
): AffiliateTierRequirement {
  const safeCurrent = Math.max(0, Math.min(current, target));
  return {
    key,
    current: safeCurrent,
    target,
    met: current >= target,
  };
}

/**
 * Bina keadaan visual 4 tier daripada statistik affiliate.
 *
 * Nota: `squadActive` ialah downline Tier 2 yang aktif. Jika backend belum
 * memulangkan medan itu, hook menggunakan `activeDirects` sebagai anggaran.
 */
export function buildAffiliateTiers(stats: AffiliateStats): AffiliateTier[] {
  const directSignups = Math.max(0, stats.signups);
  const activeDirects = Math.max(0, stats.activeDirects);
  const squadActive = Math.max(0, stats.squadActive);
  const foundingProgress = Math.min(
    Math.max(0, stats.successfulReferralTopups),
    FOUNDING_TARGET,
  );
  const slotsFull = !stats.isFoundingAffiliate && stats.foundingClaimed >= 100;

  const tier2Unlocked = activeDirects >= TIER2_ACTIVE_DIRECTS_TARGET;
  const tier3Unlocked =
    tier2Unlocked &&
    directSignups >= TIER3_DIRECTS_TARGET &&
    squadActive >= TIER3_SQUAD_TARGET;
  const tier4Unlocked = stats.isFoundingAffiliate;

  return [
    {
      id: 1,
      nameKey: 'affiliate.tier1Name',
      rateKey: 'affiliate.tier1Rate',
      cashRateKey: 'affiliate.tier1CashRate',
      descKey: 'affiliate.tier1Desc',
      requirementKey: 'affiliate.tier1Requirement',
      icon: 'users',
      unlocked: true,
      requirements: [],
      slotsFull: false,
    },
    {
      id: 2,
      nameKey: 'affiliate.tier2Name',
      rateKey: 'affiliate.tier2Rate',
      cashRateKey: 'affiliate.tier2CashRate',
      descKey: 'affiliate.tier2Desc',
      requirementKey: 'affiliate.tier2Requirement',
      icon: 'shield',
      unlocked: tier2Unlocked,
      requirements: tier2Unlocked
        ? []
        : [
            requirement(
              'activeDirects',
              activeDirects,
              TIER2_ACTIVE_DIRECTS_TARGET,
            ),
          ],
      slotsFull: false,
    },
    {
      id: 3,
      nameKey: 'affiliate.tier3Name',
      rateKey: 'affiliate.tier3Rate',
      cashRateKey: 'affiliate.tier3CashRate',
      descKey: 'affiliate.tier3Desc',
      requirementKey: 'affiliate.tier3Requirement',
      icon: 'swords',
      unlocked: tier3Unlocked,
      requirements: tier3Unlocked
        ? []
        : [
            requirement('directs', directSignups, TIER3_DIRECTS_TARGET),
            requirement('squad', squadActive, TIER3_SQUAD_TARGET),
          ],
      slotsFull: false,
    },
    {
      id: 4,
      nameKey: 'affiliate.tier4Name',
      rateKey: 'affiliate.tier4Rate',
      cashRateKey: 'affiliate.tier4CashRate',
      descKey: 'affiliate.tier4Desc',
      requirementKey: 'affiliate.tier4Requirement',
      icon: 'crown',
      unlocked: tier4Unlocked,
      requirements:
        tier4Unlocked || slotsFull
          ? []
          : [requirement('founding', foundingProgress, FOUNDING_TARGET)],
      slotsFull,
    },
  ];
}
