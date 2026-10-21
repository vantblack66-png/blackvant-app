/**
 * Shared helpers for Dodo Payments Pages Functions.
 *
 * Security notes:
 *  - The webhook secret never leaves the server.
 *  - We verify the raw body with the Standard Webhooks HMAC scheme before parsing.
 *  - Only sanitised error codes are logged; payloads/customer data are not logged.
 */

const ALLOWED_ORIGINS = new Set([
  'https://blackvant.space',
  'https://www.blackvant.space',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export function corsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, webhook-id, webhook-timestamp, webhook-signature',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(data, status = 200, origin = '') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(origin),
    },
  });
}

export function preflight(origin) {
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256(secretBytes, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return new Uint8Array(signature);
}

/**
 * Verify Dodo / Standard Webhooks signature.
 * Headers required: webhook-id, webhook-timestamp, webhook-signature.
 * Returns true only for a fresh, correctly signed v1 signature.
 */
export async function verifyDodoSignature(rawBody, headers, secret, nowSeconds = null) {
  if (typeof secret !== 'string' || !secret) return false;

  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatureHeader = headers.get('webhook-signature');
  if (!id || !timestamp || !signatureHeader) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;

  const now = nowSeconds == null ? Math.floor(Date.now() / 1000) : Number(nowSeconds);
  if (!Number.isFinite(now) || Math.abs(now - ts) > 300) return false;

  let signingSecret;
  try {
    signingSecret = base64ToBytes(secret.replace(/^whsec_/, ''));
  } catch {
    // Some deployments use a plain (non-base64) secret. Support both, but
    // the Dodo dashboard secret is normally whsec_<base64>.
    signingSecret = new TextEncoder().encode(secret.replace(/^whsec_/, ''));
  }

  const expected = bytesToBase64(await hmacSha256(signingSecret, `${id}.${timestamp}.${rawBody}`));

  for (const part of signatureHeader.split(' ')) {
    const comma = part.indexOf(',');
    if (comma < 0) continue;
    const version = part.slice(0, comma);
    const value = part.slice(comma + 1);
    if (version === 'v1' && timingSafeEqual(value, expected)) return true;
  }

  return false;
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Parse a dynamic USD amount for checkout/invoice creation.
 *
 * There is deliberately no business maximum: large custom top-ups (e.g.
 * $10,000) are allowed. The only ceiling is the safe-integer limit for cents,
 * which is a technical bound (~$90 trillion), not a product limit.
 */
export function parseUsdAmount(value, { min = 2 } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < min) {
    return {
      ok: false,
      error: 'invalid_amount',
      message: `Minimum $${Number(min).toFixed(2)}.`,
    };
  }

  // Reject more than 2 decimal places without floating-point surprises.
  const normalized = Number(amount.toFixed(2));
  if (normalized !== amount) {
    return {
      ok: false,
      error: 'invalid_amount',
      message: 'Maximum 2 decimal places.',
    };
  }

  const cents = Math.round(normalized * 100);
  if (!Number.isSafeInteger(cents)) {
    return {
      ok: false,
      error: 'invalid_amount',
      message: 'Amount is too large to process safely.',
    };
  }

  return { ok: true, usd: normalized, cents };
}

export function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/**
 * Metadata penanda langganan Auto-Trade. Ditetapkan oleh server semasa
 * checkout; JANGAN percaya medan ini daripada body yang tidak ditandatangani.
 */
export function isSubscriptionMetadata(metadata = {}) {
  if (!metadata || typeof metadata !== 'object') return false;
  const kind = String(metadata.kind || '').trim().toLowerCase();
  const plan = String(metadata.plan || '').trim().toLowerCase();
  return kind === 'subscription' || plan === 'real_trading' || plan === 'real-trading';
}

/** Hari akses langganan; default 30, dihadkan 1–366 seperti constraint DB. */
export function subscriptionDays(metadata = {}, fallback = 30) {
  const raw = Number(metadata?.days);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(366, Math.max(1, Math.trunc(raw)));
}

/**
 * Extract the pre-tax package amount from a Dodo payment object.
 *
 * Priority:
 *   1. metadata.amount_usd  (set server-side when the checkout was created)
 *   2. product_cart unit amount * quantity (pre-tax unit price)
 *   3. total_amount - tax   (Dodo's own pre-tax arithmetic)
 *
 * The total_amount is NEVER credited on its own. If tax is missing but the
 * metadata amount is lower than the total, the difference is recorded as tax.
 */
export function extractDodoPayment(data = {}, metadata = {}) {
  const paymentId = String(data.payment_id || data.id || '').trim();
  if (!paymentId) return { ok: false, error: 'missing_payment_id' };

  const currency = String(data.currency || metadata.currency || 'USD').toUpperCase();
  if (currency !== 'USD') return { ok: false, error: 'unsupported_currency' };

  const totalCents = Number(data.total_amount);
  if (!Number.isFinite(totalCents) || totalCents <= 0) {
    return { ok: false, error: 'missing_total_amount' };
  }
  const totalUsd = roundMoney(totalCents / 100);

  const reportedTaxCents = Number(data.tax);
  const reportedTaxUsd = Number.isFinite(reportedTaxCents) && reportedTaxCents >= 0
    ? roundMoney(reportedTaxCents / 100)
    : null;

  const metaAmount = Number(metadata.amount_usd ?? metadata.amount ?? NaN);
  const metaUsd = Number.isFinite(metaAmount) && metaAmount > 0 ? roundMoney(metaAmount) : null;

  const cart = Array.isArray(data.product_cart) ? data.product_cart : [];
  let cartCents = 0;
  for (const item of cart) {
    const unit = Number(item?.amount);
    const qty = Number(item?.quantity ?? 1);
    if (Number.isFinite(unit) && unit > 0 && Number.isFinite(qty) && qty > 0) {
      cartCents += unit * qty;
    }
  }
  const cartUsd = cartCents > 0 ? roundMoney(cartCents / 100) : null;

  let amountUsd = metaUsd ?? cartUsd ?? roundMoney(totalUsd - (reportedTaxUsd ?? 0));

  // Never credit more than the customer was charged.
  if (!(amountUsd > 0) || amountUsd > totalUsd) {
    amountUsd = roundMoney(totalUsd - (reportedTaxUsd ?? 0));
  }

  if (!(amountUsd > 0) || amountUsd > totalUsd) {
    return { ok: false, error: 'invalid_amount' };
  }

  // Prefer the reported tax when it reconciles; otherwise derive the
  // difference between the charged total and the package subtotal.
  const derivedTax = roundMoney(totalUsd - amountUsd);
  const taxUsd = reportedTaxUsd != null && Math.abs((amountUsd + reportedTaxUsd) - totalUsd) <= 0.01
    ? reportedTaxUsd
    : derivedTax;

  return {
    ok: true,
    paymentId,
    currency,
    amountUsd: roundMoney(amountUsd),
    totalUsd,
    taxUsd: roundMoney(Math.max(0, taxUsd)),
    userId: isUuid(metadata.user_id)
      ? metadata.user_id
      : isUuid(metadata.userId)
        ? metadata.userId
        : isUuid(metadata.supabase_user_id)
          ? metadata.supabase_user_id
          : null,
    email: String(data.customer?.email || data.customer_email || '').trim().toLowerCase() || null,
  };
}

export function supabaseConfig(env) {
  const url = String(env?.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const serviceKey = String(env?.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  const anonKey = String(env?.SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey, anonKey };
}

export async function supabaseRpc(env, name, body) {
  const config = supabaseConfig(env);
  if (!config) return { ok: false, status: 0, data: null };

  try {
    const res = await fetch(`${config.url}/rest/v1/rpc/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export async function lookupUserIdByEmail(env, email) {
  const config = supabaseConfig(env);
  if (!config || !email) return null;

  const query = new URLSearchParams({ select: 'id', email: `eq.${email}`, limit: '1' });
  try {
    const res = await fetch(`${config.url}/rest/v1/profiles?${query.toString()}`, {
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
      },
    });
    if (!res.ok) return null;
    const rows = await res.json().catch(() => null);
    return Array.isArray(rows) && rows[0]?.id ? rows[0].id : null;
  } catch {
    return null;
  }
}

export async function authenticateUser(request, env) {
  const config = supabaseConfig(env);
  const key = config?.anonKey || config?.serviceKey;
  if (!config || !key) return { error: 'server_misconfigured' };

  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return { error: 'unauthorized' };
  const token = header.slice(7).trim();
  if (!token) return { error: 'unauthorized' };

  try {
    const res = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { error: 'unauthorized' };
    const user = await res.json().catch(() => null);
    if (!user?.id) return { error: 'unauthorized' };
    return { user };
  } catch {
    return { error: 'auth_unavailable' };
  }
}
