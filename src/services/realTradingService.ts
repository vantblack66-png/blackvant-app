/**
 * Servis Real Trading (Hybrid Model).
 *
 * Frontend hanya memegang kontrak UI. Bila `VITE_REAL_TRADING_API_URL`
 * dikonfigurasi, kelayakan dan sambungan exchange disemak melalui backend
 * trading yang selamat. Tanpanya, sambungan kekal dalam memori tab ini
 * (preview) — kunci API tidak pernah disimpan di localStorage.
 */

import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { createSubscriptionCheckout, createSubscriptionInvoice } from './paymentService';
import type { AssetSymbol } from '../types/market';
import type { BotStrategy } from '../hooks/useActiveBot';

export const REAL_TRADING_PRICE_USD = 19;
export const REAL_TRADE_FEE_CREDITS = 5;
export const REAL_TRADING_PLAN_ID = 'real-trading';

/**
 * Backend auto-trade production. Boleh ditindih dengan
 * `VITE_REAL_TRADING_API_URL` semasa build.
 */
const DEFAULT_PROD_REAL_TRADING_API_URL =
  'https://blackvant-autotrade.blackvant.workers.dev';

function realTradingApiUrl(): string {
  const configured = (import.meta.env.VITE_REAL_TRADING_API_URL ?? '').trim();
  if (configured) return configured.replace(/\/$/, '');
  return import.meta.env.PROD ? DEFAULT_PROD_REAL_TRADING_API_URL : '';
}

/** True apabila backend trading tersedia (production atau env override). */
export function hasRealTradingBackend(): boolean {
  return realTradingApiUrl().length > 0;
}

export type RealTradingErrorCode =
  | 'invalid_credentials'
  | 'withdraw_forbidden'
  | 'trade_required'
  | 'read_required'
  | 'transfer_forbidden'
  | 'not_connected'
  | 'backend_unavailable'
  | 'network'
  | 'unknown';

export interface RealTradingEntitlement {
  active: boolean;
  until: string | null;
  /** true apabila akses dibuka melalui `?preview=real` dalam mod dev */
  preview: boolean;
}

export interface ExchangeConnection {
  exchange: 'binance';
  apiKeyMasked: string;
  connectedAt: string;
  /** `preview` = tiada backend trading dikonfigurasi; `demo` = founder test mode */
  mode: 'live' | 'preview' | 'demo';
}

export interface RealTradePosition {
  strategy: BotStrategy;
  asset: AssetSymbol;
  allocated: number;
  entryPrice: number;
  startedAt: string;
  fee: number;
}

export interface RealTradeSettlement {
  allocated: number;
  pnl: number;
  fee: number;
  returned: number;
}

export interface AutoTradeStatus {
  hasAccess: boolean;
  subscriptionExpiresAt: string | null;
  keyConnected: boolean;
  keyHint: string | null;
  keyFingerprint: string | null;
  keyPermissions: Record<string, unknown> | null;
  alphaVault: number;
  creditsPerSignal: number;
  openPositions: number;
  /** Performance fee 30% yang belum dikutip (receivable). */
  unpaidFeeUsd: number;
  /** Dompet tunai USD yang platform pegang — sumber bayaran fee. */
  vantReserve: number;
  /** false apabila fee tertunggak: signal BUY baharu akan ditolak. */
  canOpenTrade: boolean;
  /** Tracker P&L Auto-Trade (USD). NON-WITHDRAWABLE, berasingan daripada affiliate. */
  autoTradeTrackerUsd: number;
  /** Wallet komisen Affiliate (USD) — bukan P&L Auto-Trade. */
  settlementVault: number;
  /** Realized P&L kumulatif (boleh negatif). */
  realizedPnlUsd: number;
  /** Paras tertinggi ekuiti; fee hanya dikenakan di atas paras ini. */
  highWaterMarkUsd: number;
}

export interface AutoTradePosition {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  allocatedCredits: number;
  entryPrice: number;
  quantity: number;
  entryFeeUsd: number;
  feeRate: number;
  openedAt: string;
}

