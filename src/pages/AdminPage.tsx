import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Database,
  History,
  Landmark,
  Loader2,
  LockKeyhole,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserX,
  Wallet,
} from 'lucide-react';
import { useAdminAccess } from '../hooks/useAdminAccess';
import { useSeo } from '../hooks/useSeo';
import { AuthScreen } from '../components/AuthScreen';
import LoadingScreen from '../components/LoadingScreen';
import { UserMenu } from '../components/UserMenu';
import {
  AdminApiError,
  addCredits,
  isHermesConfigured,
  searchUserByEmail,
} from '../services/adminService';
import type {
  AdminUser,
  AdminWalletKey,
} from '../services/adminService';
import {
  WithdrawalApiError,
  isWithdrawalApiConfigured,
  listWithdrawals,
  markWithdrawalPaid,
} from '../services/withdrawalService';
import type {
  WithdrawalRequest,
  WithdrawalStatus,
} from '../services/withdrawalService';
import { formatCredits, formatCurrency } from '../utils/format';

const WALLETS: ReadonlyArray<{
  key: AdminWalletKey;
  label: string;
  icon: React.ReactNode;
}> = [
  { key: 'vant_reserve', label: 'VANT Reserve', icon: <Wallet size={16} strokeWidth={1.5} /> },
  { key: 'core_node', label: 'Core Node', icon: <Coins size={16} strokeWidth={1.5} /> },
  { key: 'alpha_vault', label: 'Alpha Vault', icon: <TrendingUp size={16} strokeWidth={1.5} /> },
  { key: 'settlement_vault', label: 'Settlement Vault', icon: <Landmark size={16} strokeWidth={1.5} /> },
];

const WALLET_LABELS: Record<AdminWalletKey, string> = {
  vant_reserve: 'VANT Reserve',
  core_node: 'Core Node',
  alpha_vault: 'Alpha Vault',
  settlement_vault: 'Settlement Vault',
};

const QUICK_AMOUNTS = [5, 10, 25, 50, 100];
const DEMO_EMAILS = ['zara@blackvant.space', 'ali@blackvant.space', 'elena@northstar.capital'];

const LABEL_CLASS =
  'block text-[10px] font-medium uppercase tracking-[0.18em] text-text-secondary';

