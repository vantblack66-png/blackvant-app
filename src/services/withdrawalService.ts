/**
 * Withdrawal service — cash-out komisen affiliate daripada Settlement Vault.
 *
 * Kontrak API (Hermes):
 *   POST /api/withdraw/request                    — ahli hantar permintaan
 *   GET  /api/admin/withdrawals                   — founder senarai permintaan
 *   POST /api/admin/withdrawals/:id/approve       — founder tandakan dibayar
 *
 * Body backend: { amountUsd, walletAddress }. Payout method dan butiran bank
 * dikodkan dalam walletAddress kerana backend sedia ada menyimpan satu medan:
 *   USDT:<address> | USDC:<address> | BANK:<bank>:<name>:<account>
 *
 * Jika `VITE_HERMES_API_URL` tidak diset dalam dev, service menggunakan
 * localStorage mock supaya UI boleh diuji tanpa backend.
 */

import { supabase } from '../lib/supabase';

export type WithdrawalMethod = 'USDT' | 'USDC' | 'BANK';
export type WithdrawalStatus = 'pending' | 'paid' | 'rejected';

export const MIN_WITHDRAWAL_USD = 10;

export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export interface WithdrawalRequest {
  id: string;
  amount: number;
  method: WithdrawalMethod;
  status: WithdrawalStatus;
  createdAt: string;
  paidAt?: string | null;
  address?: string | null;
  bankDetails?: BankDetails | null;
  userEmail?: string | null;
  displayName?: string | null;
  userId?: string | null;
}

export interface CreateWithdrawalInput {
  amount: number;
  method: WithdrawalMethod;
  address?: string;
  bankDetails?: BankDetails;
}

export class WithdrawalApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'WithdrawalApiError';
    this.status = status;
    this.code = code;
  }
}

const CONFIGURED_BASE_URL =
  import.meta.env.VITE_HERMES_API_URL?.trim().replace(/\/+$/, '') ?? '';

/** Production: same-origin `/api`. Dev tanpa env: mock. */
const HERMES_BASE_URL =
  CONFIGURED_BASE_URL || (import.meta.env.PROD ? '/api' : '');

export const isWithdrawalApiConfigured = HERMES_BASE_URL.length > 0;

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

/** Semakan alamat asas — backend masih wajib mengesahkan semula. */
export function isValidCryptoAddress(address: string): boolean {
  const value = address.trim();
  if (!value) return false;

  // EVM (0x + 40 hex), Tron TRC20 (T + 33), atau Solana (base58 32–44).
  return /^(0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33}|[1-9A-HJ-NP-Za-km-z]{32,44})$/.test(
    value,
  );
}

export function isValidBankDetails(details: Partial<BankDetails> | null | undefined): boolean {
  if (!details) return false;
  const bankName = details.bankName?.trim() ?? '';
  const accountName = details.accountName?.trim() ?? '';
  const accountNumber = details.accountNumber?.trim() ?? '';

  return (
    bankName.length >= 2 &&
    accountName.length >= 2 &&
    /[A-Za-z0-9]/.test(bankName) &&
    /[A-Za-z0-9]/.test(accountName) &&
    /^[A-Za-z0-9\s-]{6,34}$/.test(accountNumber)
  );
}

/** Backend sedia ada hanya menyimpan satu `walletAddress` (8–128 aksara). */
const METHOD_PREFIX_RE = /^(USDT|USDC):(.+)$/;

function safeSegment(value: string, max: number): string {
  return value
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max);
}

function safeAccountNumber(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, '').slice(0, 34);
}

function encodePayout(input: CreateWithdrawalInput): string {
  if (input.method === 'BANK') {
    const details = input.bankDetails;
    if (!details) return '';
    return [
      'BANK',
      safeSegment(details.bankName, 40),
      safeSegment(details.accountName, 40),
      safeAccountNumber(details.accountNumber),
    ].join(':');
  }

  return `${input.method}:${input.address?.trim() ?? ''}`;
}

export interface DecodedPayout {
  method: WithdrawalMethod;
  address?: string;
  bankDetails?: BankDetails;
}

export function decodePayout(value: string): DecodedPayout {
  const raw = value.trim();

  if (raw.startsWith('BANK:')) {
    const [bankName, accountName, accountNumber] = raw.slice(5).split(':');
    if (bankName && accountName && accountNumber) {
      return {
        method: 'BANK',
        bankDetails: {
          bankName: bankName.replace(/-/g, ' '),
          accountName: accountName.replace(/-/g, ' '),
          accountNumber,
        },
      };
    }
  }

  const prefixed = METHOD_PREFIX_RE.exec(raw);
  if (prefixed) {
    return {
      method: prefixed[1] === 'USDC' ? 'USDC' : 'USDT',
      address: prefixed[2],
    };
  }

  // Rekod lama/backend yang simpan alamat mentah — anggap USDT.
  return { method: 'USDT', address: raw };
}

