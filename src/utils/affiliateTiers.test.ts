import { describe, expect, it } from 'vitest';
import type { AffiliateStats } from '../hooks/useAffiliate';
import { buildAffiliateTiers } from './affiliateTiers';

function makeStats(overrides: Partial<AffiliateStats> = {}): AffiliateStats {
  return {
    referral_code: 'TESTCODE',
    referral_earnings: 0,
    signups: 0,
    topups: 0,
    successfulReferralTopups: 0,
    activeDirects: 0,
    squadActive: 0,
    isFoundingAffiliate: false,
    foundingClaimed: 0,
    cashCommission: 0,
    ...overrides,
  };
}

describe('buildAffiliateTiers', () => {
  it('opens only the base Direct Friends tier for a new affiliate', () => {
    const tiers = buildAffiliateTiers(makeStats());

    expect(tiers.map((tier) => tier.unlocked)).toEqual([true, false, false, false]);
    expect(tiers[1].requirements[0]).toMatchObject({
      key: 'activeDirects',
      current: 0,
      target: 3,
      met: false,
    });
    expect(tiers[2].requirements.map((req) => req.key)).toEqual(['directs', 'squad']);
  });

  it('unlocks Squad at 3 active directs', () => {
    const tiers = buildAffiliateTiers(
      makeStats({ signups: 4, activeDirects: 3, successfulReferralTopups: 3 }),
    );

    expect(tiers[1].unlocked).toBe(true);
    expect(tiers[1].requirements).toEqual([]);
    expect(tiers[2].unlocked).toBe(false);
  });

  it('unlocks Legion with 10 directs and 5 Squad', () => {
    const tiers = buildAffiliateTiers(
      makeStats({
        signups: 10,
        activeDirects: 5,
        successfulReferralTopups: 5,
        squadActive: 5,
      }),
    );

    expect(tiers[1].unlocked).toBe(true);
    expect(tiers[2].unlocked).toBe(true);
    expect(tiers[3].unlocked).toBe(false);
  });

  it('unlocks Empire only with the Founding Affiliate badge', () => {
    const tiers = buildAffiliateTiers(
      makeStats({
        signups: 12,
        activeDirects: 10,
        successfulReferralTopups: 10,
        squadActive: 6,
        isFoundingAffiliate: true,
      }),
    );

    expect(tiers[3].unlocked).toBe(true);
    expect(tiers[3].requirements).toEqual([]);
  });

  it('keeps Empire locked and flags full slots when the badge cannot be claimed', () => {
    const tiers = buildAffiliateTiers(
      makeStats({
        signups: 12,
        activeDirects: 10,
        successfulReferralTopups: 10,
        squadActive: 6,
        foundingClaimed: 100,
      }),
    );

    expect(tiers[3].unlocked).toBe(false);
    expect(tiers[3].slotsFull).toBe(true);
    expect(tiers[3].requirements).toEqual([]);
  });

  it('clamps progress values to their targets', () => {
    const tiers = buildAffiliateTiers(
      makeStats({ signups: 25, activeDirects: 2, successfulReferralTopups: 2, squadActive: 2 }),
    );

    expect(tiers[1].requirements[0]).toMatchObject({ current: 2, target: 3, met: false });
    expect(tiers[2].requirements[0]).toMatchObject({ current: 10, target: 10, met: true });
    expect(tiers[2].requirements[1]).toMatchObject({ current: 2, target: 5, met: false });
  });
});
