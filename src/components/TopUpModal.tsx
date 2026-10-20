import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Apple, Bitcoin, Check, CreditCard, Loader2, X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { createDodoCheckout, createTopUpInvoice } from '../services/paymentService';
import type { CreditPackage } from '../services/paymentService';

const CRYPTO_PACKAGES: ReadonlyArray<{ id: CreditPackage; usd: number; credits: number }> = [
  { id: 'p2', usd: 2, credits: 100 },
  { id: 'p5', usd: 5, credits: 250 },
  { id: 'p10', usd: 10, credits: 500 },
  { id: 'p25', usd: 25, credits: 1250 },
  { id: 'p50', usd: 50, credits: 2500 },
];

/** Kadar tukaran VANT Reserve: $1 = 50 kredit. */
const CREDITS_PER_USD = 50;

const DODO_AMOUNTS = [2, 5, 10, 25, 50] as const;

const DODO_PACKAGES: ReadonlyArray<{ amount: number; credits: number }> = DODO_AMOUNTS.map(
  (amount) => ({ amount, credits: amount * CREDITS_PER_USD }),
);

type Provider = 'crypto' | 'dodo';

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal Top-Up VANT Reserve.
 * - Crypto: NOWPayments (pakej kredit)
 * - Card / Apple Pay: Dodo Payments (USD, minimum $2)
 */
export const TopUpModal: React.FC<TopUpModalProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const [provider, setProvider] = useState<Provider>('crypto');
  const [dodoAmount, setDodoAmount] = useState(2);
  const [pending, setPending] = useState<string | null>(null);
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
      setProvider('crypto');
      setDodoAmount(2);
      setPending(null);
      setError(null);
      redirecting.current = false;
    }
  }, [open]);

  if (!open) return null;

  const selectedDodo =
    DODO_PACKAGES.find((pkg) => pkg.amount === dodoAmount) ?? DODO_PACKAGES[0];

  const handleCrypto = async (pkg: CreditPackage) => {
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

  const handleDodo = async () => {
    if (pending) return;
    setPending('dodo');
    setError(null);

    const result = await createDodoCheckout(dodoAmount);
    if (result.checkout_url) {
      redirecting.current = true;
      window.location.href = result.checkout_url;
      return;
    }

    setPending(null);
    setError(
      t(
        result.error === 'dodo_not_configured'
          ? 'treasury.topup.dodoNotConfigured'
          : 'treasury.topup.dodoError',
      ),
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('treasury.topup.title')}
    >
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

          {/* Pilihan pembayaran */}
          <div
            role="tablist"
            aria-label={t('treasury.topup.providerLabel')}
            className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-bg-base/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={provider === 'crypto'}
              onClick={() => {
                setProvider('crypto');
                setError(null);
              }}
              disabled={pending !== null}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold transition-colors disabled:opacity-60 ${
                provider === 'crypto'
                  ? 'bg-accent-primary/10 text-accent-primary'
                  : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
              }`}
            >
              <Bitcoin size={13} strokeWidth={1.8} />
              {t('treasury.topup.providers.crypto')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={provider === 'dodo'}
              onClick={() => {
                setProvider('dodo');
                setError(null);
              }}
              disabled={pending !== null}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold transition-colors disabled:opacity-60 ${
                provider === 'dodo'
                  ? 'bg-accent-primary/10 text-accent-primary'
                  : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
              }`}
            >
              <CreditCard size={13} strokeWidth={1.8} />
              <Apple size={13} strokeWidth={1.8} />
              {t('treasury.topup.providers.dodo')}
            </button>
          </div>

          {provider === 'crypto' ? (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {CRYPTO_PACKAGES.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => void handleCrypto(pkg.id)}
                    disabled={pending !== null}
                    className="rounded-xl border border-white/10 bg-bg-base p-3 text-left transition-colors hover:border-accent-primary/40 hover:bg-accent-primary/[0.04] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <p className="font-mono text-lg text-accent-primary tabular-nums">${pkg.usd}</p>
                    <p className="mt-1 text-[11px] text-text-secondary">
                      {pkg.credits.toLocaleString()} {t('treasury.unit.credit')}
                    </p>
                    <span className="mt-2 flex items-center gap-1 text-[10px] font-medium text-text-secondary">
                      {pending === pkg.id ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Check size={11} className="text-accent-primary" />
                      )}
                      {pending === pkg.id
                        ? t('treasury.topup.working')
                        : t('treasury.topup.select')}
                    </span>
                  </button>
                ))}
              </div>

              <p className="mt-3 text-[10px] font-medium text-accent-primary">
                {t('treasury.topup.minDeposit')}
              </p>

              <p className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
                {t('treasury.topup.note')}
              </p>
            </>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {DODO_PACKAGES.map((pkg) => {
                  const selected = pkg.amount === dodoAmount;
                  return (
                    <button
                      key={pkg.amount}
                      type="button"
                      onClick={() => {
                        setDodoAmount(pkg.amount);
                        setError(null);
                      }}
                      disabled={pending !== null}
                      aria-pressed={selected}
                      className={`rounded-xl border p-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        selected
                          ? 'border-accent-primary/50 bg-accent-primary/[0.08]'
                          : 'border-white/10 bg-bg-base hover:border-accent-primary/30'
                      }`}
                    >
                      <p
                        className={`font-mono text-base tabular-nums ${
                          selected ? 'text-accent-primary' : 'text-text-primary'
                        }`}
                      >
                        ${pkg.amount}
                      </p>
                      <p className="mt-1 text-[10px] text-text-secondary">
                        {pkg.credits.toLocaleString()} {t('treasury.unit.credit')}
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-[10px] font-medium text-accent-primary">
                {t('treasury.topup.minDeposit')}
              </p>

              <p className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
                {t('treasury.topup.taxNote')}
              </p>

              <div className="mt-3 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-text-secondary">{t('treasury.topup.baseAmount')}</span>
                  <span className="font-mono text-text-primary">
                    ${selectedDodo.amount.toFixed(2)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-text-secondary">{t('treasury.topup.receiveCredits')}</span>
                  <span className="font-mono text-accent-primary">
                    {selectedDodo.credits.toLocaleString()} {t('treasury.unit.credit')}
                  </span>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
                  {t('treasury.topup.baseCreditNote', {
                    amount: `$${selectedDodo.amount.toFixed(2)}`,
                  })}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleDodo()}
                disabled={pending !== null}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-bg-base transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending === 'dodo' ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <CreditCard size={15} strokeWidth={1.8} />
                )}
                {pending === 'dodo'
                  ? t('treasury.topup.paying')
                  : t('treasury.topup.payWithCard')}
              </button>

              <p className="mt-3 text-[10px] leading-relaxed text-text-tertiary">
                {t('treasury.topup.dodoNote')}
              </p>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down"
            >
              {error}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default TopUpModal;
