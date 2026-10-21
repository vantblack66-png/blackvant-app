import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Percent,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Unplug,
  Wallet,
} from 'lucide-react';
import { useLangStore } from '../../store/useLangStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useRealTrading } from '../../hooks/useRealTrading';
import type { AssetSymbol } from '../../types/market';
import {
  getSubscriptionCheckoutUrl,
  hasRealTradingBackend,
  isDemoApiKey,
  payAutoTradeFees,
  REAL_TRADE_FEE_CREDITS,
  type AutoTradePosition,
  type RealTradingErrorCode,
} from '../../services/realTradingService';
import { formatCredits as formatCreditsUtil, formatCurrency } from '../../utils/format';
import { REAL_TRADING_MARKETS, REAL_TRADING_SYMBOLS, RISK_CLASS, STRATEGIES } from './config';

interface RealTradingPanelProps {
  alphaBalance: number;
  priceFor: (market: AssetSymbol) => number;
  refreshTreasury: () => void;
}

type PanelError =
  | RealTradingErrorCode
  | 'invalid_amount'
  | 'insufficient_funds'
  | 'invalid_price'
  | 'checkout_unavailable';

type SettlementView =
  | {
      kind: 'preview';
      allocated: number;
      pnl: number;
      fee: number;
      returned: number;
    }
  | {
      kind: 'live';
      allocated: number;
      pnl: number;
      fee: number;
    };

const symbolToAsset = (symbol: string): AssetSymbol => {
  const upper = symbol.toUpperCase();
  // XAUUSD diniagakan sebagai PAXG/USDT (proksi emas spot).
  if (upper === 'PAXGUSDT') return 'XAUUSD';
  const base = upper.endsWith('USDT') ? `${upper.slice(0, -4)}USD` : upper;
  return base as AssetSymbol;
};

/**
 * Ringkasan perkongsian untung 70/30. Dipaparkan sebelum pengguna
 * menyambung exchange atau memulakan bot supaya terma jelas.
 */
const ProfitShareNotice: React.FC = () => {
  const { t } = useLangStore();

  return (
    <div className="rounded-xl border border-accent-primary/25 bg-accent-primary/[0.05] px-4 py-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-primary/15 text-accent-primary">
          <Percent size={14} strokeWidth={2} />
        </span>
        <p className="text-[11px] font-medium leading-relaxed text-text-secondary">
          {t('realTrading.dashboard.profitShare')}
        </p>
      </div>
    </div>
  );
};

/**
 * Tab Real Trading — paywall $19/bulan, sambungan Binance, dan meja
 * auto-trade sebenar. Status/posisi dibaca melalui RPC Fasa 13.
 */
