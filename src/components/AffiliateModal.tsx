import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Gift, Loader2, Users, X } from 'lucide-react';
import { useAffiliate } from '../hooks/useAffiliate';
import { useLangStore } from '../store/useLangStore';
import { buildReferralLink } from '../lib/referral';

interface AffiliateModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal Program Affiliate — pautan unik, kiraan jemputan, kredit.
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
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-bg-panel p-5 sm:p-7">
        {/* Tutup */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('affiliate.close')}
          className="absolute right-3 top-3 p-2 text-text-tertiary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors"
        >
          <X size={16} strokeWidth={1.5} />
        </button>

        {/* Tajuk */}
        <div className="flex items-start gap-3 pr-8">
          <span className="flex items-center justify-center w-10 h-10 rounded-full bg-accent-primary/10 text-accent-primary shrink-0">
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
            <div className="mt-6">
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
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5 font-mono text-[11px] text-text-primary focus:border-accent-primary/60 focus:outline-none"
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

            {/* Statistik */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-white/10 bg-bg-base px-3 py-3">
                <div className="flex items-center gap-1.5 text-text-tertiary">
                  <Users size={13} strokeWidth={1.5} />
                  <span className="text-[10px] uppercase tracking-wider">{t('affiliate.invites')}</span>
                </div>
                <p className="mt-1 font-mono text-lg text-text-primary tabular-nums">{stats.invites}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-bg-base px-3 py-3">
                <div className="flex items-center gap-1.5 text-text-tertiary">
                  <Gift size={13} strokeWidth={1.5} />
                  <span className="text-[10px] uppercase tracking-wider">{t('affiliate.credits')}</span>
                </div>
                <p className="mt-1 font-mono text-lg text-accent-primary tabular-nums">
                  {stats.referral_earnings.toLocaleString()}
                </p>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-text-tertiary">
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
