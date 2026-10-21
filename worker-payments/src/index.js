/**
 * BlackVant Payments Worker
 * - POST /invoice                       → cipta invoice NOWPayments (perlu Supabase JWT)
 * - POST /api/nowpayments/invoice       → alias yang sama
 * - POST /api/subscription/checkout     → invoice langganan $19/30 hari sahaja
 * - POST /subscription/checkout         → alias yang sama
 * - POST /webhook                       → terima IPN NOWPayments, kredit top-up + bonus affiliate
 *                                          (HMAC-SHA512, idempotent)
 * - GET  /health
 *
 * Body invoice: { amount: 10000 } (USD, min $2, tiada max bisnes) atau
 * { package: 'p10' } untuk pakej lama.
 *
 * Langganan auto-trade TIDAK menulis `payment_intents` kerana jadual itu
 * mempunyai CHECK constraint `credits > 0`; rekod langganan disimpan oleh
 * `activate_auto_trade_subscription` selepas pembayaran disahkan.
 *
 * Secrets (Cloudflare):
 *   NOWPAYMENTS_API_KEY, NOWPAYMENTS_IPN_SECRET,
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PUBLIC_URL
 */

const PACKAGES = {
  p2: { usd: 2, credits: 100 },
  p5: { usd: 5, credits: 250 },
  p10: { usd: 10, credits: 500 },
  p25: { usd: 25, credits: 1250 },
  p50: { usd: 50, credits: 2500 },
  p100: { usd: 100, credits: 5000 },
  // Langganan Real Trading — tidak menambah kredit; webhook mengaktifkan
  // `app_metadata.real_trading_until` selama 30 hari.
  premium: { usd: 19, credits: 0, plan: 'real_trading', days: 30 },
};

const SUBSCRIPTION_PREFIX = 'bvsub_';

/**
 * Dynamic USD amount: min $2, no business maximum. The only ceiling is the
 * safe-integer limit for cents. Returns usd rounded to 2 decimals.
 */
function parseDynamicAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 2) {
    return { ok: false, message: 'Minimum $2.00.' };
  }

  const normalized = Number(amount.toFixed(2));
  if (normalized !== amount) {
    return { ok: false, message: 'Maximum 2 decimal places.' };
  }

  const cents = Math.round(normalized * 100);
  if (!Number.isSafeInteger(cents)) {
    return { ok: false, message: 'Amount is too large to process safely.' };
  }

  return { ok: true, usd: normalized };
}

const ALLOWED_ORIGINS = [
  'https://blackvant.space',
  'https://www.blackvant.space',
  'http://localhost:5173',
];

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, origin = '') {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

function supabaseHeaders(env, extra = {}) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    ...extra,
  };
}

async function verifyUser(request, env) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;

  const user = await res.json().catch(() => null);
  return user && user.id ? user : null;
}