export interface ClosePositionResult {
  grossPnlUsd: number;
  netPnlUsd: number;
  performanceFeeUsd: number;
  alreadyClosed: boolean;
  closedAt: string | null;
}

type Metadata = Record<string, unknown>;

function readMetadataDate(meta: Metadata | undefined, keys: string[]): string | null {
  if (!meta) return null;
  for (const key of keys) {
    const raw = meta[key];
    if (typeof raw === 'string') {
      const time = Date.parse(raw);
      if (Number.isFinite(time)) return new Date(time).toISOString();
    }
  }
  return null;
}

function readMetadataFlag(meta: Metadata | undefined, keys: string[]): boolean {
  if (!meta) return false;
  return keys.some((key) => meta[key] === true);
}

function isDevPreview(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('preview') === 'real';
}

/**
 * Kelayakan Real Trading dibaca daripada Supabase Auth metadata.
 * Backend pembayaran menulis `app_metadata.real_trading_until` selepas
 * pembayaran $19 disahkan (webhook NOWPayments).
 */
export function getRealTradingEntitlement(user: User | null): RealTradingEntitlement {
  if (isDevPreview()) return { active: true, until: null, preview: true };
  if (!user) return { active: false, until: null, preview: false };

  const sources = [user.app_metadata, user.user_metadata];
  const untilKeys = ['real_trading_until', 'premium_until', 'subscription_until'];
  const flagKeys = ['real_trading', 'premium', 'real_trading_active'];

  for (const meta of sources) {
    const until = readMetadataDate(meta, untilKeys);
    if (until) {
      return { active: Date.parse(until) > Date.now(), until, preview: false };
    }
    if (readMetadataFlag(meta, flagKeys)) {
      return { active: true, until: null, preview: false };
    }
    if (meta?.subscription_tier === REAL_TRADING_PLAN_ID) {
      return { active: true, until: null, preview: false };
    }
  }

  return { active: false, until: null, preview: false };
}

/** Pautan checkout: env override dahulu, kemudian invoice Worker. */
export async function getSubscriptionCheckoutUrl(
  userId: string | null,
): Promise<{ url?: string; error?: string }> {
  const override = import.meta.env.VITE_REAL_TRADING_CHECKOUT_URL;
  if (override) {
    try {
      const url = new URL(override, window.location.origin);
      url.searchParams.set('plan', REAL_TRADING_PLAN_ID);
      url.searchParams.set('price', String(REAL_TRADING_PRICE_USD));
      if (userId) url.searchParams.set('client_reference_id', userId);
      return { url: url.toString() };
    } catch {
      return { error: 'checkout_unavailable' };
    }
  }

  const checkout = await createSubscriptionCheckout();
  if (checkout.checkout_url) return { url: checkout.checkout_url };

  // Fallback semasa rollout: Worker lama masih menyokong invoice `premium`.
  const invoice = await createSubscriptionInvoice();
  if (invoice.invoice_url) return { url: invoice.invoice_url };
  return { error: checkout.error ?? invoice.error ?? 'checkout_unavailable' };
}

function isValidBinanceKey(value: string): boolean {
  return /^[A-Za-z0-9]{16,128}$/.test(value);
}

/** Demo key khas Founder — `DEMO-…` tidak pernah dihantar ke backend. */
export function isDemoApiKey(apiKey: string): boolean {
  return /^DEMO-/i.test(apiKey.trim());
}