function formatJoined(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/* -------------------------------------------------------------------------- */
/* Access screens                                                              */
/* -------------------------------------------------------------------------- */

function AccessDenied({ disabled }: { disabled: boolean }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg-base px-5 text-text-primary">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-accent-primary/5 blur-[120px]"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-8 text-center shadow-2xl shadow-black/40">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
          <LockKeyhole size={24} strokeWidth={1.5} />
        </div>

        <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.3em] text-accent-primary">
          Restricted Area
        </p>
        <h1 className="mt-2 font-display text-2xl text-text-primary">
          {disabled ? 'Admin unavailable' : 'Admin access only'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          {disabled
            ? 'Authentication is not configured in this build. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable protected routes.'
            : 'This console is reserved for accounts with the admin role. Your current session is authenticated, but it does not have founder access.'}
        </p>

        <a
          href={disabled ? '/' : '/app'}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-accent-primary px-5 text-sm font-semibold text-ink transition-colors hover:bg-accent-hover"
        >
          {disabled ? 'Back to home' : 'Return to dashboard'}
        </a>

        {!disabled && (
          <p className="mt-4 text-[11px] text-text-tertiary">
            If you believe this is a mistake, contact the founder to review your role.
          </p>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Withdrawals                                                                 */
/* -------------------------------------------------------------------------- */

type AdminTab = 'members' | 'withdrawals';
type WithdrawalFilter = 'pending' | 'paid' | 'all';

const STATUS_META: Record<
  WithdrawalStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  pending: {
    label: 'Pending',
    className: 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary',
    icon: <Clock size={11} />,
  },
  paid: {
    label: 'Paid',
    className: 'border-up/30 bg-up/10 text-up',
    icon: <CheckCircle2 size={11} />,
  },
  rejected: {
    label: 'Rejected',
    className: 'border-down/30 bg-down/10 text-down',
    icon: <AlertCircle size={11} />,
  },
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function withdrawError(error: unknown, action: 'load' | 'mark'): string {
  if (error instanceof WithdrawalApiError) {
    if (error.status === 401) return 'Session expired. Sign in again to continue.';
    if (error.status === 403) return 'Admin access only.';
    if (error.code === 'withdrawal_not_found') {
      return 'Request not found. Refresh the queue.';
    }
    if (error.code === 'invalid_status' || error.code === 'already_processed') {
      return 'This request can no longer be marked as paid. Refresh the queue.';
    }
    return error.message;
  }
  if (error instanceof TypeError) {
    return action === 'mark'
      ? 'Connection interrupted. The payout may already be marked — refresh before retrying.'
      : 'Could not reach the withdrawal service. Try again.';
  }
  return action === 'mark' ? 'Could not mark the payout as paid.' : 'Could not load withdrawals.';
}

const AdminTabs: React.FC<{
  active: AdminTab;
  onChange: (tab: AdminTab) => void;
}> = ({ active, onChange }) => {
  const tabs: ReadonlyArray<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'members', label: 'Member Search', icon: <Search size={14} /> },
    { id: 'withdrawals', label: 'Withdrawals', icon: <Landmark size={14} /> },
  ];

  return (
    <div
      role="tablist"
      aria-label="Admin sections"
      className="mt-7 flex flex-wrap gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-1.5"
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={
              'inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors sm:flex-none ' +
              (selected
                ? 'bg-accent-primary text-ink'
                : 'text-text-secondary hover:bg-white/[0.04] hover:text-text-primary')
            }
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

const WithdrawalsPanel: React.FC = () => {
  const [items, setItems] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<WithdrawalFilter>('pending');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listWithdrawals());
    } catch (caught) {
      setError(withdrawError(caught, 'load'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkPaid = async (id: string) => {
    if (payingId) return;
    setPayingId(id);
    setError(null);

    try {
      const updated = await markWithdrawalPaid(id);
      setItems((current) => current.map((row) => (row.id === id ? updated : row)));
      setConfirmId(null);
    } catch (caught) {
      setError(withdrawError(caught, 'mark'));
    } finally {
      setPayingId(null);
    }
  };

  const pendingRows = items.filter((row) => row.status === 'pending');
  const paidRows = items.filter((row) => row.status === 'paid');
  const pendingTotal = pendingRows.reduce((total, row) => total + row.amount, 0);
  const paidTotal = paidRows.reduce((total, row) => total + row.amount, 0);

  const filtered = items.filter((row) => filter === 'all' || row.status === filter);

  const filters: ReadonlyArray<{ id: WithdrawalFilter; label: string; count: number }> = [
    { id: 'pending', label: 'Pending', count: pendingRows.length },
    { id: 'paid', label: 'Paid', count: paidRows.length },
    { id: 'all', label: 'All', count: items.length },
  ];

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-accent-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse-soft" />
            Settlement Vault · Payouts
          </p>
          <h2 className="mt-2 font-display text-2xl text-text-primary">Withdrawal Requests</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-text-secondary">
            Affiliate commission cash-outs waiting for payout. Mark a request as paid only
            after the USDT, USDC or bank transfer is confirmed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] ' +
              (isWithdrawalApiConfigured
                ? 'border-up/30 bg-up/10 text-up'
                : 'border-accent-primary/25 bg-accent-primary/[0.07] text-accent-primary')
            }
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-soft" />
            {isWithdrawalApiConfigured ? 'Hermes live' : 'Mock data'}
          </span>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] font-medium text-text-secondary transition-colors hover:border-accent-primary/30 hover:text-accent-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-accent-primary/25 bg-accent-primary/[0.05] p-4">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-text-secondary">
            <Clock size={13} className="text-accent-primary" />
            Pending requests
          </div>
          <p className="mt-2 font-mono text-2xl tabular-nums text-text-primary">
            {pendingRows.length}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-text-secondary">
            <Coins size={13} className="text-accent-primary" />
            Pending payout
          </div>
          <p className="mt-2 font-mono text-2xl tabular-nums text-accent-primary">
            {formatCurrency(pendingTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-text-secondary">
            <CheckCircle2 size={13} className="text-up" />
            Paid out
          </div>
          <p className="mt-2 font-mono text-2xl tabular-nums text-text-primary">
            {formatCurrency(paidTotal)}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((item) => {
            const selected = item.id === filter;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors ' +
                  (selected
                    ? 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary'
                    : 'border-white/10 text-text-secondary hover:border-white/20 hover:text-text-primary')
                }
              >
                {item.label}
                <span className="font-mono text-[10px] text-text-tertiary">{item.count}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[10px] uppercase tracking-[0.16em] text-text-tertiary">
          {filtered.length} shown
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
        >
          <AlertCircle size={14} className="mt-px shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-8 text-sm text-text-secondary">
          <Loader2 size={18} className="animate-spin text-accent-primary" />
          Loading withdrawal requests…
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-text-tertiary">
            <Landmark size={20} strokeWidth={1.5} />
          </div>
          <h3 className="mt-4 font-display text-lg text-text-primary">
            {filter === 'pending' ? 'No pending withdrawals' : 'Nothing here yet'}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
            {filter === 'pending'
              ? 'Every affiliate payout has been processed. New requests will appear here automatically.'
              : 'Withdrawal requests will appear here once members cash out their affiliate commissions.'}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {filtered.map((item) => {
            const status = STATUS_META[item.status];
            const confirming = confirmId === item.id;
            const paying = payingId === item.id;

            return (
              <li key={item.id} className="rounded-xl border border-white/10 bg-bg-panel p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                      <Coins size={16} strokeWidth={1.6} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <p className="font-mono text-lg tabular-nums text-accent-primary">
                          {formatCurrency(item.amount)}
                        </p>
                        <span className="rounded-md border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-text-secondary">
                          {item.method}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-secondary">
                        {item.displayName
                          ? `${item.displayName} · ${item.userEmail ?? item.userId ?? ''}`
                          : item.userEmail ?? item.userId ?? 'Unknown member'}
                      </p>

                      {item.method === 'BANK' && item.bankDetails ? (
                        <div className="mt-1 space-y-0.5 text-[10px] leading-relaxed text-text-tertiary">
                          <p>
                            {item.bankDetails.bankName} · {item.bankDetails.accountName}
                          </p>
                          <p className="break-all font-mono text-text-secondary">
                            {item.bankDetails.accountNumber}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-1 break-all font-mono text-[10px] leading-relaxed text-text-tertiary">
                          {item.address}
                        </p>
                      )}

                      <p className="mt-1 text-[10px] text-text-tertiary">
                        Requested {formatDateTime(item.createdAt)}
                        {item.paidAt ? ` · Paid ${formatDateTime(item.paidAt)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <span
                      className={
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] ' +
                        status.className
                      }
                    >
                      {status.icon}
                      {status.label}
                    </span>

                    {item.status === 'pending' &&
                      (confirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleMarkPaid(item.id)}
                            disabled={paying}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-up px-3 py-2 text-[11px] font-semibold text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {paying ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={12} />
                            )}
                            {paying ? 'Marking…' : 'Confirm paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            disabled={paying}
                            className="rounded-lg border border-white/10 px-2.5 py-2 text-[11px] text-text-secondary transition-colors hover:text-text-primary disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmId(item.id);
                            setError(null);
                          }}
                          className="rounded-lg border border-up/30 bg-up/10 px-3 py-2 text-[11px] font-semibold text-up transition-colors hover:bg-up/15"
                        >
                          Mark as Paid
                        </button>
                      ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* Console                                                                     */
/* -------------------------------------------------------------------------- */

const AdminConsole: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTab>('members');

  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminUser | null>(null);

  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const searchSeq = useRef(0);

  const resetAdjustment = () => {
    setAmount('');
    setReason('');
    setFormError(null);
    setSuccess(null);
  };

  const runSearch = async (emailOverride?: string) => {
    const email = (emailOverride ?? query).trim();
    if (!email) {
      setSearchError('Enter an email address to search.');
      return;
    }

    const seq = ++searchSeq.current;
    setQuery(email);
    setSearched(true);
    setSearching(true);
    setSearchError(null);
    setSelected(null);
    resetAdjustment();

    try {
      const user = await searchUserByEmail(email);
      if (seq !== searchSeq.current) return;
      setSelected(user);
    } catch (error) {
      if (seq !== searchSeq.current) return;

      if (error instanceof AdminApiError) {
        if (error.status === 403) {
          setSearchError('Admin access only.');
        } else if (error.status === 401) {
          setSearchError('Session expired. Sign in again to continue.');
        } else {
          setSearchError(error.message);
        }
      } else {
        setSearchError('Search failed. Please try again.');
      }
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  };

  const handleQueryChange = (value: string) => {
    searchSeq.current += 1;
    setQuery(value);
    setSearched(false);
    setSearching(false);
    setSearchError(null);
    setSelected(null);
    resetAdjustment();
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch();
  };

  const handleAddCredits = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || submitting) return;

    const parsed = Number(amount);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setFormError('Enter a whole credit amount greater than zero.');
      return;
    }
    if (parsed > 1_000_000) {
      setFormError('Single adjustments are capped at 1,000,000 credits.');
      return;
    }
    if (reason.trim().length < 3) {
      setFormError('Add a short reason so the adjustment can be audited.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setSuccess(null);

    try {
      const result = await addCredits({
        userId: selected.id,
        amount: parsed,
        reason: reason.trim(),
      });

      setSelected(result.user);
      setSuccess(`${formatCurrency(parsed)} added to VANT Reserve.`);
      setAmount('');
      setReason('');
    } catch (error) {
      if (error instanceof TypeError) {
        setFormError(
          'Connection interrupted. The adjustment may already have been applied — refresh and verify the balance before retrying.',
        );
      } else if (error instanceof AdminApiError) {
        if (error.status === 401) {
          setFormError('Session expired. Sign in again before retrying.');
        } else if (error.status === 403) {
          setFormError('Admin access only. Your session does not have founder access.');
        } else if (error.status === 404) {
          setFormError('Member not found. Search for the member again.');
        } else if (error.status === 422) {
          setFormError(error.message);
        } else {
          setFormError(`${error.message} Refresh and verify the balance before retrying.`);
        }
      } else {
        setFormError(error instanceof Error ? error.message : 'Failed to add credits.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const totalCredits = selected
    ? selected.balances.core_node + selected.balances.alpha_vault
    : 0;

  const parsedAmount = Number(amount);
  const projectedBalance =
    selected &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    Math.round(parsedAmount * 100) / 100 === parsedAmount
      ? selected.balances.vant_reserve + parsedAmount
      : null;

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* Vantablack + gold atmosphere */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[720px] overflow-hidden">
        <div className="absolute -top-56 left-1/2 h-[620px] w-[900px] -translate-x-1/2 rounded-full bg-accent-primary/5 blur-[130px]" />
        <div className="absolute right-0 top-72 h-[360px] w-[360px] rounded-full bg-accent-primary/[0.03] blur-[100px]" />
      </div>

      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-white/10 bg-bg-base/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <a
              href="/app"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-text-secondary transition-colors hover:border-accent-primary/40 hover:text-accent-primary"
              aria-label="Back to trading dashboard"
            >
              <ArrowLeft size={15} strokeWidth={1.5} />
            </a>
            <span className="h-5 w-px bg-white/10" aria-hidden="true" />
            <a href="/" className="flex shrink-0 items-center gap-2" aria-label="BlackVant">
              <img
                src="/branding/logo-mark-160.webp"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <span className="hidden font-display text-[11px] leading-none tracking-[0.18em] sm:inline">
                <span className="text-text-primary">BLACK</span>
                <span className="text-gold-500">VANT</span>
              </span>
            </a>
            <span className="hidden rounded-md border border-accent-primary/20 bg-accent-primary/5 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-accent-primary sm:inline">
              Founder
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-text-tertiary md:flex">
              <ShieldCheck size={13} className="text-accent-primary" />
              Admin
            </span>
            <UserMenu />
          </div>
        </div>
        <div className="h-px bg-gradient-to-r from-transparent via-accent-primary/40 to-transparent" />
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-accent-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse-soft" />
              Founder Control · Secure
            </p>
            <h1 className="mt-3 font-display text-3xl leading-tight text-text-primary sm:text-4xl">
              Admin <span className="text-accent-primary">Console</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
              Search members by email, inspect balances, and add credits to VANT Reserve.
              from a single auditable surface.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-text-secondary">
              <ShieldCheck size={12} className="text-accent-primary" />
              Admin only
            </span>
            <span
              className={
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] ' +
                (isHermesConfigured
                  ? 'border-up/30 bg-up/10 text-up'
                  : 'border-accent-primary/25 bg-accent-primary/[0.07] text-accent-primary')
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-soft" />
              {isHermesConfigured ? 'Hermes live' : 'Mock data'}
            </span>
          </div>
        </div>

        <AdminTabs active={activeTab} onChange={setActiveTab} />

        {activeTab === 'members' && (
          <>
        {/* Search */}
        <section className="mt-7 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-4 shadow-2xl shadow-black/20 sm:p-5">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary"
              />
              <input
                type="text"
                inputMode="email"
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                aria-label="Search user by email"
                placeholder="Search member by email…"
                autoComplete="off"
                spellCheck={false}
                className="h-12 w-full rounded-xl border border-white/10 bg-black/40 pl-11 pr-4 text-sm text-text-primary placeholder:text-text-tertiary transition-colors focus:border-accent-primary/60 focus:outline-none focus:ring-2 focus:ring-accent-primary/10"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-accent-primary px-6 text-sm font-semibold text-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {searching ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Search size={16} strokeWidth={2} />
              )}
              {searching ? 'Searching…' : 'Search'}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-text-tertiary">
            <span>Search by email.</span>
            {!isHermesConfigured && (
              <>
                <span className="text-white/20">•</span>
                <span className="uppercase tracking-[0.14em] text-[10px]">Demo</span>
                {DEMO_EMAILS.map((email) => (
                  <button
                    key={email}
                    type="button"
                    disabled={searching}
                    onClick={() => void runSearch(email)}
                    className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-text-secondary transition-colors hover:border-accent-primary/30 hover:text-accent-primary disabled:opacity-40"
                  >
                    {email}
                  </button>
                ))}
              </>
            )}
          </div>

          {searchError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
            >
              <AlertCircle size={14} className="mt-px shrink-0" />
              <span>{searchError}</span>
            </div>
          )}
        </section>

        {searching && (
          <section className="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-7 text-sm text-text-secondary">
            <Loader2 size={18} className="animate-spin text-accent-primary" />
            Searching member directory…
          </section>
        )}

        {!searching && searched && !selected && !searchError && (
          <section className="mt-6 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-text-tertiary">
              <UserX size={20} strokeWidth={1.5} />
            </div>
            <h2 className="mt-4 font-display text-lg text-text-primary">No member found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
              No account matches <span className="font-mono text-text-primary">{query}</span>.
              Check the spelling{isHermesConfigured ? '' : ' or try one of the demo accounts above'}.
            </p>
          </section>
        )}

        {!searching && !searched && (
          <section className="mt-6 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent p-6 sm:p-8">
              <div className="absolute -right-14 -top-14 h-44 w-44 rounded-full bg-accent-primary/5 blur-3xl" />
              <Crown size={26} strokeWidth={1.25} className="relative text-accent-primary" />
              <h2 className="relative mt-4 font-display text-xl text-text-primary">
                Founder tools, one search away.
              </h2>
              <p className="relative mt-2 max-w-lg text-sm leading-relaxed text-text-secondary">
                Pull up any member profile to see their VANT Reserve, Core Node, Alpha Vault
                and Settlement Vault balances, then issue a VANT Reserve credit adjustment
                with a clear audit reason.
              </p>
              <div className="relative mt-5 grid gap-2 sm:grid-cols-3">
                {[
                  { icon: <Search size={14} />, label: 'Search by email' },
                  { icon: <Wallet size={14} />, label: 'Inspect balances' },
                  { icon: <Plus size={14} />, label: 'Issue credits' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[11px] text-text-secondary"
                  >
                    <span className="text-accent-primary">{item.icon}</span>
                    {item.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-text-tertiary">
                Data source
              </p>
              <div className="mt-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                  <Database size={17} strokeWidth={1.5} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    {isHermesConfigured ? 'Hermes API' : 'Local mock store'}
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    {isHermesConfigured ? 'Live admin endpoints' : 'Seeded demo accounts'}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-text-secondary">
                {isHermesConfigured
                  ? 'Requests are sent to the configured Hermes admin API with your Supabase session token.'
                  : 'Hermes is not configured yet, so searches and credit adjustments run against in-memory mock data. Set VITE_HERMES_API_URL when the backend is ready.'}
              </p>
              <div className="mt-5 flex items-center gap-2 border-t border-white/5 pt-4 text-[10px] uppercase tracking-[0.14em] text-text-tertiary">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse-soft" />
                {isHermesConfigured ? 'Connected' : 'No backend required'}
              </div>
            </div>
          </section>
        )}

        {!searching && selected && (
          <>
            <div className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
              {/* Profile */}
              <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <div className="absolute inset-0 rounded-full bg-accent-primary/25 blur-lg" />
                      <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-accent-primary/40 bg-gradient-to-br from-accent-primary/20 to-transparent font-display text-xl font-semibold text-accent-primary">
                        {(selected.displayName?.charAt(0) || selected.email.charAt(0) || '?').toUpperCase()}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg text-text-primary">
                        {selected.displayName ?? 'Unnamed member'}
                      </p>
                      <p className="truncate text-sm text-text-secondary">{selected.email}</p>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-text-tertiary">
                        ID {selected.id.slice(0, 12)} · Joined {formatJoined(selected.createdAt)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] ' +
                      (selected.role === 'admin'
                        ? 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary'
                        : 'border-white/10 bg-white/[0.03] text-text-secondary')
                    }
                  >
                    {selected.role === 'admin' ? (
                      <Crown size={11} />
                    ) : (
                      <ShieldCheck size={11} />
                    )}
                    {selected.role}
                  </span>
                </div>

                <div className="my-5 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  {WALLETS.map((item) => {
                    const isPrimary = item.key === 'vant_reserve';
                    const isSettlement = item.key === 'settlement_vault';
                    const isUsd = isPrimary || isSettlement;
                    return (
                      <div
                        key={item.key}
                        className={
                          'rounded-xl border p-3.5 ' +
                          (isPrimary
                            ? 'border-accent-primary/25 bg-accent-primary/[0.06]'
                            : 'border-white/10 bg-black/20')
                        }
                      >
                        <div className="flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.14em] text-text-secondary">
                          <span className={isPrimary ? 'text-accent-primary' : 'text-text-tertiary'}>
                            {item.icon}
                          </span>
                          {item.label}
                        </div>
                        <p
                          className={
                            'mt-2.5 font-mono text-xl tabular-nums ' +
                            (isPrimary ? 'text-accent-primary' : 'text-text-primary')
                          }
                        >
                          {isUsd
                            ? formatCurrency(selected.balances[item.key])
                            : formatCredits(selected.balances[item.key], 'en')}
                        </p>
                        <p className="mt-0.5 text-[10px] text-text-tertiary">
                          {isUsd ? 'USD available' : 'credits available'}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent-primary/15 bg-accent-primary/[0.04] px-3.5 py-2.5">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-text-secondary">
                    Total credit exposure
                  </span>
                  <span className="font-mono text-sm tabular-nums text-accent-primary">
                    {formatCredits(totalCredits, 'en')}
                    <span className="ml-1 text-[10px] text-text-tertiary">credits</span>
                  </span>
                </div>
              </section>

              {/* Add credits */}
              <section className="rounded-2xl border border-accent-primary/25 bg-gradient-to-b from-accent-primary/[0.07] via-white/[0.02] to-transparent p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent-primary">
                      Adjustment
                    </p>
                    <h2 className="mt-1 font-display text-lg text-text-primary">Add VANT Reserve</h2>
                    <p className="mt-1 text-xs text-text-secondary">
                      Add USD to VANT Reserve only.
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                    <Plus size={17} strokeWidth={2} />
                  </span>
                </div>

                <form onSubmit={handleAddCredits} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="admin-credit-amount" className={LABEL_CLASS}>
                      Amount (USD)
                    </label>
                    <div className="relative mt-1.5">
                      <Coins
                        size={15}
                        strokeWidth={1.5}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-tertiary"
                      />
                      <input
                        id="admin-credit-amount"
                        name="amount"
                        type="number"
                        inputMode="numeric"
                        min={0.01}
                        step={0.01}
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        placeholder="10.00"
                        className="h-11 w-full rounded-xl border border-white/10 bg-black/40 pl-10 pr-16 font-mono text-sm text-text-primary placeholder:text-text-tertiary transition-colors focus:border-accent-primary/60 focus:outline-none focus:ring-2 focus:ring-accent-primary/10"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] uppercase tracking-[0.14em] text-text-tertiary">
                        USD
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {QUICK_AMOUNTS.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setAmount(String(value))}
                          className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] text-text-secondary transition-colors hover:border-accent-primary/30 hover:text-accent-primary"
                        >
                          +{value.toLocaleString('en-US')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={LABEL_CLASS}>Destination wallet</span>
                    <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-accent-primary/25 bg-accent-primary/[0.06] px-3.5 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                          <Wallet size={14} strokeWidth={1.7} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-text-primary">
                            {WALLET_LABELS.vant_reserve}
                          </p>
                          <p className="text-[10px] text-text-tertiary">
                            Only supported destination
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-text-tertiary">
                        <LockKeyhole size={9} />
                        Locked
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-text-tertiary">
                      Core Node, Alpha Vault and Settlement Vault adjustments require a
                      separate endpoint.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="admin-credit-reason" className={LABEL_CLASS}>
                      Reason / Note
                    </label>
                    <textarea
                      id="admin-credit-reason"
                      name="reason"
                      rows={3}
                      maxLength={500}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="e.g. Private round allocation"
                      className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-black/40 px-3.5 py-3 text-sm text-text-primary placeholder:text-text-tertiary transition-colors focus:border-accent-primary/60 focus:outline-none focus:ring-2 focus:ring-accent-primary/10"
                    />
                    <div className="mt-1 flex items-center justify-between text-[10px] text-text-tertiary">
                      <span>Required · helps keep the ledger auditable</span>
                      <span className="font-mono">{reason.length}/500</span>
                    </div>
                  </div>

                  {projectedBalance !== null && (
                    <div className="flex items-center justify-between rounded-lg border border-white/5 bg-black/20 px-3 py-2 text-[11px]">
                      <span className="text-text-secondary">
                        Projected {WALLET_LABELS.vant_reserve} balance
                      </span>
                      <span className="font-mono text-accent-primary">
                        {formatCurrency(projectedBalance)}
                      </span>
                    </div>
                  )}

                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-down/30 bg-down/10 px-3 py-2 text-[11px] text-down"
                    >
                      <AlertCircle size={14} className="mt-px shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {success && (
                    <div
                      role="status"
                      className="flex items-start gap-2 rounded-lg border border-up/30 bg-up/10 px-3 py-2 text-[11px] text-up"
                    >
                      <CheckCircle2 size={14} className="mt-px shrink-0" />
                      <span>{success}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent-primary text-sm font-semibold text-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Plus size={16} strokeWidth={2.5} />
                    )}
                    {submitting ? 'Adding credits…' : 'Add Credits'}
                  </button>
                  <p className="text-center text-[10px] leading-relaxed text-text-tertiary">
                    Logged for review. No automatic retry — if the request times out,
                    refresh and verify the balance before submitting again.
                  </p>
                </form>
              </section>
            </div>

            {/* Ledger — endpoint belum disediakan oleh Hermes */}
            <section className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-bg-panel">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-accent-primary">
                    <History size={16} strokeWidth={1.5} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm text-text-primary">Recent Transactions</h2>
                    <p className="text-[11px] text-text-secondary">
                      {selected.email} · ledger history
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[9px] uppercase tracking-[0.18em] text-text-tertiary">
                  Awaiting API
                </span>
              </div>

              <div className="px-5 py-10 text-center">
                <p className="text-sm text-text-secondary">
                  Transaction history isn’t available yet.
                </p>
                <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-text-tertiary">
                  The ledger endpoint is not part of the current admin API. Credit
                  adjustments are still recorded server-side and reflected in the
                  balance above.
                </p>
              </div>
            </section>
          </>
        )}
          </>
        )}

        {activeTab === 'withdrawals' && <WithdrawalsPanel />}
      </main>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Route page                                                                  */
/* -------------------------------------------------------------------------- */

export const AdminPage: React.FC = () => {
  const access = useAdminAccess();

  useSeo({
    title: 'BlackVant — Founder Console',
    description: 'Protected founder administration console for BlackVant members and credits.',
    path: '/admin',
    noindex: true,
  });

  if (access === 'loading') return <LoadingScreen />;
  if (access === 'unauthenticated') return <AuthScreen />;
  if (access === 'disabled') return <AccessDenied disabled />;
  if (access === 'denied') return <AccessDenied disabled={false} />;

  return <AdminConsole />;
};
