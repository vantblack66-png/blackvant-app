/**
 * Admin service — sumber data untuk Founder Console (/admin).
 *
 * Jika `VITE_HERMES_API_URL` diset, panggilan pergi ke API Hermes.
 * Dalam build production, fallback kepada `/api` (Pages Functions same-origin).
 * Dalam dev tanpa env, service menggunakan data mock dalam memori.
 *
 * Kontrak: lihat `API_CONTRACT.md`.
 */

import { supabase } from '../lib/supabase';

export type AdminWalletKey =
  | 'vant_reserve'
  | 'core_node'
  | 'alpha_vault'
  | 'settlement_vault';

export type AdminTransactionStatus = 'completed' | 'pending' | 'failed';

export interface AdminBalances {
  vant_reserve: number;
  core_node: number;
  alpha_vault: number;
  settlement_vault: number;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  createdAt: string;
  balances: AdminBalances;
}

export interface AdminTransaction {
  id: string;
  userId: string;
  wallet: AdminWalletKey;
  amount: number;
  type: string;
  reason: string;
  status: AdminTransactionStatus;
  createdAt: string;
}

export interface AddCreditsInput {
  userId: string;
  amount: number;
  reason: string;
}

export interface AddCreditsResult {
  user: AdminUser;
  transaction: AdminTransaction;
}

export interface AdminTransactionsResult {
  userId: string;
  count: number;
  transactions: AdminTransaction[];
}

/** Ralat API dengan kod HTTP + kod ralat stabil daripada kontrak. */
export class AdminApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

const CONFIGURED_BASE_URL =
  import.meta.env.VITE_HERMES_API_URL?.trim().replace(/\/+$/, '') ?? '';

/**
 * Production: guna `/api` same-origin supaya tiada isu CORS dan env tidak wajib.
 * Dev: kekal mock sehingga `VITE_HERMES_API_URL` diset.
 */
const HERMES_BASE_URL =
  CONFIGURED_BASE_URL || (import.meta.env.PROD ? '/api' : '');

/** True jika API Hermes akan dipanggil (bukan mock). */
export const isHermesConfigured = HERMES_BASE_URL.length > 0;