export function maskApiKey(apiKey: string): string {
  const clean = apiKey.trim();
  if (clean.length <= 8) return '••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Status rasmi daripada RPC `get_auto_trade_status()` (Fasa 13).
 * Mengembalikan null jika migrasi/backend belum tersedia.
 */
export async function fetchAutoTradeStatus(): Promise<AutoTradeStatus | null> {
  if (!supabase) return null;

  const { data, error } = await supabase.rpc('get_auto_trade_status');
  if (error || !data) return null;

  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  if (!row) return null;

  const pick = (a: string, b: string): unknown => row[a] ?? row[b];
  const permissions = pick('out_key_permissions', 'key_permissions');

  return {
    hasAccess: Boolean(pick('out_has_access', 'has_access')),
    subscriptionExpiresAt:
      typeof pick('out_subscription_expires_at', 'subscription_expires_at') === 'string'
        ? String(pick('out_subscription_expires_at', 'subscription_expires_at'))
        : null,
    keyConnected: Boolean(pick('out_key_connected', 'key_connected')),
    keyHint: typeof pick('out_key_hint', 'key_hint') === 'string' ? String(pick('out_key_hint', 'key_hint')) : null,
    keyFingerprint:
      typeof pick('out_key_fingerprint', 'key_fingerprint') === 'string'
        ? String(pick('out_key_fingerprint', 'key_fingerprint'))
        : null,
    keyPermissions:
      permissions && typeof permissions === 'object' ? (permissions as Record<string, unknown>) : null,
    alphaVault: toNumber(pick('out_alpha_vault', 'alpha_vault')),
    creditsPerSignal: toNumber(pick('out_credits_per_signal', 'credits_per_signal')) || REAL_TRADE_FEE_CREDITS,
    openPositions: toNumber(pick('out_open_positions', 'open_positions')),
    unpaidFeeUsd: toNumber(pick('out_unpaid_fee_usd', 'unpaid_fee_usd')),
    vantReserve: toNumber(pick('out_vant_reserve', 'vant_reserve')),
    canOpenTrade: pick('out_can_open_trade', 'can_open_trade') !== false,
    settlementVault: toNumber(pick('out_settlement_vault', 'settlement_vault')),
    autoTradeTrackerUsd: toNumber(
      pick('out_auto_trade_tracker_usd', 'auto_trade_tracker_usd') ??
        pick('out_settlement_vault', 'settlement_vault'),
    ),
    realizedPnlUsd: toNumber(pick('out_realized_pnl_usd', 'realized_pnl_usd')),
    highWaterMarkUsd: toNumber(pick('out_high_water_mark_usd', 'high_water_mark_usd')),
  };
}

export interface AutoTradeFeePayment {
  paidUsd: number;
  vantReserve: number;
  unpaidFeeUsd: number;
}

/**
 * Bayar semua performance fee tertunggak dari VANT Reserve.
 * Tiada partial payment: jika baki tidak cukup, RPC menolak keseluruhan.
 */
export async function payAutoTradeFees(): Promise<{
  payment?: AutoTradeFeePayment;
  error?: 'insufficient_vant_reserve' | 'unknown';
}> {
  if (!supabase) return { error: 'unknown' };

  try {
    const { data, error } = await supabase.rpc('pay_auto_trade_fees');
    if (error) {
      return {
        error: `${error.message ?? ''}`.includes('insufficient_vant_reserve')
          ? 'insufficient_vant_reserve'
          : 'unknown',
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (!row) return { error: 'unknown' };

    return {
      payment: {
        paidUsd: toNumber(row.out_paid_usd),
        vantReserve: toNumber(row.out_vant_reserve),
        unpaidFeeUsd: toNumber(row.out_unpaid_fee_usd),
      },
    };
  } catch {
    return { error: 'unknown' };
  }
}

/** Posisi spot terbuka (RLS: hanya milik pengguna sendiri). */
export async function fetchOpenPositions(): Promise<AutoTradePosition[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('auto_trade_positions')
    .select('id, symbol, side, allocated_credits, entry_price, quantity, entry_fee_usd, fee_rate, opened_at')
    .eq('status', 'open')
    .order('opened_at', { ascending: false });

  if (error || !data) return [];

  return (data as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id ?? ''),
    symbol: String(row.symbol ?? ''),
    side: row.side === 'SELL' ? 'SELL' : 'BUY',
    allocatedCredits: toNumber(row.allocated_credits),
    entryPrice: toNumber(row.entry_price),
    quantity: toNumber(row.quantity),
    entryFeeUsd: toNumber(row.entry_fee_usd),
    feeRate: toNumber(row.fee_rate),
    openedAt: String(row.opened_at ?? ''),
  }));
}

