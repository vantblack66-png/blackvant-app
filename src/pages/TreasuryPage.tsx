import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpRight,
  Coins,
  History,
  Landmark,
  Loader2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useTreasury } from '../hooks/useTreasury';
import type { LedgerRow, TreasuryErrorCode, TreasuryRow, WalletKey } from '../hooks/useTreasury';
import { formatCredits, formatCurrency } from '../utils/format';
import { AppHeader } from '../components/AppHeader';
import { TopUpModal } from '../components/TopUpModal';
import { WithdrawModal } from '../components/WithdrawModal';
import { MIN_WITHDRAWAL_USD } from '../services/withdrawalService';

interface Message {
  kind: 'ok' | 'error';
  code?: TreasuryErrorCode;
}

/** Kadar tukaran VANT Reserve (USD) → kredit. */
const CREDITS_PER_USD = 50;
const MIN_CORE_USD = 5;
const MIN_ALPHA_USD = 10;


/** Arah pindahan yang dibenarkan (blueprint — kredit AI ≠ modal trade) */
const ALLOWED_TARGETS: Record<WalletKey, readonly WalletKey[]> = {
  vant_reserve: ['core_node', 'alpha_vault'],
  core_node: [],
  // Kredit Alpha Vault terperangkap untuk Auto-Trade sahaja. Tiada jalan
  // keluar ke VANT Reserve (USD) supaya kredit Affiliate percuma tidak boleh
  // ditukar menjadi tunai.
  alpha_vault: [],
  settlement_vault: [],
  auto_trade_tracker: [],
};

const SOURCES: readonly WalletKey[] = ['vant_reserve', 'alpha_vault'];

const WALLETS: ReadonlyArray<{
  key: WalletKey;
  icon: React.ReactNode;
  unit: 'credit' | 'usd';
  accent?: boolean;
}> = [
  { key: 'vant_reserve', icon: <Wallet size={16} strokeWidth={1.5} />, unit: 'usd' },
  { key: 'core_node', icon: <Coins size={16} strokeWidth={1.5} />, unit: 'credit', accent: true },
  { key: 'alpha_vault', icon: <TrendingUp size={16} strokeWidth={1.5} />, unit: 'credit' },
  { key: 'settlement_vault', icon: <Landmark size={16} strokeWidth={1.5} />, unit: 'usd' },
];

/** Baki wallet: tracker guna kolum auto_trade_tracker_usd. */
function walletBalance(row: TreasuryRow, key: WalletKey): number {
  if (key === 'auto_trade_tracker') return row.auto_trade_tracker_usd;
  return row[key];
}

/**
 * Halaman Treasury (protected /treasury).
 * Baki hanya dibaca; semua perubahan melalui RPC treasury_transfer.
 */