async function handleInvoice(request, env, forcedPackage = null) {
  const origin = request.headers.get('Origin') || '';

  const user = await verifyUser(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401, origin);

  let body = null;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400, origin);
  }

  // Pakej lama masih disokong. Untuk top-up, `amount` dinamik mengatasi
  // `package`; `premium` kekal sebagai langganan $19.
  const requestedPackage = forcedPackage || (body && body.package);
  let pkg = null;

  if (requestedPackage === 'premium') {
    pkg = PACKAGES.premium;
  } else if (body && body.amount !== undefined) {
    const parsed = parseDynamicAmount(body.amount);
    if (!parsed.ok) {
      return json({ error: 'invalid_amount', message: parsed.message }, 422, origin);
    }
    // `payment_intents.credits` ialah integer legacy; VANT Reserve kini USD.
    // Cap hanya untuk kolum legacy, bukan had transaksi.
    pkg = {
      usd: parsed.usd,
      credits: Math.min(2147483647, Math.round(parsed.usd * 50)),
    };
  } else {
    pkg = PACKAGES[requestedPackage];
  }

  if (!pkg) return json({ error: 'invalid_package' }, 400, origin);

  const isSubscription = pkg.plan === 'real_trading';
  const orderId = isSubscription
    ? `${SUBSCRIPTION_PREFIX}${user.id.replace(/-/g, '')}_${Date.now().toString(36)}`
    : `bv_${crypto.randomUUID()}`;

  // Langganan tidak menambah kredit dan `payment_intents.credits` mempunyai
  // CHECK constraint credits > 0. Jangan tulis baris yang pasti gagal;
  // rekod langganan dibuat oleh RPC selepas webhook disahkan.
  if (!isSubscription) {
    const intentRes = await fetch(`${env.SUPABASE_URL}/rest/v1/payment_intents`, {
      method: 'POST',
      headers: supabaseHeaders(env, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        order_id: orderId,
        user_id: user.id,
        credits: pkg.credits,
        amount_usd: pkg.usd,
      }),
    });
    if (!intentRes.ok) {
      return json({ error: 'intent_failed', detail: await intentRes.text() }, 500, origin);
    }
  }

  const invoiceRes = await fetch('https://api.nowpayments.io/v1/invoice', {
    method: 'POST',
    headers: { 'x-api-key': env.NOWPAYMENTS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      price_amount: pkg.usd,
      price_currency: 'usd',
      order_id: orderId,
      order_description: isSubscription
        ? 'BlackVant — Real Trading (monthly)'
        : `BlackVant — $${Number(pkg.usd).toFixed(2)} VANT Reserve top-up`,
      ipn_callback_url: `${env.PUBLIC_URL}/webhook`,
      success_url: isSubscription
        ? 'https://blackvant.space/alpha-vault?tab=real&premium=success'
        : 'https://blackvant.space/treasury?topup=success',
      cancel_url: isSubscription
        ? 'https://blackvant.space/alpha-vault?tab=real&premium=cancel'
        : 'https://blackvant.space/treasury?topup=cancel',
    }),
  });

  const invoice = await invoiceRes.json().catch(() => ({}));
  if (!invoiceRes.ok || !invoice.invoice_url) {
    return json(
      { error: 'invoice_failed', status: invoiceRes.status, detail: invoice.message || invoice },
      502,
      origin,
    );
  }

  return json(
    {
      invoice_url: invoice.invoice_url,
      // Frontend langganan menggunakan nama kontrak yang sama untuk semua
      // penyedia (Dodo/NOWPayments).
      checkout_url: invoice.invoice_url,
      order_id: orderId,
      provider: 'nowpayments',
      mode: isSubscription ? 'one_time' : 'top_up',
      amount_usd: pkg.usd,
      days: isSubscription ? pkg.days : null,
    },
    200,
    origin,
  );
}

/**
 * POST /api/subscription/checkout — hanya langganan $19/30 hari.
 * Tiada body diperlukan; `package: premium` dipaksa supaya pemanggil tidak
 * boleh menukar jumlah atau menambah kredit.
 */
async function handleSubscriptionCheckout(request, env) {
  return handleInvoice(request, env, 'premium');
}


async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function applyAffiliateRewards(env, paymentId, orderId) {
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/apply_affiliate_rewards`, {
      method: 'POST',
      headers: supabaseHeaders(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        p_payment_id: paymentId,
        p_order_id: orderId,
      }),
    });
  } catch {
    return { ok: false, status: 0 };
  }

  const text = await res.text();
  if (!res.ok) return { ok: false, status: res.status };

  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { ok: true, data };
}

function subscriptionUserId(orderId) {
  if (!orderId.startsWith(SUBSCRIPTION_PREFIX)) return null;

  const hex = orderId.slice(SUBSCRIPTION_PREFIX.length).split('_')[0].toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Aktifkan/lanjutkan langganan 30 hari melalui RPC Fasa 13.
 * Idempotent per `payment_id` di pihak DB.
 */
async function extendRealTrading(env, userId, paymentId, orderId) {
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/activate_auto_trade_subscription`, {
      method: 'POST',
      headers: supabaseHeaders(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        p_user_id: userId,
        p_payment_id: paymentId,
        p_days: PACKAGES.premium.days,
        p_amount_usd: PACKAGES.premium.usd,
        p_metadata: { order_id: orderId, provider: 'nowpayments', plan: 'real_trading' },
      }),
    });
  } catch {
    return { ok: false, status: 0 };
  }

  const text = await res.text();
  if (!res.ok) return { ok: false, status: res.status };

  let row = null;
  try {
    const parsed = text ? JSON.parse(text) : null;
    row = Array.isArray(parsed) ? parsed[0] : parsed;
  } catch {
    row = null;
  }

  return {
    ok: true,
    until: row && row.out_expires_at ? row.out_expires_at : null,
    activated: row ? row.out_activated === true : null,
  };
}