async function authToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Tutup posisi melalui backend trading (jual di Binance + rekod RPC). */
export async function closePosition(
  positionId: string,
): Promise<{ settlement?: ClosePositionResult; error?: RealTradingErrorCode }> {
  const apiUrl = realTradingApiUrl();
  if (!apiUrl) return { error: 'backend_unavailable' };

  try {
    const token = await authToken();
    if (!token) return { error: 'unknown' };

    const res = await fetch(
      `${apiUrl.replace(/\/$/, '')}/positions/${encodeURIComponent(positionId)}/close`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: 'user_stop' }),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      settlement?: Record<string, unknown>;
      error?: string;
    };
    if (!res.ok) return { error: 'unknown' };

    const settlement = json.settlement ?? {};

    return {
      settlement: {
        grossPnlUsd: toNumber(settlement.grossPnlUsd),
        netPnlUsd: toNumber(settlement.netPnlUsd),
        performanceFeeUsd: toNumber(settlement.performanceFeeUsd),
        alreadyClosed: Boolean(settlement.alreadyClosed),
        closedAt: null,
      },
    };
  } catch {
    return { error: 'network' };
  }
}

/** Putuskan sambungan Binance melalui backend. */
export async function disconnectExchange(): Promise<RealTradingErrorCode | null> {
  const apiUrl = realTradingApiUrl();
  if (!apiUrl) return 'backend_unavailable';

  try {
    const token = await authToken();
    if (!token) return 'unknown';

    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/keys`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok ? null : 'unknown';
  } catch {
    return 'network';
  }
}

/**
 * Sambung exchange. Kunci dihantar ke backend jika tersedia; jika tidak,
 * sambungan preview dibuat dalam memori sahaja.
 */
export async function connectExchange(
  apiKey: string,
  secretKey: string,
): Promise<{ connection?: ExchangeConnection; error?: RealTradingErrorCode }> {
  const key = apiKey.trim();
  const secret = secretKey.trim();

  // Founder demo mode — simulate a secure connection without touching the backend.
  if (isDemoApiKey(key)) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return {
      connection: {
        exchange: 'binance',
        apiKeyMasked: maskApiKey(key),
        connectedAt: new Date().toISOString(),
        mode: 'demo',
      },
    };
  }

  if (!isValidBinanceKey(key) || !isValidBinanceKey(secret)) {
    return { error: 'invalid_credentials' };
  }

  const apiUrl = realTradingApiUrl();
  if (!apiUrl) {
    return {
      connection: {
        exchange: 'binance',
        apiKeyMasked: maskApiKey(key),
        connectedAt: new Date().toISOString(),
        mode: 'preview',
      },
    };
  }

  try {
    const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    const token = data.session?.access_token;
    if (!token) return { error: 'unknown' };

    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ apiKey: key, secret }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      key?: { hint?: string; fingerprint?: string };
      error?: string;
    };

    if (!res.ok) {
      const code = json.error;
      if (code === 'invalid_api_key_format' || code === 'api_key_invalid') {
        return { error: 'invalid_credentials' };
      }
      if (code === 'api_key_withdraw_forbidden') return { error: 'withdraw_forbidden' };
      if (code === 'api_key_trade_required') return { error: 'trade_required' };
      if (code === 'api_key_read_required') return { error: 'read_required' };
      if (code === 'api_key_transfer_forbidden') return { error: 'transfer_forbidden' };
      return { error: 'unknown' };
    }

    return {
      connection: {
        exchange: 'binance',
        apiKeyMasked: json.key?.hint ? `••••${json.key.hint}` : maskApiKey(key),
        connectedAt: new Date().toISOString(),
        mode: 'live',
      },
    };
  } catch {
    return { error: 'network' };
  }
}

export function settleRealTrade(
  position: RealTradePosition,
  exitPrice: number,
): RealTradeSettlement {
  const pnl =
    exitPrice > 0 && position.entryPrice > 0
      ? position.allocated * ((exitPrice - position.entryPrice) / position.entryPrice)
      : 0;
  return {
    allocated: position.allocated,
    pnl,
    fee: position.fee,
    returned: position.allocated + pnl - position.fee,
  };
}
