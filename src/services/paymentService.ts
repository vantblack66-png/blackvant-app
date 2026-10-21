/**
 * Servis pembayaran — cipta invoice NOWPayments melalui Cloudflare Worker.
 * Kunci API & IPN secret TIDAK pernah menyentuh frontend.
 */

import { supabase } from '../lib/supabase';

const PAYMENTS_URL = 'https://blackvant-payments.blackvant.workers.dev';

export type CreditPackage = 'p2' | 'p5' | 'p10' | 'p25' | 'p50' | 'p100';

export interface InvoiceResult {
  invoice_url?: string;
  error?: string;
}

async function requestInvoice(body: Record<string, unknown>): Promise<InvoiceResult> {
  if (!supabase) return { error: 'not_configured' };

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { error: 'unauthorized' };

  try {
    const res = await fetch(`${PAYMENTS_URL}/invoice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    const json = (await res.json().catch(() => ({}))) as { invoice_url?: string; error?: string };
    if (!res.ok || !json.invoice_url) return { error: json.error ?? 'invoice_failed' };
    return { invoice_url: json.invoice_url };
  } catch {
    return { error: 'network' };
  }
}

export async function createTopUpInvoice(pkg: CreditPackage): Promise<InvoiceResult>;
export async function createTopUpInvoice(amount: number): Promise<InvoiceResult>;
export async function createTopUpInvoice(
  pkgOrAmount: CreditPackage | number,
): Promise<InvoiceResult> {
  if (typeof pkgOrAmount === 'number') {
    return requestInvoice({ amount: String(pkgOrAmount) });
  }
  return requestInvoice({ package: pkgOrAmount });
}

/** Top-up Crypto dengan jumlah tersuai (USD). */
export async function createCustomTopUpInvoice(amount: number): Promise<InvoiceResult> {
  return requestInvoice({ amount });
}

/** Invoice langganan Real Trading — $19/bulan (diproses oleh Worker). */
export async function createSubscriptionInvoice(): Promise<InvoiceResult> {
  return requestInvoice({ package: 'premium' });
}

export interface SubscriptionCheckoutResult {
  checkout_url?: string;
  provider?: 'dodo' | 'nowpayments';
  mode?: 'recurring' | 'one_time';
  error?: string;
}

/**
 * Checkout langganan Auto-Trade melalui endpoint same-origin
 * `POST /api/subscription/checkout`. Endpoint memilih Dodo (langganan
 * berulang) atau NOWPayments (invoice 30 hari) di pelayan.
 */
export async function createSubscriptionCheckout(): Promise<SubscriptionCheckoutResult> {
  if (!supabase) return { error: 'not_configured' };

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { error: 'unauthorized' };

  try {
    const res = await fetch('/api/subscription/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: '{}',
    });

    const json = (await res.json().catch(() => ({}))) as SubscriptionCheckoutResult;
    if (!res.ok || !json.checkout_url) return { error: json.error ?? 'checkout_failed' };
    return {
      checkout_url: json.checkout_url,
      provider: json.provider,
      mode: json.mode,
    };
  } catch {
    return { error: 'network' };
  }
}

export interface DodoCheckoutResult {
  checkout_url?: string;
  error?: string;
}

/**
 * Cipta checkout Dodo Payments (kad / Apple Pay).
 * Endpoint backend: POST /api/dodo/checkout
 */
export async function createDodoCheckout(amount: number): Promise<DodoCheckoutResult> {
  if (!supabase) return { error: 'not_configured' };

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { error: 'unauthorized' };

  try {
    const res = await fetch('/api/dodo/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ amount }),
    });

    const json = (await res.json().catch(() => ({}))) as DodoCheckoutResult;
    if (!res.ok || !json.checkout_url) return { error: json.error ?? 'checkout_failed' };
    return { checkout_url: json.checkout_url };
  } catch {
    return { error: 'network' };
  }
}