/* -------------------------------------------------------------------------- */
/* Hermes adapter                                                              */
/* -------------------------------------------------------------------------- */

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${HERMES_BASE_URL}${path}`, { ...init, headers });

  if (!response.ok) {
    let code: string | undefined;
    let message = `Hermes request failed (${response.status})`;

    try {
      const body = (await response.json()) as { error?: string; message?: string };
      if (typeof body.error === 'string') code = body.error;
      if (typeof body.message === 'string' && body.message.trim()) {
        message = body.message;
      }
    } catch {
      // Respons bukan JSON — kekalkan mesej generik.
    }

    throw new AdminApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

async function hermesSearchUser(email: string): Promise<AdminUser | null> {
  type SearchResponse =
    | AdminUser
    | AdminUser[]
    | { user?: AdminUser | null; users?: AdminUser[] };

  try {
    const data = await request<SearchResponse>(
      `/admin/users?email=${encodeURIComponent(email)}`,
    );

    if (Array.isArray(data)) return data[0] ?? null;
    if ('email' in data) return data;
    if ('users' in data) return data.users?.[0] ?? null;
    return data.user ?? null;
  } catch (error) {
    // Kontrak: 404 user_not_found bermaksud carian sah, tiada padanan.
    if (error instanceof AdminApiError && error.status === 404) return null;
    throw error;
  }
}

async function hermesAddCredits(input: AddCreditsInput): Promise<AddCreditsResult> {
  // Tiada medan `wallet`: endpoint hanya menyokong `vant_reserve`.
  return request<AddCreditsResult>('/admin/add-credits', {
    method: 'POST',
    body: JSON.stringify({
      userId: input.userId,
      amount: input.amount,
      reason: input.reason,
    }),
  });
}

async function hermesListUserTransactions(userId: string): Promise<AdminTransactionsResult> {
  return request<AdminTransactionsResult>(
    `/admin/users/${encodeURIComponent(userId)}/transactions`,
  );
}

/* -------------------------------------------------------------------------- */
/* Mock data — digunakan hanya dalam dev tanpa VITE_HERMES_API_URL             */
/* -------------------------------------------------------------------------- */

const now = Date.now();
const daysAgo = (days: number): string => new Date(now - days * 86_400_000).toISOString();

const mockUsers: AdminUser[] = [
  {
    id: 'usr_zara_01',
    email: 'zara@blackvant.space',
    displayName: 'Zara Vance',
    role: 'admin',
    createdAt: daysAgo(67),
    balances: {
      vant_reserve: 12_400,
      core_node: 860,
      alpha_vault: 3_200,
      settlement_vault: 0,
    },
  },
  {
    id: 'usr_ali_02',
    email: 'ali@blackvant.space',
    displayName: 'Ali Rahman',
    role: 'user',
    createdAt: daysAgo(42),
    balances: {
      vant_reserve: 4_200,
      core_node: 175,
      alpha_vault: 900,
      settlement_vault: 0,
    },
  },
  {
    id: 'usr_elena_03',
    email: 'elena@northstar.capital',
    displayName: 'Elena Park',
    role: 'user',
    createdAt: daysAgo(21),
    balances: {
      vant_reserve: 18_400,
      core_node: 2_450,
      alpha_vault: 12_500,
      settlement_vault: 0,
    },
  },
  {
    id: 'usr_trader_04',
    email: 'trader@blackvant.space',
    displayName: 'Daniel Osei',
    role: 'user',
    createdAt: daysAgo(9),
    balances: {
      vant_reserve: 750,
      core_node: 120,
      alpha_vault: 0,
      settlement_vault: 0,
    },
  },
];

let mockTxSeq = 100;

/** Lengahkan sedikit supaya loading state dapat dilihat seperti API sebenar. */
function mockDelay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 320));
}

function cloneUser(user: AdminUser): AdminUser {
  return { ...user, balances: { ...user.balances } };
}

async function mockSearchUser(email: string): Promise<AdminUser | null> {
  await mockDelay();
  const needle = email.trim().toLowerCase();
  if (!needle) return null;

  const match =
    mockUsers.find((user) => user.email.toLowerCase() === needle) ??
    mockUsers.find((user) => user.email.toLowerCase().includes(needle));

  return match ? cloneUser(match) : null;
}

async function mockAddCredits(input: AddCreditsInput): Promise<AddCreditsResult> {
  await mockDelay();

  const user = mockUsers.find((row) => row.id === input.userId);
  if (!user) throw new Error('User not found.');

  user.balances.vant_reserve += input.amount;

  mockTxSeq += 1;
  const transaction: AdminTransaction = {
    id: `txn_mock_${mockTxSeq}`,
    userId: user.id,
    wallet: 'vant_reserve',
    amount: input.amount,
    type: 'adjustment',
    reason: input.reason,
    status: 'completed',
    createdAt: new Date().toISOString(),
  };

  return { user: cloneUser(user), transaction: { ...transaction } };
}

async function mockListUserTransactions(userId: string): Promise<AdminTransactionsResult> {
  await mockDelay();
  return { userId, count: 0, transactions: [] };
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                  */
/* -------------------------------------------------------------------------- */

export async function searchUserByEmail(email: string): Promise<AdminUser | null> {
  return isHermesConfigured ? hermesSearchUser(email) : mockSearchUser(email);
}

export async function addCredits(input: AddCreditsInput): Promise<AddCreditsResult> {
  return isHermesConfigured ? hermesAddCredits(input) : mockAddCredits(input);
}

export async function listUserTransactions(
  userId: string,
): Promise<AdminTransactionsResult> {
  return isHermesConfigured
    ? hermesListUserTransactions(userId)
    : mockListUserTransactions(userId);
}
