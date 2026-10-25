import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowUpRight, CheckCircle2, Loader2, X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import type { TranslationParams } from '../store/useLangStore';
import { formatCurrency } from '../utils/format';
import {
  MIN_WITHDRAWAL_USD,
  WithdrawalApiError,
  createWithdrawalRequest,
  isValidBankDetails,
  isValidCryptoAddress,
} from '../services/withdrawalService';
import type {
  BankDetails,
  WithdrawalMethod,
  WithdrawalRequest,
} from '../services/withdrawalService';

const METHODS: ReadonlyArray<{
  id: WithdrawalMethod;
  labelKey: string;
  hintKey: string;
}> = [
  { id: 'USDT', labelKey: 'treasury.withdrawal.usdt', hintKey: 'treasury.withdrawal.usdtHint' },
  { id: 'USDC', labelKey: 'treasury.withdrawal.usdc', hintKey: 'treasury.withdrawal.usdcHint' },
  { id: 'BANK', labelKey: 'treasury.withdrawal.bank', hintKey: 'treasury.withdrawal.bankHint' },
];

interface WithdrawModalProps {
  open: boolean;
  available: number;
  onClose: () => void;
  onSubmitted: () => void;
}

interface FormError {
  key: string;
  params?: TranslationParams;
}

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-white/10 bg-bg-base px-3 py-2.5 font-mono text-xs text-text-primary placeholder:text-text-tertiary focus:border-accent-primary/60 focus:outline-none';
const LABEL_CLASS =
  'block text-[10px] font-medium uppercase tracking-[0.18em] text-text-secondary';

/**
 * Modal Withdraw Cash — tarik komisen affiliate (Settlement Vault) ke USDT/USDC
 * atau akaun bank. Semua mutasi baki dilakukan oleh backend; frontend hanya
 * menghantar permintaan.
 */
