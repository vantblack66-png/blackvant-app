/**
 * Servis pembayaran — cipta invoice NOWPayments melalui Cloudflare Worker.
 * Kunci API & IPN secret TIDAK pernah menyentuh frontend.
 */

import { supabase } from '../lib/supabase';

const PAYMENTS_URL = 'https://blackvant-payments.blackvant.workers.dev';

export type CreditPackage = 'p10' | 'p25' | 'p50' | 'p100';

export interface InvoiceResult {
  invoice_url?: string;
  error?: string;
}

async function requestInvoice(body: Record<string, string>): Promise<InvoiceResult> {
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

export async function createTopUpInvoice(pkg: CreditPackage): Promise<InvoiceResult> {
  return requestInvoice({ package: pkg });
}

/** Invoice langganan Real Trading — $19/bulan (diproses oleh Worker). */
export async function createSubscriptionInvoice(): Promise<InvoiceResult> {
  return requestInvoice({ package: 'premium' });
}
