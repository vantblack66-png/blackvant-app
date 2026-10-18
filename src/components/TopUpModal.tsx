import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CreditCard, Loader2, X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { createTopUpInvoice } from '../services/paymentService';
import type { CreditPackage } from '../services/paymentService';

const PACKAGES: ReadonlyArray<{ id: CreditPackage; usd: number; credits: number }> = [
  { id: 'p10', usd: 10, credits: 500 },
  { id: 'p25', usd: 25, credits: 1250 },
  { id: 'p50', usd: 50, credits: 2500 },
  { id: 'p100', usd: 100, credits: 5000 },
];

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal Top-Up — pilih pakej kredit, cipta invoice NOWPayments, redirect.
 */
export const TopUpModal: React.FC<TopUpModalProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const [pending, setPending] = useState<CreditPackage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const redirecting = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !redirecting.current) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setPending(null);
      setError(null);
      redirecting.current = false;
    }
  }, [open]);

  if (!open) return null;

  const handleSelect = async (pkg: CreditPackage) => {
    if (pending) return;
    setPending(pkg);
    setError(null);

    const result = await createTopUpInvoice(pkg);
    if (result.invoice_url) {
      redirecting.current = true;
      window.location.href = result.invoice_url;
      return;
    }

    setPending(null);
    setError(t('treasury.topup.error'));
  };

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true" aria-label={t('treasury.topup.title')}>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-bg-panel p-5 sm:p-7">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('treasury.topup.close')}
            className="absolute right-3 top-3 rounded-md p-2 text-text-tertiary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          <div className="flex items-start gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-primary/10 text-accent-primary">
              <CreditCard size={18} strokeWidth={1.5} />
            </span>
            <div>
              <h2 className="font-semibold text-text-primary">{t('treasury.topup.title')}</h2>
              <p className="mt-1 text-xs text-text-secondary">{t('treasury.topup.subtitle')}</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            {PACKAGES.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => void handleSelect(pkg.id)}
                disabled={pending !== null}
                className="rounded-xl border border-white/10 bg-bg-base p-3 text-left transition-colors hover:border-accent-primary/40 hover:bg-accent-primary/[0.04] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <p className="text-[10px] uppercase tracking-wider text-text-tertiary">${pkg.usd}</p>
                <p className="mt-1 font-mono text-lg text-accent-primary tabular-nums">
                  {pkg.credits.toLocaleString()}
                </p>
                <p className="text-[10px] text-text-secondary">{t('treasury.unit.credit')}</p>
                <span className="mt-2 flex items-center gap-1 text-[10px] font-medium text-text-secondary">
                  {pending === pkg.id ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <Check size={11} className="text-accent-primary" />
                  )}
                  {pending === pkg.id ? t('treasury.topup.working') : t('treasury.topup.select')}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down">
              {error}
            </p>
          )}

          <p className="mt-4 text-[10px] leading-relaxed text-text-tertiary">
            {t('treasury.topup.note')}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default TopUpModal;
