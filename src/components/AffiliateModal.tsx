import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Loader2, Users, Wallet, X } from 'lucide-react';
import { useAffiliate } from '../hooks/useAffiliate';
import { useLangStore } from '../store/useLangStore';
import { buildReferralLink } from '../lib/referral';
import { AffiliateEmpireMap } from './AffiliateEmpireMap';

interface AffiliateModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal Program Affiliate — pautan unik, statistik rangkaian, dan senarai
 * 4-Tingkat bergaya institusi (divider halus, tipografi tenang, aksen gold).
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
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-bg-panel/[0.92] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          {/* Hairline halus — satu-satunya aksen pada bingkai */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />

          {/* Tutup */}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('affiliate.close')}
            className="absolute right-3 top-3 z-10 rounded-md p-2 text-text-tertiary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          <div className="relative overflow-y-auto overscroll-contain">
            {/* Tajuk */}
            <div className="border-b border-white/[0.07] px-5 pb-5 pr-14 pt-6 sm:px-7 sm:pb-6 sm:pt-7">
              <h2 className="text-[15px] font-semibold tracking-wide text-text-primary">
                {t('affiliate.title')}
              </h2>
              <p className="mt-1.5 text-[11px] leading-relaxed text-text-secondary">
                {t('affiliate.subtitle')}
              </p>
            </div>

            <div className="px-5 py-5 sm:px-7 sm:py-6">
              {loading && (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-secondary">
                  <Loader2 size={16} className="animate-spin" />
                  {t('affiliate.loading')}
                </div>
              )}

              {!loading && failed && (
                <p
                  role="alert"
                  className="rounded-md border border-accent-down/30 bg-accent-down/10 px-3 py-2.5 text-xs text-accent-down"
                >
                  {t('affiliate.error')}
                </p>
              )}

              {!loading && !failed && stats && (
                <>
                  {/* Kod + pautan penuh + butang copy */}
                  <div className="relative">
                    <div className="flex items-baseline justify-between gap-2">
                      <label className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-text-secondary">
                        {t('affiliate.yourLink')}
                      </label>
                      {code && (
                        <span className="font-mono text-[9.5px] tracking-[0.08em] text-text-tertiary">
                          {t('affiliate.code')} {code}
                        </span>
                      )}
                    </div>

                    {code ? (
                      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                        <input
                          readOnly
                          value={link}
                          onFocus={(event) => event.currentTarget.select()}
                          onClick={(event) => event.currentTarget.select()}
                          aria-label={t('affiliate.yourLink')}
                          title={link}
                          className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/25 px-3 py-2.5 font-mono text-[11px] text-text-primary backdrop-blur focus:border-accent-primary/60 focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={handleCopy}
                          disabled={!link}
                          className="flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-accent-primary/35 bg-transparent px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-accent-primary transition-colors hover:bg-accent-primary/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {copied ? (
                            <Check size={13} strokeWidth={1.5} />
                          ) : (
                            <Copy size={13} strokeWidth={1.5} />
                          )}
                          {copied ? t('affiliate.copied') : t('affiliate.copy')}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2.5 rounded-md border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down">
                        {t('affiliate.error')}
                      </p>
                    )}
                  </div>

                  {/* Statistik rangkaian — Direct & Direct aktif (Top-Up) */}
                  <div className="mt-6 grid grid-cols-2 divide-x divide-white/[0.07] border-y border-white/[0.07]">
                    <div className="py-4 pr-4">
                      <div className="flex items-center gap-1.5 text-text-tertiary">
                        <Users size={12} strokeWidth={1.5} />
                        <span className="text-[9px] uppercase tracking-[0.16em]">
                          {t('affiliate.signups')}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-[22px] leading-none tabular-nums text-text-primary">
                        {stats.signups.toLocaleString()}
                      </p>
                    </div>

                    <div className="py-4 pl-4">
                      <div className="flex items-center gap-1.5 text-text-tertiary">
                        <Wallet size={12} strokeWidth={1.5} />
                        <span className="text-[9px] uppercase tracking-[0.16em]">
                          {t('affiliate.topups')}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-[22px] leading-none tabular-nums text-accent-primary">
                        {stats.activeDirects.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Senarai 4-Tingkat */}
                  <AffiliateEmpireMap stats={stats} />

                  {/* Jumlah terkumpul — kredit AI (putih) + tunai (gold) */}
                  <div className="mt-7 grid grid-cols-2 divide-x divide-white/[0.07] border-b border-white/[0.07]">
                    <div className="flex items-baseline justify-between gap-2 py-3.5 pr-4">
                      <span className="text-[9px] uppercase tracking-[0.16em] text-text-tertiary">
                        {t('affiliate.credits')}
                      </span>
                      <span className="font-mono text-[13px] font-medium tabular-nums text-text-primary">
                        +{stats.referral_earnings.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 py-3.5 pl-4">
                      <span className="text-[9px] uppercase tracking-[0.16em] text-text-tertiary">
                        {t('affiliate.cashCommission')}
                      </span>
                      <span className="font-mono text-[13px] font-semibold tabular-nums text-accent-primary">
                        ${stats.cashCommission.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3.5 text-[10px] leading-relaxed text-text-tertiary">
                    {t('affiliate.rewardInfo')}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