async function handleWebhook(request, env) {
  const raw = await request.text();
  const signature = (request.headers.get('x-nowpayments-sig') || '').toLowerCase();

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  // NOWPayments: HMAC-SHA512 atas JSON dengan kunci diisih
  const sorted = Object.keys(body)
    .sort()
    .reduce((acc, key) => {
      acc[key] = body[key];
      return acc;
    }, {});
  const expected = await hmacHex(env.NOWPAYMENTS_IPN_SECRET, JSON.stringify(sorted));

  if (!signature || !timingSafeEqual(expected, signature)) {
    return json({ error: 'invalid_signature' }, 401);
  }

  const status = String(body.payment_status || '');

  // Kredit hanya bila pembayaran benar-benar selesai
  if (status !== 'finished') {
    return json({ ok: true, ignored: status }, 200);
  }

  const paymentId = String(body.payment_id || '');
  const orderId = String(body.order_id || '');

  if (!paymentId || !orderId) {
    return json({ error: 'missing_payment_reference' }, 400);
  }

  // Langganan Real Trading: aktifkan metadata Auth, jangan tambah kredit.
  const subscriberId = subscriptionUserId(orderId);
  if (subscriberId) {
    // Jangan aktifkan langganan untuk invoice yang bukan $19 (contoh invoice
    // top-up yang tersalah prefix). `price_amount` ialah harga invoice USD.
    const paidUsd = Number(body.price_amount);
    if (!Number.isFinite(paidUsd) || paidUsd + 0.009 < PACKAGES.premium.usd) {
      return json({ error: 'invalid_subscription_amount' }, 422);
    }

    const subscription = await extendRealTrading(env, subscriberId, paymentId, orderId);
    if (!subscription.ok) {
      return json({ error: 'subscription_failed' }, 500);
    }
    return json(
      { ok: true, subscription: true, until: subscription.until, activated: subscription.activated },
      200,
    );
  }

  let creditRes;
  try {
    creditRes = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/credit_topup`, {
      method: 'POST',
      headers: supabaseHeaders(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        p_payment_id: paymentId,
        p_order_id: orderId,
        p_status: status,
        p_raw: body,
      }),
    });
  } catch {
    return json({ error: 'supabase_unavailable' }, 500);
  }

  const creditBody = await creditRes.text();
  if (!creditRes.ok) {
    return json({ error: 'credit_failed', detail: creditBody }, 500);
  }

  // Bonus affiliate mesti dijalankan selepas kredit berjaya. Dipanggil juga
  // untuk IPN berulang: RPC itu idempotent dan boleh memulihkan bonus yang
  // gagal pada percubaan pertama.
  const reward = await applyAffiliateRewards(env, paymentId, orderId);
  if (!reward.ok) {
    return json({ error: 'affiliate_reward_failed' }, 500);
  }

  // Jangan dedahkan referrer_id/amaun bonus dalam respons IPN.
  return json({ ok: true, credited: creditBody.trim() === 'true' }, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === '/health') {
      return json({ ok: true, service: 'blackvant-payments' }, 200, origin);
    }

    if (
      (url.pathname === '/invoice' || url.pathname === '/api/nowpayments/invoice') &&
      request.method === 'POST'
    ) {
      return handleInvoice(request, env);
    }

    if (
      (url.pathname === '/api/subscription/checkout' || url.pathname === '/subscription/checkout') &&
      request.method === 'POST'
    ) {
      return handleSubscriptionCheckout(request, env);
    }

    if (url.pathname === '/webhook' && request.method === 'POST') {
      return handleWebhook(request, env);
    }

    return json({ error: 'not_found' }, 404, origin);
  },
};