export const WithdrawModal: React.FC<WithdrawModalProps> = ({
  open,
  available,
  onClose,
  onSubmitted,
}) => {
  const { t } = useLangStore();

  const [method, setMethod] = useState<WithdrawalMethod>('USDT');
  const [amount, setAmount] = useState('');
  const [address, setAddress] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [success, setSuccess] = useState<WithdrawalRequest | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMethod('USDT');
    setAmount('');
    setAddress('');
    setBankName('');
    setAccountName('');
    setAccountNumber('');
    setSubmitting(false);
    setError(null);
    setSuccess(null);

    const focus = window.setTimeout(() => amountRef.current?.focus(), 40);
    return () => window.clearTimeout(focus);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const belowMinimum = available < MIN_WITHDRAWAL_USD;
  const amountValue = Number(amount);
  const isBank = method === 'BANK';

  const mapError = (caught: unknown): FormError => {
    if (caught instanceof WithdrawalApiError) {
      if (caught.status === 401) return { key: 'treasury.withdrawal.errors.not_authenticated' };
      if (caught.code === 'amount_too_low') return { key: 'treasury.withdrawal.errors.amount_min' };
      if (caught.code === 'invalid_amount') {
        return { key: 'treasury.withdrawal.errors.amount_invalid' };
      }
      if (caught.code === 'amount_too_large') {
        return { key: 'treasury.withdrawal.errors.amount_too_large' };
      }
      if (caught.code === 'insufficient_funds') {
        return { key: 'treasury.withdrawal.errors.insufficient_funds' };
      }
      if (caught.code === 'invalid_address') {
        return {
          key: 'treasury.withdrawal.errors.address_invalid',
          params: { method },
        };
      }
      if (caught.code === 'invalid_bank_details') {
        return { key: 'treasury.withdrawal.errors.bank_invalid' };
      }
      return { key: 'treasury.withdrawal.errors.unknown' };
    }

    if (caught instanceof TypeError) return { key: 'treasury.withdrawal.errors.network' };
    return { key: 'treasury.withdrawal.errors.unknown' };
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (!amount.trim() || !Number.isFinite(amountValue)) {
      setError({ key: 'treasury.withdrawal.errors.amount_required' });
      return;
    }
    if (amountValue < MIN_WITHDRAWAL_USD) {
      setError({ key: 'treasury.withdrawal.errors.amount_min' });
      return;
    }
    if (amountValue > available) {
      setError({ key: 'treasury.withdrawal.errors.insufficient_funds' });
      return;
    }

    if (isBank) {
      if (bankName.trim().length < 2) {
        setError({ key: 'treasury.withdrawal.errors.bank_name_required' });
        return;
      }
      if (accountName.trim().length < 2) {
        setError({ key: 'treasury.withdrawal.errors.account_name_required' });
        return;
      }
      if (!accountNumber.trim()) {
        setError({ key: 'treasury.withdrawal.errors.account_number_required' });
        return;
      }

      const details: BankDetails = { bankName, accountName, accountNumber };
      if (!isValidBankDetails(details)) {
        setError({ key: 'treasury.withdrawal.errors.account_number_invalid' });
        return;
      }
    } else {
      if (!address.trim()) {
        setError({ key: 'treasury.withdrawal.errors.address_required' });
        return;
      }
      if (!isValidCryptoAddress(address)) {
        setError({
          key: 'treasury.withdrawal.errors.address_invalid',
          params: { method },
        });
        return;
      }
    }

    setSubmitting(true);
    setError(null);

    try {
      const request = await createWithdrawalRequest({
        amount: amountValue,
        method,
        address: isBank ? undefined : address.trim(),
        bankDetails: isBank
          ? {
              bankName: bankName.trim(),
              accountName: accountName.trim(),
              accountNumber: accountNumber.trim(),
            }
          : undefined,
      });
      setSuccess(request);
      onSubmitted();
    } catch (caught) {
      setError(mapError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-bg-panel p-5 sm:p-7">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t('treasury.withdrawal.close')}
            className="absolute right-3 top-3 rounded-md p-2 text-text-tertiary transition-colors hover:bg-bg-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          {success ? (
            <div>
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-up/30 bg-up/10 text-up">
                <CheckCircle2 size={20} strokeWidth={1.5} />
              </span>
              <h2
                id="withdraw-modal-title"
                className="mt-4 font-display text-lg text-text-primary"
              >
                {t('treasury.withdrawal.successTitle')}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                {t('treasury.withdrawal.successBody')}
              </p>

              <div className="mt-4 rounded-xl border border-white/10 bg-bg-base p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('treasury.withdrawal.amount')}
                  </span>
                  <span className="font-mono text-sm text-accent-primary tabular-nums">
                    {formatCurrency(success.amount)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('treasury.withdrawal.method')}
                  </span>
                  <span className="text-xs font-medium text-text-primary">{success.method}</span>
                </div>

                {success.method === 'BANK' && success.bankDetails ? (
                  <div className="mt-3 space-y-2 border-t border-white/5 pt-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-[10px] uppercase tracking-wider text-text-tertiary">
                        {t('treasury.withdrawal.bankName')}
                      </span>
                      <span className="text-right text-xs text-text-secondary">
                        {success.bankDetails.bankName}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-[10px] uppercase tracking-wider text-text-tertiary">
                        {t('treasury.withdrawal.accountName')}
                      </span>
                      <span className="text-right text-xs text-text-secondary">
                        {success.bankDetails.accountName}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-[10px] uppercase tracking-wider text-text-tertiary">
                        {t('treasury.withdrawal.accountNumber')}
                      </span>
                      <span className="break-all text-right font-mono text-[10px] text-text-secondary">
                        {success.bankDetails.accountNumber}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex items-start justify-between gap-3">
                    <span className="shrink-0 text-[10px] uppercase tracking-wider text-text-tertiary">
                      {t('treasury.withdrawal.address')}
                    </span>
                    <span className="break-all text-right font-mono text-[10px] leading-relaxed text-text-secondary">
                      {success.address}
                    </span>
                  </div>
                )}
              </div>

              <p className="mt-3 rounded-lg border border-accent-primary/20 bg-accent-primary/[0.06] px-3 py-2 text-[11px] leading-relaxed text-text-secondary">
                {t('treasury.withdrawal.successPending')}
              </p>

              <button
                type="button"
                onClick={onClose}
                className="mt-4 flex h-10 w-full items-center justify-center rounded-lg bg-accent-primary text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover"
              >
                {t('treasury.withdrawal.close')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3 pr-8">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-primary/10 text-accent-primary">
                  <ArrowUpRight size={18} strokeWidth={1.5} />
                </span>
                <div>
                  <h2 id="withdraw-modal-title" className="font-semibold text-text-primary">
                    {t('treasury.withdrawal.title')}
                  </h2>
                  <p className="mt-1 text-xs text-text-secondary">
                    {t('treasury.withdrawal.subtitle')}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-bg-base px-3 py-2">
                <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('treasury.withdrawal.available')}
                </span>
                <span className="font-mono text-sm text-accent-primary tabular-nums">
                  {formatCurrency(available)}
                </span>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <span className={LABEL_CLASS}>{t('treasury.withdrawal.method')}</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {METHODS.map((item) => {
                      const active = item.id === method;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMethod(item.id);
                            setError(null);
                          }}
                          className={`rounded-lg border px-2 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-accent-primary/50 bg-accent-primary/10 text-text-primary'
                              : 'border-white/10 bg-bg-base text-text-secondary hover:border-white/20'
                          }`}
                        >
                          <span className="block text-xs font-semibold">{t(item.labelKey)}</span>
                          <span className="mt-0.5 block text-[9px] leading-tight text-text-tertiary">
                            {t(item.hintKey)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block">
                  <span className={LABEL_CLASS}>{t('treasury.withdrawal.amount')}</span>
                  <input
                    ref={amountRef}
                    type="number"
                    inputMode="decimal"
                    min={MIN_WITHDRAWAL_USD}
                    step="0.01"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setError(null);
                    }}
                    placeholder="10.00"
                    className={INPUT_CLASS}
                  />
                  <span className="mt-1 block text-[10px] text-text-tertiary">
                    {t('treasury.withdrawal.min')}
                  </span>
                </label>

                {isBank ? (
                  <div className="space-y-3">
                    <label className="block">
                      <span className={LABEL_CLASS}>{t('treasury.withdrawal.bankName')}</span>
                      <input
                        type="text"
                        value={bankName}
                        maxLength={40}
                        onChange={(event) => {
                          setBankName(event.target.value);
                          setError(null);
                        }}
                        placeholder={t('treasury.withdrawal.bankNamePlaceholder')}
                        autoComplete="organization"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="block">
                      <span className={LABEL_CLASS}>{t('treasury.withdrawal.accountName')}</span>
                      <input
                        type="text"
                        value={accountName}
                        maxLength={40}
                        onChange={(event) => {
                          setAccountName(event.target.value);
                          setError(null);
                        }}
                        placeholder={t('treasury.withdrawal.accountNamePlaceholder')}
                        autoComplete="name"
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="block">
                      <span className={LABEL_CLASS}>{t('treasury.withdrawal.accountNumber')}</span>
                      <input
                        type="text"
                        value={accountNumber}
                        maxLength={34}
                        onChange={(event) => {
                          setAccountNumber(event.target.value);
                          setError(null);
                        }}
                        placeholder={t('treasury.withdrawal.accountNumberPlaceholder')}
                        autoComplete="off"
                        spellCheck={false}
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block">
                    <span className={LABEL_CLASS}>{t('treasury.withdrawal.address')}</span>
                    <input
                      type="text"
                      value={address}
                      onChange={(event) => {
                        setAddress(event.target.value);
                        setError(null);
                      }}
                      placeholder={t('treasury.withdrawal.addressPlaceholder', { method })}
                      autoComplete="off"
                      spellCheck={false}
                      className={INPUT_CLASS}
                    />
                  </label>
                )}

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down"
                  >
                    <AlertCircle size={14} className="mt-px shrink-0" />
                    <span>{t(error.key, error.params)}</span>
                  </div>
                )}

                {belowMinimum && (
                  <p className="text-[10px] leading-relaxed text-text-tertiary">
                    {t('treasury.withdrawal.minNote')}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || belowMinimum}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent-primary text-sm font-semibold text-bg-base transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting
                    ? t('treasury.withdrawal.working')
                    : t('treasury.withdrawal.submit')}
                </button>

                <p className="text-[10px] leading-relaxed text-text-tertiary">
                  {t('treasury.withdrawal.note')}
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default WithdrawModal;