export const RealTradingPanel: React.FC<RealTradingPanelProps> = ({
  alphaBalance,
  priceFor,
  refreshTreasury,
}) => {
  const { t } = useLangStore();
  const user = useAuthStore((state) => state.user);
  const {
    entitlement,
    status,
    statusLoading,
    refreshAll,
    connection,
    connecting,
    connect,
    disconnect,
    positions,
    positionsLoading,
    previewPosition,
    startPreview,
    stopPreview,
    closeLivePosition,
    closing,
  } = useRealTrading();

  const [apiKey, setApiKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState<PanelError | null>(null);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutError, setCheckoutError] = useState<PanelError | null>(null);
  const [settlement, setSettlement] = useState<SettlementView | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stoppingId, setStoppingId] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [feePaying, setFeePaying] = useState(false);
  const [feeError, setFeeError] = useState<'insufficient_vant_reserve' | 'unknown' | null>(null);
  const [feePaid, setFeePaid] = useState(0);
  const demoKey = isDemoApiKey(apiKey);

  const [strategy, setStrategy] = useState<'safe_haven' | 'momentum_scalper' | 'degen_alpha'>(
    'safe_haven',
  );
  const [asset, setAsset] = useState<AssetSymbol>('BTCUSD');
  const [amount, setAmount] = useState('');

  const locale = 'en-US';
  const formatCredits = (value: number): string => formatCreditsUtil(value, 'en');
  const formatPrice = (value: number): string =>
    value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const effectiveBalance = status?.alphaVault ?? alphaBalance;
  const feePerTrade = status?.creditsPerSignal ?? REAL_TRADE_FEE_CREDITS;
  const maxAllocable = Math.max(0, Math.floor(effectiveBalance - feePerTrade));
  const realMarkets = useMemo(
    () => REAL_TRADING_MARKETS.filter((market) => REAL_TRADING_SYMBOLS.has(market.key)),
    [],
  );
  const subscriptionUntil = entitlement.until ?? status?.subscriptionExpiresAt ?? null;

  const previewAsset = previewPosition?.asset ?? asset;
  const previewPrice = priceFor(previewAsset);

  const previewPnl = useMemo(() => {
    if (!previewPosition || previewPrice <= 0) return 0;
    return (
      previewPosition.allocated *
      ((previewPrice - previewPosition.entryPrice) / previewPosition.entryPrice)
    );
  }, [previewPosition, previewPrice]);

  const previewPnlPct = useMemo(() => {
    if (!previewPosition || previewPrice <= 0 || previewPosition.entryPrice <= 0) return 0;
    return ((previewPrice - previewPosition.entryPrice) / previewPosition.entryPrice) * 100;
  }, [previewPosition, previewPrice]);

  const livePnl = useMemo(
    () =>
      positions.reduce((total, position) => {
        const price = priceFor(symbolToAsset(position.symbol));
        if (price <= 0) return total;
        return (
          total +
          (position.side === 'BUY'
            ? (price - position.entryPrice) * position.quantity
            : (position.entryPrice - price) * position.quantity)
        );
      }, 0),
    [positions, priceFor],
  );

  const realPnl = previewPosition ? previewPnl : livePnl;
  const hasPosition = positions.length > 0 || previewPosition !== null;
  const isDemo = connection?.mode === 'demo';
  const isPreview = connection?.mode === 'preview' || isDemo;
  const canStartPreview = isPreview && !hasPosition;

  const errorText = (code: PanelError): string => {
    const key = `realTrading.errors.${code}`;
    const text = t(key);
    return text === key ? t('realTrading.errors.unknown') : text;
  };

  const handleSubscribe = async () => {
    if (checkoutPending) return;
    setCheckoutPending(true);
    setCheckoutError(null);

    const result = await getSubscriptionCheckoutUrl(user?.id ?? null);
    if (result.url) {
      window.location.href = result.url;
      return;
    }

    setCheckoutPending(false);
    setCheckoutError(result.error === 'network' ? 'network' : 'checkout_unavailable');
  };

  const handleConnect = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (connecting) return;

    setError(null);
    const result = await connect(apiKey, secretKey);
    if (result) {
      setError(result);
      return;
    }

    setApiKey('');
    setSecretKey('');
    setShowApiKey(false);
    setShowSecret(false);
  };

  const handleDisconnect = async () => {
    if (disconnecting) return;
    setDisconnecting(true);
    setError(null);
    setSettlement(null);
    const result = await disconnect();
    setDisconnecting(false);
    if (result) setError(result);
  };

  const handleStartPreview = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSettlement(null);

    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError('invalid_amount');
      return;
    }
    if (value > maxAllocable) {
      setError('insufficient_funds');
      return;
    }

    const entryPrice = priceFor(asset);
    if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
      setError('invalid_price');
      return;
    }

    const result = startPreview(strategy, asset, value, entryPrice);
    if (result) {
      setError(result);
      return;
    }

    setAmount('');
  };

  const handleStopPreview = async () => {
    if (stopping || !previewPosition) return;
    setStopping(true);
    setError(null);

    // Beri maklum balas visual sebelum posisi preview ditutup.
    await new Promise((resolve) => setTimeout(resolve, 450));
    const result = stopPreview(priceFor(previewPosition.asset));
    setStopping(false);

    if (result) {
      setSettlement({ kind: 'preview', ...result });
      refreshTreasury();
    }
  };

  const handleStopLive = async (position: AutoTradePosition) => {
    if (closing || stoppingId) return;
    setStoppingId(position.id);
    setError(null);

    const result = await closeLivePosition(position.id);
    setStoppingId(null);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.settlement) {
      setSettlement({
        kind: 'live',
        allocated: position.allocatedCredits,
        pnl: result.settlement.netPnlUsd,
        fee: result.settlement.performanceFeeUsd,
      });
      refreshTreasury();
    }
  };

  const handlePayFee = async () => {
    if (feePaying) return;
    setFeePaying(true);
    setFeeError(null);
    setFeePaid(0);

    const result = await payAutoTradeFees();
    setFeePaying(false);

    if (result.error) {
      setFeeError(result.error);
      return;
    }

    setFeePaid(result.payment?.paidUsd ?? 0);
    await refreshAll();
    refreshTreasury();
  };

  const formatDuration = (startIso: string): string => {
    const started = new Date(startIso).getTime();
    if (!Number.isFinite(started)) return '—';
    const minutes = Math.max(0, Math.floor((Date.now() - started) / 60_000));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  };

  const rowClass = 'rounded-lg border border-white/10 bg-bg-base px-3 py-2.5';

  /* ══════════ Status langganan sedang dimuat ══════════ */
  if (statusLoading && !entitlement.active) {
    return (
      <div className="mt-10 flex items-center justify-center gap-2 text-sm text-text-secondary">
        <Loader2 size={16} className="animate-spin" />
        {t('alphaVault.loading')}
      </div>
    );
  }

  /* ══════════ Paywall — belum subscribe ══════════ */
  if (!entitlement.active) {
    return (
      <div className="relative mt-6 overflow-hidden rounded-2xl border border-accent-primary/25 bg-white/[0.025] shadow-[0_30px_90px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
        {/* Aura emas + garis halus atas untuk kedalaman glassmorphism */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-32 h-80 w-80 rounded-full bg-accent-primary/[0.13] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-accent-primary/[0.06] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/60 to-transparent"
        />

        <div className="relative p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-primary/40 bg-accent-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                <ShieldCheck size={12} strokeWidth={1.8} />
                {t('realTrading.premium.badge')}
              </span>
              <h2 className="mt-4 font-display text-2xl text-text-primary sm:text-3xl">
                {t('realTrading.premium.title')}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                {t('realTrading.premium.description')}
              </p>

              <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
                {(
                  [
                    ['premium.benefit1', Wallet],
                    ['premium.benefit2', TrendingUp],
                    ['premium.benefit3', ShieldCheck],
                  ] as const
                ).map(([key, Icon]) => (
                  <div
                    key={key}
                    className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 backdrop-blur-md"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-up/10 text-up">
                      <Check size={12} strokeWidth={2.5} />
                    </span>
                    <span className="flex items-start gap-1.5 text-[11px] leading-snug text-text-secondary">
                      <Icon
                        size={13}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0 text-accent-primary"
                      />
                      {t(`realTrading.${key}`)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-accent-primary/30 bg-bg-base/70 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent-primary/[0.08] to-transparent"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-text-tertiary">
                    {t('realTrading.premium.status')}
                  </p>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                    <CreditCard size={12} strokeWidth={1.8} />
                  </span>
                </div>

                <p className="mt-4 flex items-end gap-1.5">
                  <span className="font-mono text-4xl font-semibold tracking-tight text-accent-primary">
                    {t('realTrading.premium.price')}
                  </span>
                  <span className="pb-1 text-[11px] text-text-tertiary">
                    {t('realTrading.premium.perMonth')}
                  </span>
                </p>

                <p className="mt-2 flex items-center gap-1.5 text-[10px] text-text-tertiary">
                  <span className="h-1.5 w-1.5 rounded-full bg-down/80" />
                  {t('realTrading.premium.inactive')}
                </p>

                <button
                  type="button"
                  onClick={() => void handleSubscribe()}
                  disabled={checkoutPending}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-3 text-sm font-semibold text-bg-base shadow-[0_10px_30px_-12px_rgba(255,184,0,0.7)] transition-all hover:bg-accent-hover hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {checkoutPending ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <CreditCard size={15} strokeWidth={1.8} />
                  )}
                  {checkoutPending
                    ? t('realTrading.premium.working')
                    : t('realTrading.premium.subscribe')}
                </button>

                <p className="mt-3 text-[10px] leading-relaxed text-text-tertiary">
                  {t('realTrading.premium.note')}
                </p>

                {checkoutError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
                  >
                    {errorText(checkoutError)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <ProfitShareNotice />
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <span className="text-[11px] text-text-tertiary">
              {t('realTrading.premium.alreadyPaid')}
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={statusLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary disabled:opacity-60"
            >
              <RefreshCw size={11} className={statusLoading ? 'animate-spin' : ''} />
              {t('realTrading.premium.refresh')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ══════════ Sudah subscribe — sambung exchange ══════════ */
  if (!connection) {
    return (
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <form
          onSubmit={(event) => void handleConnect(event)}
          className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025] p-5 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-accent-primary/[0.09] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/40 to-transparent"
          />

          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                  <KeyRound size={17} strokeWidth={1.6} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">
                    {t('realTrading.connect.title')}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-text-secondary">
                    {t('realTrading.connect.subtitle')}
                  </p>
                </div>
              </div>
              <span className="hidden shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-text-tertiary sm:inline-flex">
                <ShieldCheck size={10} className="text-up" />
                Binance Spot
              </span>
            </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-up/20 bg-up/[0.04] px-3 py-2">
            <span className="text-[10px] uppercase tracking-wider text-text-tertiary">
              {t('realTrading.premium.status')}
            </span>
            <span className="text-[11px] font-semibold text-up">
              {t('realTrading.premium.active')}
            </span>
          </div>

          {subscriptionUntil && (
            <p className="mt-2 text-[10px] text-text-secondary">
              {t('realTrading.premium.activeUntil', {
                date: new Date(subscriptionUntil).toLocaleDateString(locale, {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                }),
              })}
            </p>
          )}

          <div className="mt-5 rounded-xl border border-down/40 bg-down/[0.09] p-4 shadow-[inset_0_1px_0_rgba(246,70,93,0.15)]">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-down">
              <AlertTriangle size={13} strokeWidth={2} />
              {t('realTrading.connect.warningTitle')}
            </p>
            <p className="mt-1.5 text-sm font-extrabold text-down">
              {t('realTrading.connect.warning')}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-text-secondary">
              {t('realTrading.connect.warningDetail')}
            </p>
          </div>

          <div className="mt-4 grid gap-4">
            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                {t('realTrading.connect.apiKey')}
              </span>
              <div className="relative mt-1.5">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    setError(null);
                  }}
                  placeholder={t('realTrading.connect.apiKeyPlaceholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="w-full rounded-lg border border-white/10 bg-bg-base/80 px-3 py-2.5 pr-11 font-mono text-sm text-text-primary placeholder:font-sans placeholder:text-text-tertiary focus:border-accent-primary/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((value) => !value)}
                  aria-label={t(showApiKey ? 'realTrading.connect.hide' : 'realTrading.connect.show')}
                  title={t(showApiKey ? 'realTrading.connect.hide' : 'realTrading.connect.show')}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-text-tertiary transition-colors hover:text-text-primary"
                >
                  {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                {t('realTrading.connect.secretKey')}
              </span>
              <div className="relative mt-1.5">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretKey}
                  onChange={(event) => {
                    setSecretKey(event.target.value);
                    setError(null);
                  }}
                  placeholder={t('realTrading.connect.secretPlaceholder')}
                  autoComplete="new-password"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="w-full rounded-lg border border-white/10 bg-bg-base/80 px-3 py-2.5 pr-11 font-mono text-sm text-text-primary placeholder:font-sans placeholder:text-text-tertiary focus:border-accent-primary/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((value) => !value)}
                  aria-label={t(showSecret ? 'realTrading.connect.hide' : 'realTrading.connect.show')}
                  title={t(showSecret ? 'realTrading.connect.hide' : 'realTrading.connect.show')}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-text-tertiary transition-colors hover:text-text-primary"
                >
                  {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
            >
              {errorText(error)}
            </p>
          )}

          <div className="mt-4">
            <ProfitShareNotice />
          </div>

          <button
            type="submit"
            disabled={connecting || !apiKey.trim() || (!demoKey && !secretKey.trim())}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-bg-base shadow-[0_10px_30px_-14px_rgba(255,184,0,0.8)] transition-all hover:bg-accent-hover hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {connecting ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Lock size={14} strokeWidth={1.8} />
            )}
            {connecting ? t('realTrading.connect.connecting') : t('realTrading.connect.submit')}
          </button>

          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-text-tertiary">
            <ShieldCheck size={12} className="mt-0.5 shrink-0" />
            {t('realTrading.connect.security')}
          </p>

          <p className="mt-2 rounded-lg border border-dashed border-accent-primary/25 bg-accent-primary/[0.04] px-3 py-2 text-[10px] leading-relaxed text-text-tertiary">
            For Founder testing: use{' '}
            <code className="rounded bg-accent-primary/10 px-1 py-0.5 font-mono text-accent-primary">
              DEMO-123
            </code>
          </p>

          {!hasRealTradingBackend() && (
            <p className="mt-2 rounded-lg border border-accent-primary/20 bg-accent-primary/[0.04] px-3 py-2 text-[10px] leading-relaxed text-text-tertiary">
              {t('realTrading.connect.sessionOnly')}
            </p>
          )}
          </div>
        </form>

        <aside className="space-y-3">
          <div className={rowClass}>
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-text-tertiary">
              <Wallet size={12} />
              {t('realTrading.connect.balance')}
            </p>
            <p className="mt-1 font-mono text-lg text-accent-primary tabular-nums">
              {formatCredits(effectiveBalance)}{' '}
              <span className="text-[10px] font-sans text-text-tertiary">
                {t('treasury.unit.credit')}
              </span>
            </p>
          </div>

          <div className={rowClass}>
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-text-tertiary">
              <CreditCard size={12} />
              {t('realTrading.connect.fee')}
            </p>
            <p className="mt-1 font-mono text-lg text-text-primary tabular-nums">
              {formatCredits(feePerTrade)}{' '}
              <span className="text-[10px] font-sans text-text-tertiary">
                {t('treasury.unit.credit')}
              </span>
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-text-tertiary">
              {t('realTrading.connect.feeNote')}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-accent-primary/20 bg-accent-primary/[0.04] px-3 py-2.5">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-accent-primary" />
            <p className="text-[10px] leading-relaxed text-text-secondary">
              {t('realTrading.dashboard.performanceFeeNote')}
            </p>
          </div>

          {effectiveBalance < feePerTrade && (
            <p className="rounded-lg border border-white/10 bg-bg-base px-3 py-2 text-[11px] text-text-tertiary">
              {t('realTrading.connect.noBalance')}{' '}
              <a href="/treasury" className="text-accent-primary hover:underline">
                {t('treasury.title')}
              </a>
            </p>
          )}
        </aside>
      </div>
    );
  }

  /* ══════════ Exchange connected — meja dagangan ══════════ */
  return (
    <div className="mt-6 space-y-4">
      <div className="relative overflow-hidden rounded-xl border border-up/25 bg-[linear-gradient(100deg,rgba(14,203,129,0.07),rgba(255,255,255,0.025))] px-4 py-3 shadow-[0_18px_50px_-36px_rgba(14,203,129,0.7)] backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-up/50 to-transparent"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-up/10 text-up">
              <ShieldCheck size={16} strokeWidth={1.8} />
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-up animate-pulse-soft motion-reduce:animate-none" />
                {t('realTrading.connect.connected')}
                {connection.mode !== 'live' && (
                  <span className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-accent-primary">
                    {isDemo ? 'Demo' : 'Preview'}
                  </span>
                )}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                <span className="rounded border border-up/25 bg-up/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-up">
                  Read
                </span>
                <span className="rounded border border-up/25 bg-up/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-up">
                  Trade
                </span>
                <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-text-tertiary">
                  Withdrawals off
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-text-tertiary">
                {connection.apiKeyMasked}
                {connection.connectedAt
                  ? ` · ${t('realTrading.connect.connectedAt', {
                      date: new Date(connection.connectedAt).toLocaleString(locale, {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    })}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={statusLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary disabled:opacity-60"
            >
              <RefreshCw size={12} className={statusLoading ? 'animate-spin' : ''} />
              {t('realTrading.premium.refresh')}
            </button>
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              disabled={disconnecting}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-text-secondary transition-colors hover:border-down/30 hover:bg-down/10 hover:text-down disabled:opacity-60"
            >
              {disconnecting ? <Loader2 size={12} className="animate-spin" /> : <Unplug size={12} />}
              {t('realTrading.connect.disconnect')}
            </button>
          </div>
        </div>
      </div>

      {isPreview && (
        <p className="rounded-lg border border-accent-primary/20 bg-accent-primary/[0.04] px-3 py-2 text-[10px] leading-relaxed text-text-tertiary">
          {t('realTrading.dashboard.sessionNote')}
        </p>
      )}

      <ProfitShareNotice />

      {settlement && (
        <div role="status" className="rounded-xl border border-up/30 bg-up/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-up">{t('realTrading.dashboard.settled')}</p>
            <button
              type="button"
              onClick={() => setSettlement(null)}
              className="text-xs text-text-tertiary hover:text-text-primary"
              aria-label={t('realTrading.dashboard.close')}
            >
              ✕
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-text-tertiary">{t('realTrading.dashboard.allocated')}</p>
              <p className="mt-0.5 font-mono text-text-primary">
                {formatCredits(settlement.allocated)}
              </p>
            </div>
            <div>
              <p className="text-text-tertiary">{t('realTrading.dashboard.settledPnl')}</p>
              <p className={`mt-0.5 font-mono ${settlement.pnl >= 0 ? 'text-up' : 'text-down'}`}>
                {settlement.pnl >= 0 ? '+' : ''}
                {settlement.kind === 'live'
                  ? formatCurrency(settlement.pnl)
                  : formatPrice(settlement.pnl)}
              </p>
            </div>
            <div>
              <p className="text-text-tertiary">
                {settlement.kind === 'live'
                  ? t('realTrading.dashboard.settledPerformance')
                  : t('realTrading.dashboard.settledFee')}
              </p>
              <p className="mt-0.5 font-mono text-text-primary">
                {settlement.kind === 'live'
                  ? formatCurrency(settlement.fee)
                  : formatCredits(settlement.fee)}
              </p>
            </div>
            {settlement.kind === 'preview' ? (
              <div>
                <p className="text-text-tertiary">{t('realTrading.dashboard.settledReturned')}</p>
                <p className="mt-0.5 font-mono text-accent-primary">
                  {formatCredits(settlement.returned)}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-text-tertiary">{t('alphaVault.status')}</p>
                <p className="mt-0.5 font-mono text-up">
                  {t('realTrading.dashboard.settledClosed')}
                </p>
              </div>
            )}
          </div>

          <p className="mt-3 text-[10px] text-text-tertiary">
            {settlement.kind === 'preview'
              ? t('realTrading.dashboard.settledPreview')
              : t('realTrading.dashboard.settledLiveNote')}
          </p>
        </div>
      )}

      {/* Ringkasan */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={rowClass}>
          <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
            {t('realTrading.connect.balance')}
          </p>
          <p className="mt-1 font-mono text-lg text-accent-primary tabular-nums">
            {formatCredits(effectiveBalance)}{' '}
            <span className="text-[10px] font-sans text-text-tertiary">
              {t('treasury.unit.credit')}
            </span>
          </p>
        </div>
        <div className={rowClass}>
          <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
            {t('realTrading.dashboard.realPnl')}
          </p>
          <p
            className={`mt-1 flex items-center gap-1 font-mono text-lg tabular-nums ${
              realPnl >= 0 ? 'text-up' : 'text-down'
            }`}
          >
            {hasPosition && (realPnl >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />)}
            {hasPosition
              ? `${realPnl >= 0 ? '+' : ''}${
                  previewPosition ? formatPrice(realPnl) : formatCurrency(realPnl)
                }`
              : '—'}
          </p>
        </div>
        <div className={rowClass}>
          <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
            {t('realTrading.connect.fee')}
          </p>
          <p className="mt-1 font-mono text-lg text-text-primary tabular-nums">
            {formatCredits(feePerTrade)}{' '}
            <span className="text-[10px] font-sans text-text-tertiary">
              {t('treasury.unit.credit')}
            </span>
          </p>
        </div>
        <div className={rowClass}>
          <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
            {t('alphaVault.status')}
          </p>
          <p className="mt-1 text-sm text-text-primary">
            {(status?.unpaidFeeUsd ?? 0) > 0
              ? t('realTrading.dashboard.tradingPaused')
              : hasPosition
                ? t('realTrading.dashboard.running')
                : t('realTrading.dashboard.idle')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-white/10 bg-bg-base px-3 py-2">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
            {t('realTrading.dashboard.profitTracker')}
          </p>
          <p className="text-[9px] leading-snug text-text-tertiary">
            {t('realTrading.dashboard.trackerNote')}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`font-mono text-sm tabular-nums ${
              (status?.autoTradeTrackerUsd ?? 0) >= 0 ? 'text-up' : 'text-down'
            }`}
          >
            {(status?.autoTradeTrackerUsd ?? 0) < 0 ? '-' : ''}$
            {formatPrice(Math.abs(status?.autoTradeTrackerUsd ?? 0))}
          </p>
          <p className="text-[9px] text-text-tertiary">
            {t('realTrading.dashboard.netAfterFee', {
              value: `${
                (status?.autoTradeTrackerUsd ?? 0) - (status?.unpaidFeeUsd ?? 0) < 0 ? '-' : ''
              }$${formatPrice(
                Math.abs((status?.autoTradeTrackerUsd ?? 0) - (status?.unpaidFeeUsd ?? 0)),
              )}`,
            })}
          </p>
          <p className="text-[9px] text-text-tertiary">
            {t('realTrading.dashboard.highWaterMark', {
              value: `$${formatPrice(status?.highWaterMarkUsd ?? 0)}`,
            })}
          </p>
        </div>
      </div>

      {(status?.unpaidFeeUsd ?? 0) > 0 && (
        <div className="rounded-xl border border-down/40 bg-down/[0.08] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-down">
                <AlertTriangle size={13} strokeWidth={2} />
                {t('realTrading.dashboard.unpaidFeeTitle')}
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-down">
                ${formatPrice(status?.unpaidFeeUsd ?? 0)}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-text-secondary">
                {t('realTrading.dashboard.unpaidFeeNote')}
              </p>
              <p className="mt-1 text-[10px] text-text-tertiary">
                {t('realTrading.dashboard.vantReserve', {
                  value: `$${formatPrice(status?.vantReserve ?? 0)}`,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={handlePayFee}
              disabled={
                feePaying || (status?.vantReserve ?? 0) < (status?.unpaidFeeUsd ?? 0)
              }
              className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent-primary px-3.5 py-2 text-xs font-semibold text-bg-base transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {feePaying ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
              {feePaying ? t('realTrading.dashboard.paying') : t('realTrading.dashboard.payFee')}
            </button>
          </div>
          {feeError && (
            <p role="alert" className="mt-2 text-[10px] text-down">
              {t(`realTrading.errors.${feeError}`)}
            </p>
          )}
          {!feeError && (status?.vantReserve ?? 0) < (status?.unpaidFeeUsd ?? 0) && (
            <p className="mt-2 text-[10px] text-down">
              {t('realTrading.errors.insufficient_vant_reserve')}
            </p>
          )}
          {feePaid > 0 && (
            <p className="mt-2 text-[10px] text-up">
              {t('realTrading.dashboard.feePaid', { value: `$${formatPrice(feePaid)}` })}
            </p>
          )}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-accent-primary/25 bg-accent-primary/[0.05] px-4 py-3">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent-primary" />
        <div>
          <p className="text-[11px] font-semibold text-accent-primary">
            {t('realTrading.dashboard.performanceFeeTitle')}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-text-secondary">
            {t('realTrading.dashboard.performanceFeeNote')}
          </p>
        </div>
      </div>

      {/* Posisi live daripada backend Fasa 13 */}
      {positions.length > 0 &&
        positions.map((position) => {
          const livePrice = priceFor(symbolToAsset(position.symbol));
          const pnl =
            livePrice > 0
              ? position.side === 'BUY'
                ? (livePrice - position.entryPrice) * position.quantity
                : (position.entryPrice - livePrice) * position.quantity
              : 0;
          const isStopping = stoppingId === position.id;

          return (
            <div
              key={position.id}
              className="rounded-xl border border-accent-primary/25 bg-accent-primary/[0.03] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-accent-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-up animate-pulse-soft motion-reduce:animate-none" />
                    {t('realTrading.dashboard.running')} · {position.side}
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-text-primary">
                    {position.symbol}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-text-tertiary">
                    {t('realTrading.dashboard.started')}{' '}
                    {new Date(position.openedAt).toLocaleString(locale, {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {formatDuration(position.openedAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleStopLive(position)}
                  disabled={isStopping || closing}
                  className="flex items-center gap-2 rounded-md border border-down/40 bg-down/10 px-4 py-2.5 text-xs font-semibold text-down transition-colors hover:bg-down/15 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isStopping && <Loader2 size={14} className="animate-spin" />}
                  {isStopping
                    ? t('realTrading.dashboard.stopping')
                    : t('realTrading.dashboard.stop')}
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className={rowClass}>
                  <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('realTrading.dashboard.allocated')}
                  </p>
                  <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                    {formatCredits(position.allocatedCredits)}
                  </p>
                </div>
                <div className={rowClass}>
                  <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('realTrading.dashboard.entry')}
                  </p>
                  <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                    {formatPrice(position.entryPrice)}
                  </p>
                </div>
                <div className={rowClass}>
                  <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('realTrading.dashboard.livePrice')}
                  </p>
                  <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                    {livePrice > 0 ? formatPrice(livePrice) : '—'}
                    <span className="ml-1 text-[10px] font-sans text-up">LIVE</span>
                  </p>
                </div>
                <div className={rowClass}>
                  <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                    {t('realTrading.dashboard.realPnl')}
                  </p>
                  <p
                    className={`mt-1 flex items-center gap-1 font-mono text-sm tabular-nums ${
                      pnl >= 0 ? 'text-up' : 'text-down'
                    }`}
                  >
                    {pnl >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                    {pnl >= 0 ? '+' : ''}
                    {formatCurrency(pnl)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5">
                <span className="text-[11px] text-text-secondary">
                  {t('realTrading.dashboard.quantity')}: {position.quantity}
                </span>
                <span className="text-[10px] text-text-tertiary">
                  {t('realTrading.dashboard.estimatedFee', {
                    value: formatCredits(feePerTrade),
                  })}
                </span>
              </div>
            </div>
          );
        })}

      {/* Posisi preview (apabila backend trading belum dikonfigurasi) */}
      {previewPosition && (
        <div className="rounded-xl border border-accent-primary/25 bg-accent-primary/[0.03] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-accent-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-up animate-pulse-soft motion-reduce:animate-none" />
                {t('realTrading.dashboard.running')} · Preview
              </p>
              <h2 className="mt-2 text-xl font-semibold text-text-primary">
                {t('alphaVault.strategies.' + previewPosition.strategy + '.name')}
              </h2>
              <p className="mt-0.5 text-[11px] text-text-tertiary">
                {previewPosition.asset} · {t('realTrading.dashboard.started')}{' '}
                {new Date(previewPosition.startedAt).toLocaleString(locale, {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · {formatDuration(previewPosition.startedAt)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleStopPreview()}
              disabled={stopping}
              className="flex items-center gap-2 rounded-md border border-down/40 bg-down/10 px-4 py-2.5 text-xs font-semibold text-down transition-colors hover:bg-down/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {stopping && <Loader2 size={14} className="animate-spin" />}
              {stopping ? t('realTrading.dashboard.stopping') : t('realTrading.dashboard.stop')}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className={rowClass}>
              <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                {t('realTrading.dashboard.allocated')}
              </p>
              <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                {formatCredits(previewPosition.allocated)}
              </p>
            </div>
            <div className={rowClass}>
              <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                {t('realTrading.dashboard.entry')}
              </p>
              <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                {formatPrice(previewPosition.entryPrice)}
              </p>
            </div>
            <div className={rowClass}>
              <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                {t('realTrading.dashboard.livePrice')}
              </p>
              <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                {previewPrice > 0 ? formatPrice(previewPrice) : '—'}
                <span className="ml-1 text-[10px] font-sans text-up">LIVE</span>
              </p>
            </div>
            <div className={rowClass}>
              <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                {t('realTrading.dashboard.realPnl')}
              </p>
              <p
                className={`mt-1 flex items-center gap-1 font-mono text-sm tabular-nums ${
                  previewPnl >= 0 ? 'text-up' : 'text-down'
                }`}
              >
                {previewPnl >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {previewPnl >= 0 ? '+' : ''}
                {formatPrice(previewPnl)}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5">
            <span className="text-[11px] text-text-secondary">
              {t('realTrading.dashboard.pnlPct', {
                value: `${previewPnlPct >= 0 ? '+' : ''}${previewPnlPct.toFixed(2)}`,
              })}
            </span>
            <span className="text-[10px] text-text-tertiary">
              {t('realTrading.dashboard.estimatedFee', {
                value: formatCredits(previewPosition.fee),
              })}
            </span>
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
        >
          {errorText(error)}
        </p>
      )}

      {/* Menunggu signal (live) */}
      {!hasPosition && !canStartPreview && (
        <div className="rounded-xl border border-white/10 bg-bg-panel/40 p-6 text-center">
          {positionsLoading ? (
            <Loader2 size={18} className="mx-auto animate-spin text-accent-primary" />
          ) : (
            <>
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-accent-primary/10 text-accent-primary">
                <RefreshCw size={17} strokeWidth={1.6} />
              </span>
              <h2 className="mt-3 text-sm font-semibold text-text-primary">
                {t('realTrading.dashboard.waitingTitle')}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-text-tertiary">
                {t('realTrading.dashboard.waitingBody')}
              </p>
            </>
          )}
        </div>
      )}

      {/* Borang preview sahaja */}
      {canStartPreview && (
        <form
          onSubmit={handleStartPreview}
          className="rounded-xl border border-white/10 bg-bg-panel/40 p-5"
        >
          <div className="flex items-center gap-2">
            <Lock size={15} strokeWidth={1.5} className="text-accent-primary" />
            <h2 className="text-sm font-semibold text-text-primary">
              {t('realTrading.dashboard.startTitle')}
            </h2>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {STRATEGIES.map((item) => {
              const selected = strategy === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setStrategy(item.key);
                    setError(null);
                  }}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-accent-primary/50 bg-accent-primary/[0.06]'
                      : 'border-white/10 bg-bg-panel/40 hover:border-white/20'
                  }`}
                  aria-pressed={selected}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-bg-base ${
                        selected ? 'text-accent-primary' : 'text-text-secondary'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-wider ${RISK_CLASS[item.risk]}`}
                    >
                      {t('alphaVault.risk.' + item.risk)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-text-primary">
                    {t('alphaVault.strategies.' + item.key + '.name')}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-text-tertiary">
                    {t('alphaVault.strategies.' + item.key + '.desc')}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                {t('realTrading.dashboard.asset')}
              </span>
              <p className="mt-1 text-[10px] leading-relaxed text-text-tertiary">
                {t('realTrading.dashboard.cryptoOnly')}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-text-tertiary">
                {t('realTrading.dashboard.cryptoOnlyDetail')}
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {realMarkets.map((market) => (
                  <button
                    key={market.key}
                    type="button"
                    onClick={() => setAsset(market.key)}
                    className={`rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors ${
                      asset === market.key
                        ? 'border-accent-primary/50 bg-accent-primary/10 text-accent-primary'
                        : 'border-white/10 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {market.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-wider text-text-secondary">
                {t('realTrading.dashboard.amount')}
              </span>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setError(null);
                  }}
                  placeholder="0"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent-primary/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAmount(String(maxAllocable))}
                  className="shrink-0 rounded-lg border border-white/10 px-3 text-[11px] text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
                >
                  {t('realTrading.dashboard.max')}
                </button>
              </div>
            </label>
          </div>

          <p className="mt-1.5 text-[11px] text-text-tertiary">
            {t('realTrading.dashboard.available', {
              value: formatCredits(effectiveBalance),
            })}
          </p>

          <p className="mt-1.5 text-[11px] text-text-tertiary">
            {t('realTrading.dashboard.estimatedFee', {
              value: formatCredits(feePerTrade),
            })}
          </p>

          {effectiveBalance <= feePerTrade && (
            <p className="mt-2 rounded-lg border border-white/10 bg-bg-base px-3 py-2 text-[11px] text-text-tertiary">
              {t('realTrading.connect.noBalance')}{' '}
              <a href="/treasury" className="text-accent-primary hover:underline">
                {t('treasury.title')}
              </a>
            </p>
          )}

          <div className="mt-4">
            <ProfitShareNotice />
          </div>

          <button
            type="submit"
            disabled={effectiveBalance <= feePerTrade || !amount}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-bg-base transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard size={15} strokeWidth={1.8} />
            {t('realTrading.dashboard.start')}
          </button>

          <p className="mt-3 text-[10px] leading-relaxed text-text-tertiary">
            {t('realTrading.dashboard.note')}
          </p>
        </form>
      )}
    </div>
  );
};

export default RealTradingPanel;