/* -------------------------------------------------------------------------- */
/* HTTP adapter                                                                */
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

    throw new WithdrawalApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

function toNumber(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function normalizeMethod(value: unknown): WithdrawalMethod {
  const method = String(value ?? '').toUpperCase();
  if (method === 'BANK' || method === 'BANK_TRANSFER') return 'BANK';
  if (method === 'USDC') return 'USDC';
  return 'USDT';
}

function normalizeStatus(value: unknown): WithdrawalStatus {
  const status = String(value ?? '').toLowerCase();
  if (status === 'paid' || status === 'completed') return 'paid';
  if (status === 'rejected' || status === 'failed') return 'rejected';
  return 'pending';
}

function normalizeBankDetails(row: Record<string, unknown>): BankDetails | null {
  const nested = (row.bankDetails ?? row.bank_details ?? null) as Record<string, unknown> | null;
  const source = nested ?? row;

  const bankName = source.bankName ?? source.bank_name;
  const accountName = source.accountName ?? source.account_name;
  const accountNumber = source.accountNumber ?? source.account_number;

  if (!bankName && !accountName && !accountNumber) return null;

  return {
    bankName: String(bankName ?? ''),
    accountName: String(accountName ?? ''),
    accountNumber: String(accountNumber ?? ''),
  };
}

function normalizeWithdrawal(row: Record<string, unknown>): WithdrawalRequest {
  const rawAddress = String(
    row.walletAddress ?? row.wallet_address ?? row.address ?? '',
  ).trim();
  const decoded = decodePayout(rawAddress);
  const explicitMethod = row.method ?? row.currency ?? row.asset;
  const method = explicitMethod ? normalizeMethod(explicitMethod) : decoded.method;

  const bankDetails =
    normalizeBankDetails(row) ?? (method === 'BANK' ? decoded.bankDetails ?? null : null);

  return {
    id: String(row.id ?? ''),
    amount: Number(
      toNumber(row.amountUsd ?? row.amount_usd ?? row.amount).toFixed(2),
    ),
    method,
    address: method === 'BANK' ? null : decoded.address ?? (rawAddress || null),
    bankDetails,
    status: normalizeStatus(row.status),
    createdAt: String(row.createdAt ?? row.created_at ?? ''),
    paidAt: (row.paidAt ?? row.paid_at ?? null) as string | null,
    userEmail: (row.userEmail ?? row.user_email ?? row.email ?? null) as string | null,
    displayName: (row.displayName ?? row.display_name ?? null) as string | null,
    userId: (row.userId ?? row.user_id ?? null) as string | null,
  };
}

/* -------------------------------------------------------------------------- */
/* Mock store — dev tanpa backend                                              */
/* -------------------------------------------------------------------------- */

const MOCK_STORAGE_KEY = 'blackvant:mock-withdrawals:v2';

const now = Date.now();
const daysAgo = (days: number): string => new Date(now - days * 86_400_000).toISOString();

const MOCK_SEED: WithdrawalRequest[] = [
  {
    id: 'wr_mock_1001',
    amount: 240,
    method: 'USDT',
    address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    bankDetails: null,
    status: 'pending',
    createdAt: daysAgo(1),
    userEmail: 'zara@blackvant.space',
    userId: 'usr_zara_01',
  },
  {
    id: 'wr_mock_1002',
    amount: 85.5,
    method: 'BANK',
    address: null,
    bankDetails: {
      bankName: 'Maybank',
      accountName: 'Elena Park',
      accountNumber: '512345678901',
    },
    status: 'pending',
    createdAt: daysAgo(3),
    userEmail: 'elena@northstar.capital',
    userId: 'usr_elena_03',
  },
  {
    id: 'wr_mock_1003',
    amount: 50,
    method: 'USDC',
    address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    bankDetails: null,
    status: 'paid',
    createdAt: daysAgo(9),
    paidAt: daysAgo(8),
    userEmail: 'ali@blackvant.space',
    userId: 'usr_ali_02',
  },
];

function readMockStore(): WithdrawalRequest[] {
  if (typeof window === 'undefined') return [...MOCK_SEED];

  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return [...MOCK_SEED];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...MOCK_SEED];
    return parsed.map((row) => normalizeWithdrawal(row as Record<string, unknown>));
  } catch {
    return [...MOCK_SEED];
  }
}

