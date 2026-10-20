import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Gift, Loader2, Users, Wallet, X } from 'lucide-react';
import { useAffiliate } from '../hooks/useAffiliate';
import { useLangStore } from '../store/useLangStore';
import { buildReferralLink } from '../lib/referral';

interface AffiliateModalProps {
  open: boolean;
  onClose: () => void;
}

/** Tiga peringkat Tiered Reward — jumlah diasingkan supaya boleh diwarnakan gold. */
const REWARD_TIERS = [
  {
    icon: '🎁',
    amountKey: 'affiliate.rewardSignupAmount',
    textKey: 'affiliate.rewardSignupText',
  },
  {
    icon: '💰',
    amountKey: 'affiliate.rewardTopupAmount',
    textKey: 'affiliate.rewardTopupText',
  },
  {
    icon: '💸',
    amountKey: 'affiliate.rewardCommissionAmount',
    textKey: 'affiliate.rewardCommissionText',
  },
] as const;

/** Bilangan Top-Up berjaya untuk membuka Founding Affiliate Badge. */
const FOUNDING_TARGET = 10;

/**
 * Modal Program Affiliate — pautan unik, statistik Tiered Reward,
 * dan senarai ganjaran berperingkat (glassmorphism + aksen gold).
 */
export const AffiliateModal: React.FC<AffiliateModalProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const { stats, loading, failed } = useAffiliate(open);

  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tutup dengan Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Bersihkan timer salin
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Reset status "disalin" setiap kali modal dibuka semula
  useEffect(() => {
    if (open) setCopied(false);
  }, [open]);

  if (!open) return null;

  const code = stats?.referral_code ?? '';
  const link = code ? buildReferralLink(code) : '';
  const isFoundingAffiliate = stats?.isFoundingAffiliate ?? false;
  const successfulTopups = isFoundingAffiliate
    ? FOUNDING_TARGET
    : Math.min(stats?.successfulReferralTopups ?? 0, FOUNDING_TARGET);
  const progressPercent = Math.round((successfulTopups / FOUNDING_TARGET) * 100);

  const handleCopy = async () => {
    if (!link) return;

    let ok = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
        ok = true;
      }
    } catch {
      // Clipboard API disekat — cuba fallback di bawah
    }

    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = link;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }

    if (!ok) return;

    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('affiliate.title')}
    >
      {/* Latar gelap */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-bg-panel/85 p-5 shadow-[0_30px_90px_-30px_rgba(0,0,0,0.95)] backdrop-blur-2xl sm:p-7">
          {/* Glow premium */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.16),transparent_68%)] blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/45 to-transparent"
          />

          {/* Tutup */}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('affiliate.close')}
            className="absolute right-3 top-3 z-10 p-2 text-text-tertiary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          {/* Tajuk */}
          <div className="relative flex items-start gap-3 pr-8">
            <span className="flex items-center justify-center w-10 h-10 rounded-full border border-accent-primary/25 bg-gradient-to-br from-accent-primary/20 to-accent-primary/[0.03] text-accent-primary shrink-0 shadow-[0_0_24px_-8px_rgba(255,184,0,0.55)]">
              <Gift size={18} strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="font-semibold text-text-primary">{t('affiliate.title')}</h2>
              <p className="text-xs text-text-secondary mt-1">{t('affiliate.subtitle')}</p>
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-secondary">
              <Loader2 size={16} className="animate-spin" />
              {t('affiliate.loading')}
            </div>
          )}

          {!loading && failed && (
            <p role="alert" className="mt-6 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2.5 text-xs text-accent-down">
              {t('affiliate.error')}
            </p>
          )}

          {!loading && !failed && stats && (
            <>
              {/* Kod + pautan penuh + butang copy */}
              <div className="relative mt-6">
                <label className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                  {t('affiliate.yourLink')}
                </label>

                {code && (
                  <p className="mt-2 text-[11px] text-text-tertiary font-mono">
                    {t('affiliate.code')}: {code}
                  </p>
                )}

                {code ? (
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                    <input
                      readOnly
                      value={link}
                      onFocus={(event) => event.currentTarget.select()}
                      onClick={(event) => event.currentTarget.select()}
                      aria-label={t('affiliate.yourLink')}
                      title={link}
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/25 px-3 py-2.5 font-mono text-[11px] text-text-primary backdrop-blur focus:border-accent-primary/60 focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={!link}
                      className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-accent-primary/40 bg-accent-primary/10 px-4 py-2.5 text-xs font-semibold text-accent-primary transition-colors hover:bg-accent-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? t('affiliate.copied') : t('affiliate.copy')}
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down">
                    {t('affiliate.error')}
                  </p>
                )}
              </div>

              {/* Statistik Tiered Reward — berapa daftar & berapa Top-Up */}
              <div className="relative mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 backdrop-blur">
                  <div className="flex items-center gap-1.5 text-text-tertiary">
                    <Users size={13} strokeWidth={1.5} />
                    <span className="text-[10px] uppercase tracking-wider">
                      {t('affiliate.signups')}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-2xl leading-none text-text-primary tabular-nums">
                    {stats.signups.toLocaleString()}
                  </p>
                </div>

                <div className="rounded-xl border border-accent-primary/15 bg-gradient-to-b from-accent-primary/[0.07] to-white/[0.02] px-4 py-3 backdrop-blur">
                  <div className="flex items-center gap-1.5 text-accent-primary/70">
                    <Wallet size={13} strokeWidth={1.5} />
                    <span className="text-[10px] uppercase tracking-wider">
                      {t('affiliate.topups')}
                    </span>
                  </div>
                  <p className="text-gold-gradient mt-1.5 inline-block font-mono text-2xl leading-none tabular-nums">
                    {stats.topups.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Progress Founding Affiliate Badge */}
              <div className="relative mt-5 overflow-hidden rounded-xl border border-white/10 bg-white/[0.025] p-4 backdrop-blur">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-text-secondary">
                    {t('affiliate.topupProgress')}
                  </span>
                  <span className="font-mono text-xs font-semibold text-text-primary tabular-nums">
                    {successfulTopups}{' '}
                    <span className="font-normal text-text-tertiary">/ {FOUNDING_TARGET}</span>
                  </span>
                </div>

                <div
                  className="mt-2.5 h-2 overflow-hidden rounded-full border border-white/[0.08] bg-black/30"
                  role="progressbar"
                  aria-label={t('affiliate.topupProgress')}
                  aria-valuemin={0}
                  aria-valuemax={FOUNDING_TARGET}
                  aria-valuenow={successfulTopups}
                >
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#B8860B_0%,#FFB800_55%,#FFE27A_100%)] shadow-[0_0_16px_rgba(255,184,0,0.6)] transition-[width] duration-700 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                {isFoundingAffiliate ? (
                  <div className="relative mt-3 flex items-center justify-center gap-2 overflow-hidden rounded-lg border border-accent-primary/40 bg-[linear-gradient(135deg,rgba(255,226,122,0.22),rgba(255,184,0,0.1)_48%,rgba(255,184,0,0.03))] px-4 py-3.5 shadow-[0_0_38px_-10px_rgba(255,184,0,0.75)]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-accent-highlight/80 to-transparent"
                    />
                    <span className="text-xl leading-none drop-shadow-[0_0_8px_rgba(255,184,0,0.55)]">
                      👑
                    </span>
                    <span className="text-gold-gradient inline-block text-base font-semibold tracking-[0.06em]">
                      {t('affiliate.foundingAffiliate')}
                    </span>
                  </div>
                ) : (
                  <p className="mt-2.5 text-[11px] leading-relaxed text-text-secondary">
                    {t('affiliate.foundingUnlock')}
                  </p>
                )}
              </div>

              {/* Senarai ganjaran berperingkat */}
              <div className="relative mt-5 overflow-hidden rounded-xl border border-accent-primary/15 bg-gradient-to-b from-accent-primary/[0.06] via-white/[0.025] to-white/[0.01] p-4 backdrop-blur">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary/80">
                  {t('affiliate.rewardsTitle')}
                </p>

                <ul className="mt-3.5 space-y-3.5">
                  {REWARD_TIERS.map((tier) => (
                    <li key={tier.amountKey} className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sm">
                        {tier.icon}
                      </span>
                      <p className="pt-0.5 text-xs leading-relaxed text-text-secondary">
                        <span className="text-gold-gradient inline-block font-semibold">
                          {t(tier.amountKey)}
                        </span>{' '}
                        {t(tier.textKey)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Jumlah kredit terkumpul */}
              <div className="relative mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
                <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('affiliate.credits')}
                </span>
                <span className="text-gold-gradient inline-block font-mono text-sm font-semibold tabular-nums">
                  +{stats.referral_earnings.toLocaleString()}
                </span>
              </div>

              <p className="relative mt-3 text-[11px] leading-relaxed text-text-tertiary">
                {t('affiliate.rewardInfo')}
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
