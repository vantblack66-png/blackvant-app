/**
 * POST /api/subscription/checkout
 *
 * Cipta checkout untuk langganan Auto-Trade $19 / 30 hari.
 *
 * Keutamaan penyedia:
 *   1. Dodo Payments subscription product — jika DODO_SUBSCRIPTION_PRODUCT_ID
 *      dan DODO_API_KEY dikonfigurasi. Ini menghasilkan langganan berulang
 *      sebenar (kad / Apple Pay).
 *   2. NOWPayments melalui Worker pembayaran — invoice $19 sekali bayar yang
 *      mengaktifkan akses 30 hari. Ini fallback yang berfungsi tanpa produk
 *      subscription Dodo.
 *
 * Respons sentiasa menggunakan nama kontrak `checkout_url` supaya frontend
 * tidak perlu tahu penyedia mana yang dipilih.
 */

import { authenticateUser, json, preflight } from '../dodo/_shared.js';

const DODO_API = 'https://live.dodopayments.com';
const DEFAULT_WORKER = 'https://blackvant-payments.blackvant.workers.dev';
const PRICE_USD = 19;
const DAYS = 30;
const RETURN_URL = 'https://blackvant.space/alpha-vault?tab=real&premium=success';
const CANCEL_URL = 'https://blackvant.space/alpha-vault?tab=real&premium=cancel';

export async function onRequestOptions({ request }) {
  return preflight(request.headers.get('Origin') || '');
}

function metadataFor(user) {
  return {
    user_id: user.id,
    plan: 'real_trading',
    kind: 'subscription',
    amount_usd: PRICE_USD.toFixed(2),
    days: String(DAYS),
    source: 'blackvant',
  };
}

async function createDodoSubscriptionCheckout(env, user) {
  const productId = String(env.DODO_SUBSCRIPTION_PRODUCT_ID || '').trim();
  const apiKey = String(env.DODO_API_KEY || '').trim();
  if (!productId || !apiKey) return null;

  const payload = {
    product_cart: [{ product_id: productId, quantity: 1 }],
    customer: { email: user.email },
    return_url: RETURN_URL,
    cancel_url: CANCEL_URL,
    billing_currency: 'USD',
    subscription_data: { trial_period_days: 0 },
    metadata: metadataFor(user),
  };

  let res;
  try {
    res = await fetch(`${DODO_API}/checkouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    console.error('dodo_subscription_checkout_unavailable');
    return null;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.checkout_url) {
    console.error('dodo_subscription_checkout_failed', {
      status: res.status,
      code: String(data?.code || data?.error || 'unknown').slice(0, 120),
    });
    return null;
  }

  return {
    checkout_url: data.checkout_url,
    provider: 'dodo',
    mode: 'recurring',
    session_id: data.session_id ?? null,
    amount_usd: PRICE_USD,
    days: DAYS,
  };
}

async function createNowPaymentsCheckout(request, env) {
  const base = String(env.PAYMENTS_WORKER_URL || DEFAULT_WORKER).trim().replace(/\/$/, '');
  const authorization = request.headers.get('Authorization') || '';

  let res;
  try {
    res = await fetch(`${base}/api/subscription/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authorization,
      },
      body: '{}',
    });
  } catch {
    return { error: 'payments_unavailable' };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.checkout_url) {
    console.error('nowpayments_subscription_checkout_failed', {
      status: res.status,
      code: String(data?.error || 'unknown').slice(0, 120),
    });
    return { error: data?.error || 'checkout_failed' };
  }

  return {
    checkout_url: data.checkout_url,
    invoice_url: data.invoice_url ?? data.checkout_url,
    provider: data.provider || 'nowpayments',
    mode: data.mode || 'one_time',
    order_id: data.order_id ?? null,
    amount_usd: PRICE_USD,
    days: DAYS,
  };
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';

  const auth = await authenticateUser(request, env);
  if (auth.error) {
    const status = auth.error === 'server_misconfigured' ? 500 : 401;
    return json({ error: auth.error }, status, origin);
  }

  const dodo = await createDodoSubscriptionCheckout(env, auth.user);
  if (dodo) return json(dodo, 200, origin);

  const nowpayments = await createNowPaymentsCheckout(request, env);
  if (nowpayments.checkout_url) return json(nowpayments, 200, origin);

  return json({ error: nowpayments.error || 'checkout_failed' }, 502, origin);
}
