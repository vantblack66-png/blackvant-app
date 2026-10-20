/**
 * POST /api/dodo/checkout
 *
 * Creates a Dodo Payments checkout session for a VANT Reserve top-up.
 * Requires a Supabase access token (Authorization: Bearer ...).
 *
 * The amount is in USD, minimum $2.00, maximum $100,000.00, max 2 decimals.
 * The package subtotal is stored in metadata.amount_usd so the webhook can
 * credit exactly that amount and exclude tax/fees.
 */

import {
  authenticateUser,
  json,
  preflight,
  roundMoney,
  supabaseConfig,
} from './_shared.js';

const DODO_API = 'https://live.dodopayments.com';
const MIN_USD = 2;
const MAX_USD = 100000;

export async function onRequestOptions({ request }) {
  return preflight(request.headers.get('Origin') || '');
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';

  const auth = await authenticateUser(request, env);
  if (auth.error) {
    const status = auth.error === 'server_misconfigured' ? 500 : 401;
    return json({ error: auth.error }, status, origin);
  }

  const config = supabaseConfig(env);
  if (!config || !env.DODO_API_KEY || !env.DODO_PRODUCT_ID) {
    return json({ error: 'dodo_not_configured' }, 503, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400, origin);
  }

  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount < MIN_USD || amount > MAX_USD) {
    return json({ error: 'invalid_amount', message: 'Minimum $2.00.' }, 422, origin);
  }
  if (roundMoney(amount) !== amount || amount * 100 !== Math.round(amount * 100)) {
    return json({ error: 'invalid_amount', message: 'Maximum 2 decimal places.' }, 422, origin);
  }

  const cents = Math.round(amount * 100);
  const payload = {
    product_cart: [{ product_id: env.DODO_PRODUCT_ID, quantity: 1, amount: cents }],
    customer: { email: auth.user.email },
    return_url: 'https://blackvant.space/treasury?topup=success',
    cancel_url: 'https://blackvant.space/treasury?topup=cancel',
    billing_currency: 'USD',
    metadata: {
      user_id: auth.user.id,
      amount_usd: amount.toFixed(2),
      source: 'blackvant',
    },
  };

  let res;
  try {
    res = await fetch(`${DODO_API}/checkouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.DODO_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return json({ error: 'dodo_unavailable' }, 502, origin);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.checkout_url) {
    console.error('dodo_checkout_failed', {
      status: res.status,
      code: String(data?.code || data?.error || 'unknown').slice(0, 120),
    });
    return json({ error: 'checkout_failed' }, 502, origin);
  }

  return json({ checkout_url: data.checkout_url, session_id: data.session_id }, 200, origin);
}