function writeMockStore(items: WithdrawalRequest[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage penuh/dihalang — abaikan; UI masih berfungsi dalam memori.
  }
}

function mockDelay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 320));
}

async function mockCreateWithdrawal(input: CreateWithdrawalInput): Promise<WithdrawalRequest> {
  if (input.amount < MIN_WITHDRAWAL_USD) {
    throw new WithdrawalApiError('Minimum withdrawal is $10.00.', 422, 'amount_too_low');
  }

  if (input.method === 'BANK') {
    if (!isValidBankDetails(input.bankDetails)) {
      throw new WithdrawalApiError('Invalid bank details.', 422, 'invalid_bank_details');
    }
  } else if (!input.address || !isValidCryptoAddress(input.address)) {
    throw new WithdrawalApiError('Invalid wallet address.', 422, 'invalid_address');
  }

  await mockDelay();

  let userEmail: string | null = null;
  let userId: string | null = null;

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    userEmail = data.session?.user.email ?? null;
    userId = data.session?.user.id ?? null;
  }

  const row: WithdrawalRequest = {
    id: `wr_mock_${Date.now()}`,
    amount: Number(input.amount.toFixed(2)),
    method: input.method,
    address: input.method === 'BANK' ? null : input.address?.trim() ?? null,
    bankDetails:
      input.method === 'BANK'
        ? {
            bankName: input.bankDetails?.bankName.trim() ?? '',
            accountName: input.bankDetails?.accountName.trim() ?? '',
            accountNumber: input.bankDetails?.accountNumber.trim() ?? '',
          }
        : null,
    status: 'pending',
    createdAt: new Date().toISOString(),
    paidAt: null,
    userEmail,
    userId,
  };

  writeMockStore([row, ...readMockStore()]);
  return row;
}

async function mockListWithdrawals(): Promise<WithdrawalRequest[]> {
  await mockDelay();
  return readMockStore().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

async function mockMarkPaid(id: string): Promise<WithdrawalRequest> {
  await mockDelay();
  const items = readMockStore();
  const index = items.findIndex((row) => row.id === id);
  if (index === -1) {
    throw new WithdrawalApiError('Withdrawal not found.', 404, 'not_found');
  }

  const updated: WithdrawalRequest = {
    ...items[index],
    status: 'paid',
    paidAt: new Date().toISOString(),
  };
  items[index] = updated;
  writeMockStore(items);
  return updated;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                  */
/* -------------------------------------------------------------------------- */

export async function createWithdrawalRequest(
  input: CreateWithdrawalInput,
): Promise<WithdrawalRequest> {
  if (!isWithdrawalApiConfigured) return mockCreateWithdrawal(input);

  // Backend kontrak: { amountUsd, walletAddress }. Payout method/bank details
  // dikodkan dalam walletAddress supaya rekod sedia ada kekal serasi.
  const body = {
    amountUsd: Number(input.amount.toFixed(2)),
    walletAddress: encodePayout(input),
  };

  const data = await request<
    WithdrawalRequest | { request?: WithdrawalRequest; withdrawal?: WithdrawalRequest }
  >('/withdraw/request', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return normalizeWithdrawal(
    ('request' in data ? data.request : 'withdrawal' in data ? data.withdrawal : data) as Record<
      string,
      unknown
    >,
  );
}

export async function listWithdrawals(): Promise<WithdrawalRequest[]> {
  if (!isWithdrawalApiConfigured) return mockListWithdrawals();

  const data = await request<
    | WithdrawalRequest[]
    | { withdrawals?: WithdrawalRequest[]; requests?: WithdrawalRequest[] }
  >('/admin/withdrawals?limit=200');

  const rows = Array.isArray(data)
    ? data
    : (data.withdrawals ?? data.requests ?? []);

  return rows
    .map((row) => normalizeWithdrawal(row as unknown as Record<string, unknown>))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function markWithdrawalPaid(id: string): Promise<WithdrawalRequest> {
  if (!isWithdrawalApiConfigured) return mockMarkPaid(id);

  const data = await request<
    WithdrawalRequest | { request?: WithdrawalRequest; withdrawal?: WithdrawalRequest }
  >(`/admin/withdrawals/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
  });

  return normalizeWithdrawal(
    ('request' in data ? data.request : 'withdrawal' in data ? data.withdrawal : data) as Record<
      string,
      unknown
    >,
  );
}