export const TreasuryPage: React.FC = () => {
  const { t } = useLangStore();
  const { treasury, ledger, loading, failed, transfer, refresh } = useTreasury(true);

  const [from, setFrom] = useState<WalletKey>('vant_reserve');
  const [to, setTo] = useState<WalletKey>('core_node');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [topupOpen, setTopupOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const topupStatus = useMemo(
    () => new URLSearchParams(window.location.search).get('topup'),
    [],
  );
  const paymentStatus = useMemo(
    () => new URLSearchParams(window.location.search).get('payment'),
    [],
  );

  // Selepas kembali dari NOWPayments / Dodo — semak baki beberapa kali (webhook mungkin lewat)
  useEffect(() => {
    if (topupStatus !== 'success' && paymentStatus !== 'success') return;
    const first = setTimeout(refresh, 4000);
    const second = setTimeout(refresh, 12000);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
  }, [topupStatus, paymentStatus, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const locale = 'en-US';
  const available = treasury ? walletBalance(treasury, from) : 0;
  const targets = ALLOWED_TARGETS[from];
  const isUsdSource = from === 'vant_reserve';
  const numericAmount = Number(amount);

  const minUsd = isUsdSource
    ? to === 'core_node'
      ? MIN_CORE_USD
      : MIN_ALPHA_USD
    : 0;
  const belowMin =
    isUsdSource && Number.isFinite(numericAmount) && numericAmount > 0 && numericAmount < minUsd;
  const minErrorKey =
    to === 'core_node' ? 'treasury.transfer.minimumCore' : 'treasury.transfer.minimumAlpha';
  const estimatedCredits =
    isUsdSource && Number.isFinite(numericAmount) && numericAmount > 0
      ? Math.floor(numericAmount * CREDITS_PER_USD)
      : 0;

  // Toast awal apabila jumlah di bawah minimum — sebelum butang Pindah ditekan.
  useEffect(() => {
    if (!belowMin) return;
    const timer = setTimeout(() => {
      setToast({ id: Date.now(), message: t(minErrorKey) });
    }, 450);
    return () => clearTimeout(timer);
  }, [belowMin, amount, from, to, minErrorKey, t]);

  const handleFromChange = (next: WalletKey) => {
    setFrom(next);
    const nextTargets = ALLOWED_TARGETS[next];
    if (nextTargets.length > 0 && !nextTargets.includes(to)) {
      setTo(nextTargets[0]);
    }
    setAmount('');
    setMessage(null);
  };

  const startTransfer = (nextFrom: WalletKey, nextTo: WalletKey) => {
    setFrom(nextFrom);
    setTo(nextTo);
    setAmount('');
    setMessage(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const value = Number(amount);
    if (!ALLOWED_TARGETS[from].includes(to)) {
      setMessage({ kind: 'error', code: 'transfer_not_allowed' });
      return;
    }

    if (isUsdSource) {
      if (!Number.isFinite(value) || value <= 0) {
        setMessage({ kind: 'error', code: 'invalid_amount' });
        return;
      }
      if (value < minUsd) {
        setToast({ id: Date.now(), message: t(minErrorKey) });
        return;
      }
    } else if (!Number.isInteger(value) || value <= 0) {
      setMessage({ kind: 'error', code: 'invalid_amount' });
      return;
    }

    if (value > available) {
      setMessage({ kind: 'error', code: 'insufficient_funds' });
      return;
    }

    // USD dihantar tepat ke 2 tempat perpuluhan; kredit kekal integer.
    const transferAmount = isUsdSource ? Math.round(value * 100) / 100 : value;

    setSubmitting(true);
    setMessage(null);
    const errorCode = await transfer(from, to, transferAmount);
    setSubmitting(false);

    if (errorCode) {
      setMessage({ kind: 'error', code: errorCode });
      return;
    }

    setAmount('');
    setMessage({ kind: 'ok' });
    setToast(null);
  };

  const ledgerLabel = (row: LedgerRow): string => {
    const key = 'treasury.ledger.types.' + row.type;
    const translated = t(key);
    return translated === key ? row.type : translated;
  };

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* Header global — Back to Trading */}
      <AppHeader title={t('treasury.title')} />

      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-10">
        <div>
          <h1 className="font-display text-3xl tracking-tight text-text-primary sm:text-4xl">
            {t('treasury.overview.title')}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-text-secondary">{t('treasury.subtitle')}</p>
        </div>

        {(topupStatus === 'success' || paymentStatus === 'success') && (
          <div role="status" className="mt-4 rounded-lg border border-up/30 bg-up/10 px-3 py-2.5 text-xs text-up">
            {t('treasury.topup.success')}
          </div>
        )}
        {(topupStatus === 'cancel' || paymentStatus === 'cancel') && (
          <div role="status" className="mt-4 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2.5 text-xs text-accent-down">
            {t('treasury.topup.cancel')}
          </div>
        )}

        {loading && (
          <div className="mt-10 flex items-center justify-center gap-2 text-sm text-text-secondary">
            <Loader2 size={16} className="animate-spin" />
            {t('treasury.loading')}
          </div>
        )}

        {!loading && failed && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2.5 text-xs text-accent-down"
          >
            {t('treasury.errors.unknown')}
          </div>
        )}

        {!loading && !failed && treasury && (
          <>
            {/* 4 dompet utama */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WALLETS.map((wallet) => {
                const balance = walletBalance(treasury, wallet.key);
                const value =
                  wallet.unit === 'usd'
                    ? formatCurrency(balance)
                    : formatCredits(balance, 'en');

                return (
                  <div
                    key={wallet.key}
                    className={`group flex h-full flex-col rounded-xl border p-4 transition-all duration-300 hover:border-accent-primary/50 hover:shadow-[0_0_38px_-20px_rgba(255,184,0,0.55)] ${
                      wallet.accent
                        ? 'border-accent-primary/35 bg-accent-primary/[0.05] shadow-[0_0_44px_-28px_rgba(255,184,0,0.6)]'
                        : 'border-white/10 bg-bg-panel/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-bg-base ${
                          wallet.accent ? 'text-accent-primary' : 'text-text-secondary'
                        }`}
                      >
                        {wallet.icon}
                      </span>
                      {wallet.accent && (
                        <span className="rounded-full border border-accent-primary/30 px-2 py-0.5 text-[9px] uppercase tracking-wider text-accent-primary">
                          {t('treasury.primary')}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-[11px] uppercase tracking-wider text-text-secondary">
                      {t('treasury.wallets.' + wallet.key + '.name')}
                    </p>
                    <p className="mt-1 font-mono text-xl text-text-primary tabular-nums">
                      {value}{' '}
                      {wallet.unit === 'credit' ? (
                        <span className="text-[10px] font-sans text-text-tertiary">
                          {t('treasury.unit.credit')}
                        </span>
                      ) : (
                        <span className="rounded border border-up/25 bg-up/10 px-1.5 py-0.5 text-[9px] font-sans font-medium uppercase tracking-wider text-up">
                          {t('treasury.unit.usd')}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-text-tertiary">
                      {t('treasury.wallets.' + wallet.key + '.desc')}
                    </p>

                    <div className="mt-auto pt-3">
                      {wallet.key === 'vant_reserve' && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] leading-snug text-text-tertiary">
                            {t('treasury.wallets.vant_reserve.depositNote')}
                          </p>
                          <button
                            type="button"
                            onClick={() => setTopupOpen(true)}
                            className="w-full rounded-md border border-accent-primary/40 bg-accent-primary/10 px-2 py-1.5 text-[10px] font-semibold text-accent-primary transition-colors hover:bg-accent-primary/15"
                          >
                            + {t('treasury.topup.cta')}
                          </button>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={balance <= 0}
                              onClick={() => startTransfer('vant_reserve', 'core_node')}
                              className="rounded-md border border-white/10 px-2 py-1.5 text-[10px] text-text-secondary transition-colors hover:border-accent-primary/40 hover:text-accent-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              → {t('treasury.transfer.quickCore')}
                            </button>
                            <button
                              type="button"
                              disabled={balance <= 0}
                              onClick={() => startTransfer('vant_reserve', 'alpha_vault')}
                              className="rounded-md border border-white/10 px-2 py-1.5 text-[10px] text-text-secondary transition-colors hover:border-accent-primary/40 hover:text-accent-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              → {t('treasury.transfer.quickAlpha')}
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 text-[9px] leading-tight text-text-tertiary">
                            <span>{t('treasury.transfer.minCoreShort')}</span>
                            <span>{t('treasury.transfer.minAlphaShort')}</span>
                          </div>
                        </div>
                      )}
                      {wallet.key === 'core_node' && (
                        <p className="text-[10px] leading-snug text-text-tertiary">
                          {t('treasury.wallets.core_node.note')}
                        </p>
                      )}
                      {wallet.key === 'settlement_vault' && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] leading-snug text-text-tertiary">
                            {t('treasury.wallets.settlement_vault.note')}
                          </p>
                          <button
                            type="button"
                            disabled={balance < MIN_WITHDRAWAL_USD}
                            onClick={() => setWithdrawOpen(true)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-accent-primary/40 bg-accent-primary/10 px-2 py-1.5 text-[10px] font-semibold text-accent-primary transition-colors hover:bg-accent-primary/15 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowUpRight size={11} strokeWidth={2} />
                            {t('treasury.withdrawal.cta')}
                          </button>
                          <p className="text-[10px] leading-snug text-text-tertiary">
                            {balance < MIN_WITHDRAWAL_USD
                              ? t('treasury.withdrawal.minNote')
                              : t('treasury.withdrawal.cardNote')}
                          </p>
                        </div>
                      )}
                      {wallet.key === 'alpha_vault' && (
                        <div className="space-y-1.5">
                          <a
                            href="/alpha-vault"
                            className="block w-full rounded-md border border-accent-primary/30 bg-accent-primary/10 px-2 py-1.5 text-center text-[10px] font-medium text-accent-primary transition-colors hover:bg-accent-primary/15"
                          >
                            {t('alphaVault.open')}
                          </a>
                          <p className="text-[10px] leading-snug text-text-tertiary">
                            {t('treasury.wallets.alpha_vault.note')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Auto-Trade Tracker — kad ke-5 dengan rekaan berbeza */}
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-dashed border-accent-primary/30 bg-[linear-gradient(100deg,rgba(255,184,0,0.09),rgba(255,255,255,0.7)_45%,rgba(255,255,255,0.45))] p-4 transition-colors hover:border-accent-primary/60 hover:shadow-[0_0_36px_-22px_rgba(255,184,0,0.5)] dark:bg-[linear-gradient(100deg,rgba(255,184,0,0.07),rgba(21,24,33,0.35)_45%,rgba(21,24,33,0.2))] sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-accent-primary/35 bg-bg-base text-accent-primary">
                  <TrendingUp size={16} strokeWidth={1.5} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-text-secondary">
                    {t('treasury.wallets.auto_trade_tracker.name')}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-text-tertiary">
                    {t('treasury.wallets.auto_trade_tracker.desc')}
                  </p>
                </div>
              </div>

              <div className="shrink-0 pl-12 sm:pl-0 sm:text-right">
                <p className="font-mono text-xl text-text-primary tabular-nums">
                  {formatCurrency(treasury.auto_trade_tracker_usd)}{' '}
                  <span className="rounded border border-accent-primary/25 bg-accent-primary/10 px-1.5 py-0.5 text-[9px] font-sans font-medium uppercase tracking-wider text-accent-primary">
                    {t('treasury.unit.usd')}
                  </span>
                </p>
                <p className="mt-1 text-[10px] leading-snug text-text-tertiary">
                  {t('treasury.wallets.auto_trade_tracker.note')}
                </p>
              </div>
            </div>

            <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
              {/* Pindahan */}
              <div
                ref={formRef}
                className="rounded-xl border border-white/10 bg-bg-panel/40 p-5 transition-colors hover:border-accent-primary/30"
              >
                <div className="flex items-center gap-2">
                  <ArrowRightLeft size={16} strokeWidth={1.5} className="text-accent-primary" />
                  <h2 className="text-sm font-semibold text-text-primary">
                    {t('treasury.transfer.title')}
                  </h2>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-text-tertiary">
                  {t('treasury.transfer.desc')}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                      {t('treasury.transfer.from')}
                    </span>
                    <select
                      value={from}
                      onChange={(event) => handleFromChange(event.target.value as WalletKey)}
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-bg-base px-2 py-2.5 text-xs text-text-primary focus:outline-none focus:border-accent-primary/60"
                    >
                      {SOURCES.map((key) => (
                        <option key={key} value={key}>
                          {t('treasury.wallets.' + key + '.name')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                      {t('treasury.transfer.to')}
                    </span>
                    <select
                      value={targets.length > 0 ? to : ''}
                      disabled={targets.length === 0}
                      onChange={(event) => {
                        setTo(event.target.value as WalletKey);
                        setMessage(null);
                      }}
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-bg-base px-2 py-2.5 text-xs text-text-primary focus:outline-none focus:border-accent-primary/60 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {targets.length === 0 ? (
                        <option value="">{t('treasury.transfer.noTarget')}</option>
                      ) : (
                        targets.map((key) => (
                          <option key={key} value={key}>
                            {t('treasury.wallets.' + key + '.name')}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </div>

                <form onSubmit={handleSubmit} className="mt-4">
                  <label className="block">
                    <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                      {isUsdSource
                        ? t('treasury.transfer.amountUsd')
                        : t('treasury.transfer.amountCredits')}
                    </span>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="number"
                        min={isUsdSource ? 0 : 1}
                        step={isUsdSource ? 0.01 : 1}
                        inputMode={isUsdSource ? 'decimal' : 'numeric'}
                        value={amount}
                        onChange={(event) => {
                          setAmount(event.target.value);
                          setMessage(null);
                        }}
                        disabled={targets.length === 0}
                        placeholder="0"
                        className="w-full min-w-0 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-accent-primary/60"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAmount(isUsdSource ? available.toFixed(2) : String(available))
                        }
                        disabled={targets.length === 0}
                        className="shrink-0 rounded-lg border border-white/10 px-3 text-[11px] text-text-secondary hover:text-text-primary hover:bg-white/5 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t('treasury.transfer.max')}
                      </button>
                    </div>
                  </label>

                  <p className="mt-1.5 text-[11px] text-text-tertiary">
                    {isUsdSource
                      ? t('treasury.transfer.availableUsd', {
                          value: formatCurrency(available),
                        })
                      : t('treasury.transfer.available', {
                          value: formatCredits(available, 'en'),
                        })}
                  </p>

                  {targets.length > 0 && isUsdSource && (
                    <p
                      className={`mt-1.5 text-[10px] leading-relaxed ${
                        belowMin ? 'text-down' : 'text-text-tertiary'
                      }`}
                    >
                      {t(
                        to === 'core_node'
                          ? 'treasury.transfer.minCoreNote'
                          : 'treasury.transfer.minAlphaNote',
                      )}
                    </p>
                  )}

                  {isUsdSource && estimatedCredits > 0 && !belowMin && (
                    <p className="mt-1 text-[10px] font-medium text-up">
                      {t(
                        to === 'core_node'
                          ? 'treasury.transfer.receiveCore'
                          : 'treasury.transfer.receiveAlpha',
                        { credits: formatCredits(estimatedCredits, 'en') },
                      )}
                    </p>
                  )}

                  {message && (
                    <div
                      role="alert"
                      className={`mt-3 rounded-lg border px-3 py-2 text-[11px] ${
                        message.kind === 'ok'
                          ? 'border-up/30 bg-up/10 text-up'
                          : 'border-accent-down/30 bg-accent-down/10 text-accent-down'
                      }`}
                    >
                      {message.kind === 'ok'
                        ? t('treasury.transfer.success')
                        : t('treasury.errors.' + (message.code ?? 'unknown'))}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || available <= 0 || targets.length === 0 || belowMin}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting && <Loader2 size={15} className="animate-spin" />}
                    {submitting ? t('treasury.transfer.working') : t('treasury.transfer.submit')}
                  </button>

                  <p
                    className={`mt-3 text-[10px] leading-relaxed ${
                      from === 'alpha_vault' ? 'text-accent-primary/80' : 'text-text-tertiary'
                    }`}
                  >
                    {from === 'alpha_vault'
                      ? t('treasury.transfer.alphaLockedNote')
                      : t('treasury.transfer.note')}
                  </p>
                </form>
              </div>

              {/* Ledger */}
              <div className="rounded-xl border border-white/10 bg-bg-panel/40 p-5 transition-colors hover:border-accent-primary/30">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <History size={16} strokeWidth={1.5} className="text-text-secondary" />
                    <h2 className="text-sm font-semibold text-text-primary">
                      {t('treasury.ledger.title')}
                    </h2>
                  </div>
                  {ledger.length > 0 && (
                    <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9px] tabular-nums text-text-tertiary">
                      {ledger.length}
                    </span>
                  )}
                </div>

                {ledger.length === 0 ? (
                  <p className="mt-6 text-xs text-text-tertiary">{t('treasury.ledger.empty')}</p>
                ) : (
                  <ul className="mt-3 max-h-96 divide-y divide-white/5 overflow-y-auto pr-1">
                    {ledger.map((row) => {
                      const positive = row.amount >= 0;
                      const isMoney =
                        row.wallet === 'settlement_vault' ||
                        row.wallet === 'auto_trade_tracker' ||
                        row.wallet === 'vant_reserve';
                      const display = isMoney
                        ? formatCurrency(Math.abs(row.amount))
                        : formatCredits(Math.abs(row.amount), 'en');

                      return (
                        <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-xs text-text-primary">{ledgerLabel(row)}</p>
                            <p className="text-[10px] text-text-tertiary">
                              {t('treasury.wallets.' + row.wallet + '.name')} ·{' '}
                              {new Date(row.created_at).toLocaleString(locale, {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-mono text-xs tabular-nums ${
                              positive ? 'text-up' : 'text-down'
                            }`}
                          >
                            {positive ? '+' : '−'}
                            {display}
                            {!isMoney ? (
                              <span className="font-sans text-[9px] text-text-tertiary">
                                {' '}{t('treasury.unit.credit')}
                              </span>
                            ) : (
                              <span className="ml-1 font-sans text-[9px] text-text-tertiary">
                                {t('treasury.unit.usd')}
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      {toast && (
        <div
          key={toast.id}
          role="alert"
          className="fixed right-4 top-20 z-[60] flex w-[min(20rem,calc(100vw-2rem))] items-start gap-2 rounded-lg border border-down/40 bg-bg-panel px-3 py-2.5 text-xs text-text-primary shadow-2xl animate-slide-in motion-reduce:animate-none"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-down" />
          <p className="flex-1 leading-snug">{toast.message}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 rounded p-0.5 text-text-tertiary hover:bg-white/5 hover:text-text-primary"
            aria-label={t('treasury.topup.close')}
          >
            ✕
          </button>
        </div>
      )}

      <TopUpModal open={topupOpen} onClose={() => setTopupOpen(false)} />
      <WithdrawModal
        open={withdrawOpen}
        available={treasury?.settlement_vault ?? 0}
        onClose={() => setWithdrawOpen(false)}
        onSubmitted={refresh}
      />
    </div>
  );
};

export default TreasuryPage;
