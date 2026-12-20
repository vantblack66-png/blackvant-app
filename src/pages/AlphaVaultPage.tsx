import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Loader2, Lock, Radio, TrendingDown, TrendingUp } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';
import { useTreasury } from '../hooks/useTreasury';
import { useActiveBot } from '../hooks/useActiveBot';
import type { BotAsset, BotErrorCode, BotSettlement, BotStrategy } from '../hooks/useActiveBot';
import { useBinanceData } from '../hooks/useBinanceData';
import { useMetalData } from '../hooks/useMetalData';
import { useForexData } from '../hooks/useForexData';
import { formatCredits as formatCreditsUtil } from '../utils/format';
import { AppHeader } from '../components/AppHeader';
import { RISK_CLASS, STRATEGIES } from '../components/alpha-vault/config-constants';
import { RealTradingPanel } from '../components/alpha-vault/RealTradingPanel';
import type { AssetSymbol } from '../types/market';

type AlphaVaultTab = 'simulation' | 'real';

/**
 * Alpha Vault — simulasi auto-trade (protected /alpha-vault).
 * P&L langsung dari WebSocket Binance; entry/exit dari REST.
 */
export const AlphaVaultPage: React.FC = () => {
  const { t } = useLangStore();

  // Pastikan data Binance hidup walaupun dibuka terus (bukan melalui dashboard)
  useBinanceData();
  // XAU/XAG (logam spot) untuk senarai 42 aset simulasi
  useMetalData();
  // 8 pasangan Forex major (Twelve Data) untuk simulasi
  useForexData();

  const { treasury, refresh: refreshTreasury } = useTreasury(true);
  const { bot, loading, start, stop, updatePnl } = useActiveBot(true);

  const [tab, setTab] = useState<AlphaVaultTab>(() => {
    if (typeof window === 'undefined') return 'simulation';
    return new URLSearchParams(window.location.search).get('tab') === 'real'
      ? 'real'
      : 'simulation';
  });
  const [strategy, setStrategy] = useState<BotStrategy>('safe_haven');
  const [asset, setAsset] = useState<BotAsset>('BTCUSD');
  const [amount, setAmount] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<BotErrorCode | null>(null);
  const [settlement, setSettlement] = useState<BotSettlement | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(0);

  const candles = useMarketStore((s) => s.candles);

  const priceFor = (market: AssetSymbol): number => {
    const list = candles[market];
    if (!list || list.length === 0) return 0;
    return list[list.length - 1].close;
  };

  const displayAsset = bot?.asset ?? asset;
  const displayPrice = priceFor(displayAsset);

  const alphaBalance = treasury?.alpha_vault ?? 0;
  const locale = 'en-US';

  const pnl = useMemo(() => {
    if (!bot || displayPrice <= 0) return 0;
    return bot.allocated_credits * ((displayPrice - bot.entry_price) / bot.entry_price);
  }, [bot, displayPrice]);

  const pnlPct = useMemo(() => {
    if (!bot || displayPrice <= 0) return 0;
    return ((displayPrice - bot.entry_price) / bot.entry_price) * 100;
  }, [bot, displayPrice]);

  const estFee = pnl > 0 ? Math.ceil(pnl * 0.2) : 0;

  // Heartbeat P&L setiap 30s (state DB current_pnl)
  const priceRef = useRef(0);
  priceRef.current = displayPrice;
  useEffect(() => {
    if (!bot) return;
    const timer = setInterval(() => {
      if (priceRef.current > 0) void updatePnl(priceRef.current);
    }, 30_000);
    return () => clearInterval(timer);
  }, [bot, updatePnl]);

  const formatCredits = (value: number): string => formatCreditsUtil(value, 'en');
  const formatPrice = (value: number): string =>
    value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatDuration = (startIso: string): string => {
    const started = new Date(startIso).getTime();
    if (!Number.isFinite(started)) return '—';
    const minutes = Math.max(0, Math.floor((Date.now() - started) / 60_000));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  };

  const handleStart = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError('invalid_amount');
      return;
    }
    if (value > alphaBalance) {
      setError('insufficient_funds');
      return;
    }

    setPending(true);
    setError(null);
    setSettlement(null);

    const result = await start(strategy, asset, value);
    setPending(false);

    if (result) {
      setError(result);
      return;
    }

    setAmount('');
    refreshTreasury();
  };

  const handleStop = async () => {
    if (pending) return;
    setPending(true);
    setError(null);

    const result = await stop();
    setPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSettlement(result.settlement);
    refreshTreasury();
  };

  const selectTab = (next: AlphaVaultTab) => {
    setTab(next);
    setError(null);
    const url = new URL(window.location.href);
    if (next === 'real') url.searchParams.set('tab', 'real');
    else url.searchParams.delete('tab');
    window.history.replaceState({}, '', url);
  };

  const rowClass = 'rounded-lg border border-white/10 bg-bg-base px-3 py-2.5';

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* Header global — Back to Trading */}
      <AppHeader title={t('alphaVault.title')} />

      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-text-primary">
              {t('alphaVault.title')}
            </h1>
            <p className="mt-1 text-sm text-text-secondary">{t('alphaVault.subtitle')}</p>
          </div>
          {tab === 'simulation' && (
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-text-tertiary">
              {bot ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-up animate-pulse-soft motion-reduce:animate-none" />
                  {t('alphaVault.running')}
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-text-tertiary" />
                  {t('alphaVault.idle')}
                </>
              )}
            </span>
          )}
        </div>

        {/* Tab Simulation / Real Trading */}
        <div
          role="tablist"
          aria-label={t('alphaVault.title')}
          className="mt-6 flex w-full gap-1 rounded-xl border border-white/10 bg-bg-panel/40 p-1 sm:w-auto sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            id="alpha-vault-tab-simulation"
            aria-controls="alpha-vault-panel-simulation"
            aria-selected={tab === 'simulation'}
            onClick={() => selectTab('simulation')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors sm:flex-none sm:px-4 ${
              tab === 'simulation'
                ? 'bg-accent-primary/10 text-accent-primary'
                : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
            }`}
          >
            <Activity size={13} strokeWidth={1.8} />
            {t('realTrading.tabs.simulation')}
          </button>
          <button
            type="button"
            role="tab"
            id="alpha-vault-tab-real"
            aria-controls="alpha-vault-panel-real"
            aria-selected={tab === 'real'}
            onClick={() => selectTab('real')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors sm:flex-none sm:px-4 ${
              tab === 'real'
                ? 'bg-accent-primary/10 text-accent-primary'
                : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
            }`}
          >
            <Radio size={13} strokeWidth={1.8} />
            {t('realTrading.tabs.real')}
          </button>
        </div>

        {tab === 'real' && (
          <div
            role="tabpanel"
            id="alpha-vault-panel-real"
            aria-labelledby="alpha-vault-tab-real"
          >
            <RealTradingPanel
              alphaBalance={alphaBalance}
              priceFor={priceFor}
              refreshTreasury={refreshTreasury}
            />
          </div>
        )}

        {tab === 'simulation' && (
          <div
            role="tabpanel"
            id="alpha-vault-panel-simulation"
            aria-labelledby="alpha-vault-tab-simulation"
          >
        {/* Ringkasan baki */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className={rowClass}>
            <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
              {t('alphaVault.available')}
            </p>
            <p className="mt-1 font-mono text-lg text-accent-primary tabular-nums">
              {formatCredits(alphaBalance)}{' '}
              <span className="text-[10px] font-sans text-text-tertiary">
                {t('treasury.unit.credit')}
              </span>
            </p>
          </div>
          <div className={rowClass}>
            <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
              {t('alphaVault.livePrice')} · {displayAsset}
            </p>
            <p className="mt-1 font-mono text-lg text-text-primary tabular-nums">
              {displayPrice > 0 ? formatPrice(displayPrice) : '—'}
              <span className="ml-1 text-[10px] font-sans text-up">LIVE</span>
            </p>
          </div>
          <div className={rowClass}>
            <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
              {t('alphaVault.status')}
            </p>
            <p className="mt-1 text-sm text-text-primary">
              {bot ? t('alphaVault.active') : t('alphaVault.idle')}
            </p>
          </div>
        </div>

        {/* Keputusan settle */}
        {settlement && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-up/30 bg-up/5 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-up">{t('alphaVault.settled')}</p>
              <button
                type="button"
                onClick={() => setSettlement(null)}
                className="text-xs text-text-tertiary hover:text-text-primary"
                aria-label={t('alphaVault.close')}
              >
                ✕
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-text-tertiary">{t('alphaVault.allocated')}</p>
                <p className="mt-0.5 font-mono text-text-primary">{formatCredits(settlement.allocated)}</p>
              </div>
              <div>
                <p className="text-text-tertiary">{t('alphaVault.settledPnl')}</p>
                <p className={`mt-0.5 font-mono ${settlement.pnl >= 0 ? 'text-up' : 'text-down'}`}>
                  {settlement.pnl >= 0 ? '+' : ''}{formatPrice(settlement.pnl)}
                </p>
              </div>
              <div>
                <p className="text-text-tertiary">{t('alphaVault.settledFee')}</p>
                <p className="mt-0.5 font-mono text-text-primary">{formatCredits(settlement.fee)}</p>
              </div>
              <div>
                <p className="text-text-tertiary">{t('alphaVault.settledReturned')}</p>
                <p className="mt-0.5 font-mono text-accent-primary">{formatCredits(settlement.returned)}</p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="mt-10 flex items-center justify-center gap-2 text-sm text-text-secondary">
            <Loader2 size={16} className="animate-spin" />
            {t('alphaVault.loading')}
          </div>
        ) : bot ? (
          /* ══ Bot aktif ══ */
          <div className="mt-6 rounded-xl border border-accent-primary/25 bg-accent-primary/[0.03] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-accent-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-up animate-pulse-soft motion-reduce:animate-none" />
                  {t('alphaVault.active')}
                </p>
                <h2 className="mt-2 text-xl font-semibold text-text-primary">
                  {t('alphaVault.strategies.' + bot.strategy + '.name')}
                </h2>
                <p className="mt-0.5 text-[11px] text-text-tertiary">
                  {bot.asset} · {t('alphaVault.started')}{' '}
                  {new Date(bot.start_time).toLocaleString(locale, {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {formatDuration(bot.start_time)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleStop}
                disabled={pending}
                className="flex items-center gap-2 rounded-md border border-down/40 bg-down/10 px-4 py-2.5 text-xs font-semibold text-down transition-colors hover:bg-down/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending && <Loader2 size={14} className="animate-spin" />}
                {pending ? t('alphaVault.stopping') : t('alphaVault.stop')}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className={rowClass}>
                <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('alphaVault.allocated')}
                </p>
                <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                  {formatCredits(bot.allocated_credits)}
                </p>
              </div>
              <div className={rowClass}>
                <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('alphaVault.entry')}
                </p>
                <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                  {formatPrice(bot.entry_price)}
                </p>
              </div>
              <div className={rowClass}>
                <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('alphaVault.live')}
                </p>
                <p className="mt-1 font-mono text-sm text-text-primary tabular-nums">
                  {displayPrice > 0 ? formatPrice(displayPrice) : '—'}
                </p>
              </div>
              <div className={rowClass}>
                <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('alphaVault.pnl')}
                </p>
                <p
                  className={`mt-1 flex items-center gap-1 font-mono text-sm tabular-nums ${
                    pnl >= 0 ? 'text-up' : 'text-down'
                  }`}
                >
                  {pnl >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  {pnl >= 0 ? '+' : ''}{formatPrice(pnl)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5">
              <span className="text-[11px] text-text-secondary">
                {t('alphaVault.pnl')} ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%)
              </span>
              <span className="text-[10px] text-text-tertiary">
                {t('alphaVault.estFee', { value: formatCredits(estFee) })}
              </span>
            </div>

            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down">
                {t('alphaVault.errors.' + error)}
              </p>
            )}
          </div>
        ) : (
          /* ══ Mula bot ══ */
          <>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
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
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-wider ${RISK_CLASS[item.risk]}`}>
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

            <form
              onSubmit={handleStart}
              className="mt-4 rounded-xl border border-white/10 bg-bg-panel/40 p-5"
            >
              <div className="flex items-center gap-2">
                <Lock size={15} strokeWidth={1.5} className="text-accent-primary" />
                <h2 className="text-sm font-semibold text-text-primary">
                  {t('alphaVault.start')}
                </h2>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                    {t('alphaVault.asset')}
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MARKETS.map((market) => (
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
                  <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                    {t('alphaVault.amount')}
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
                      className="w-full min-w-0 rounded-lg border border-white/10 bg-bg-base px-3 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-accent-primary/60"
                    />
                    <button
                      type="button"
                      onClick={() => setAmount(String(alphaBalance))}
                      className="shrink-0 rounded-lg border border-white/10 px-3 text-[11px] text-text-secondary hover:text-text-primary hover:bg-white/5 transition-colors"
                    >
                      {t('alphaVault.max')}
                    </button>
                  </div>
                </label>
              </div>

              <p className="mt-1.5 text-[11px] text-text-tertiary">
                {t('alphaVault.available')}: {formatCredits(alphaBalance)}{' '}
                {t('treasury.unit.credit')}
              </p>

              {alphaBalance <= 0 && (
                <p className="mt-2 rounded-lg border border-white/10 bg-bg-base px-3 py-2 text-[11px] text-text-tertiary">
                  {t('alphaVault.noBalance')}{' '}
                  <a href="/treasury" className="text-accent-primary hover:underline">
                    {t('treasury.title')}
                  </a>
                </p>
              )}

              {error && (
                <p role="alert" className="mt-3 rounded-lg border border-accent-down/30 bg-accent-down/10 px-3 py-2 text-[11px] text-accent-down">
                  {t('alphaVault.errors.' + error)}
                </p>
              )}

              <button
                type="submit"
                disabled={pending || alphaBalance <= 0}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending && <Loader2 size={15} className="animate-spin" />}
                {pending ? t('alphaVault.starting') : t('alphaVault.start')}
              </button>

              <p className="mt-3 text-[10px] leading-relaxed text-text-tertiary">
                {t('alphaVault.note')}
              </p>
            </form>
          </>
        )}
          </div>
        )}
      </main>
    </div>
  );
};

export default AlphaVaultPage;
