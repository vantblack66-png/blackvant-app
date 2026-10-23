import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Apple, Bitcoin, CreditCard, Loader2, X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import {
  createCustomTopUpInvoice,
  createDodoCheckout,
} from '../services/paymentService';

const QUICK_AMOUNTS = [10, 25, 50, 100, 500] as const;
const MIN_USD = 2;
const CREDITS_PER_USD = 50;

type Provider = 'crypto' | 'dodo';

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal Top-Up VANT Reserve.
 * - Crypto: NOWPayments (custom USD amount)
 * - Card / Apple Pay: Dodo Payments (custom USD amount, minimum $2)
 */
export const TopUpModal: React.FC<TopUpModalProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const [provider, setProvider] = useState<Provider>('crypto');
  const [amount, setAmount] = useState('10');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState<Provider | null>(null);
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
      setAmount('10');
      setTouched(false);
      setPending(null);
      setError(null);
      redirecting.current = false;
    }
  }, [open]);

  if (!open) return null;

  const numericAmount = Number(amount);
  const validDecimals = Math.abs(numericAmount * 100 - Math.round(numericAmount * 100)) < 1e-6;
  const amountIsValid =
    Number.isFinite(numericAmount) && numericAmount >= MIN_USD && validDecimals;
  const amountError = touched && !amountIsValid
    ? numericAmount < MIN_USD
      ? t('treasury.topup.minAmountError')
      : t('treasury.topup.invalidAmountError')
    : null;
  const displayAmount = Number.isFinite(numericAmount) && numericAmount > 0
    ? numericAmount.toFixed(2)
    : '0.00';
  const credits = amountIsValid ? Math.floor(numericAmount * CREDITS_PER_USD) : 0;

  const handleQuickSelect = (value: number) => {
    setAmount(String(value));
    setTouched(true);
    setError(null);
  };

  const handlePay = async () => {
    setTouched(true);
    if (!amountIsValid || pending) return;

    setPending(provider);
    setError(null);

    if (provider === 'crypto') {
      const result = await createCustomTopUpInvoice(numericAmount);
      if (result.invoice_url) {
        redirecting.current = true;
        window.location.href = result.invoice_url;
        return;
      }
      setPending(null);
      setError(
        result.error === 'invalid_amount'
          ? t('treasury.topup.invalidAmountError')
          : t('treasury.topup.error'),
      );
      return;
    }

    const result = await createDodoCheckout(numericAmount);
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
        <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-accent-primary/20 bg-bg-panel/95 p-5 shadow-[0_0_60px_-18px_rgba(255,184,0,0.45)] backdrop-blur-xl sm:p-7">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(255,184,0,0.14),transparent_75%)]"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label={t('treasury.topup.close')}
            className="absolute right-3 top-3 rounded-md p-2 text-text-tertiary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          <div className="relative flex items-start gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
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
            className="relative mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-bg-base/70 p-1"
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

          {/* Custom amount */}
          <div className="relative mt-4 rounded-2xl border border-accent-primary/25 bg-[linear-gradient(145deg,rgba(255,184,0,0.1),rgba(255,255,255,0.78)_45%,rgba(249,250,251,0.6))] p-4 dark:bg-[linear-gradient(145deg,rgba(255,184,0,0.09),rgba(21,24,33,0.55)_45%,rgba(7,7,10,0.4))]">
            <label htmlFor="vant-topup-amount" className="block">
              <span className="text-[10px] font-medium uppercase tracking-wider text-text-secondary">
                {t('treasury.topup.customAmount')}
              </span>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 transition-colors focus-within:border-accent-primary/60">
                <span className="font-mono text-2xl text-accent-primary">$</span>
                <input
                  id="vant-topup-amount"
                  type="number"
                  min={MIN_USD}
                  step={0.01}
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setTouched(true);
                    setError(null);
                  }}
                  placeholder="10.00"
                  className="w-full min-w-0 bg-transparent font-mono text-2xl text-text-primary tabular-nums placeholder:text-text-tertiary focus:outline-none"
                />
                <span className="text-[10px] font-medium uppercase tracking-wider text-text-tertiary">
                  USD
                </span>
              </div>
            </label>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[10px] uppercase tracking-wider text-text-tertiary">
                {t('treasury.topup.quickSelect')}
              </span>
              {QUICK_AMOUNTS.map((value) => {
                const selected = numericAmount === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleQuickSelect(value)}
                    disabled={pending !== null}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-60 ${
                      selected
                        ? 'border-accent-primary/50 bg-accent-primary/10 text-accent-primary'
                        : 'border-white/10 bg-white/[0.02] text-text-secondary hover:border-accent-primary/30 hover:text-text-primary'
                    }`}
                  >
                    ${value}
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-[10px] text-text-tertiary">{t('treasury.topup.minDeposit')}</p>

            {amountError && (
              <p role="alert" className="mt-2 text-[11px] font-medium text-down">
                {amountError}
              </p>
            )}
          </div>

          {/* Ringkasan */}
          <div className="mt-3 rounded-xl border border-white/10 bg-bg-base/60 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-text-secondary">{t('treasury.topup.baseAmount')}</span>
              <span className="font-mono text-text-primary">${displayAmount}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-text-secondary">{t('treasury.topup.receiveCredits')}</span>
              <span className="font-mono text-accent-primary">
                {credits.toLocaleString()} {t('treasury.unit.credit')}
              </span>
            </div>
            {provider === 'dodo' && (
              <p className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
                {t('treasury.topup.baseCreditNote', { amount: `$${displayAmount}` })}
              </p>
            )}
          </div>

          {provider === 'dodo' && (
            <p className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
              {t('treasury.topup.taxNote')}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handlePay()}
            disabled={!amountIsValid || pending !== null}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? (
              <Loader2 size={15} className="animate-spin" />
            ) : provider === 'crypto' ? (
              <Bitcoin size={15} strokeWidth={1.8} />
            ) : (
              <CreditCard size={15} strokeWidth={1.8} />
            )}
            {pending
              ? t('treasury.topup.paying')
              : provider === 'crypto'
                ? t('treasury.topup.payWithCrypto')
                : t('treasury.topup.payWithCard')}
          </button>

          <p className="mt-3 text-[10px] leading-relaxed text-text-tertiary">
            {provider === 'crypto' ? t('treasury.topup.note') : t('treasury.topup.dodoNote')}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default TopUpModal;
