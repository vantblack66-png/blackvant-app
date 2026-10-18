/**
 * BlackVant — Groq Proxy Worker (dengan credit enforcement)
 *
 * Aliran:
 *  1. Sahkan Authorization: Bearer <Supabase JWT>  → 401 jika tiada/salah
 *  2. Panggil RPC deduct_ai_credit() dengan JWT user → 402 jika baki 0
 *  3. Teruskan request ke Groq (streaming SSE)
 *
 * Secrets:
 *   GROQ_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
 */

const ALLOWED_ORIGINS = [
  'https://blackvant.space',
  'https://www.blackvant.space',
  'http://localhost:5173',
];

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Expose-Headers': 'x-credit-balance',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, origin, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json', ...extra },
  });
}

async function verifyUser(request, env) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return null;

  const token = header.slice(7).trim();
  if (!token) return null;

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;

  const user = await res.json().catch(() => null);
  return user && user.id ? { id: user.id, token } : null;
}

async function deductCredit(env, userToken) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/deduct_ai_credit`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  const text = await res.text();

  if (!res.ok) {
    if (text.includes('insufficient_credits')) return { ok: false, insufficient: true };
    return { ok: false, insufficient: false, detail: text };
  }

  const balance = Number(text);
  return { ok: true, balance: Number.isFinite(balance) ? balance : 0 };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== 'POST') {
      return json({ error: 'Guna POST untuk /chat/completions' }, 405, origin);
    }

    if (!env.GROQ_API_KEY) {
      return json({ error: 'GROQ_API_KEY belum diset pada worker' }, 500, origin);
    }

    // 1) Sahkan JWT
    const user = await verifyUser(request, env);
    if (!user) {
      return json({ error: 'unauthorized' }, 401, origin);
    }

    // 2) Potong 1 kredit (server-side)
    const credit = await deductCredit(env, user.token);
    if (!credit.ok) {
      if (credit.insufficient) {
        return json({ error: 'insufficient_credits' }, 402, origin, { 'x-credit-balance': '0' });
      }
      return json({ error: 'credit_error', detail: credit.detail }, 500, origin);
    }

    // 3) Hantar ke Groq
    try {
      const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: request.body,
      });

      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          ...corsHeaders(origin),
          'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
          'Cache-Control': 'no-store',
          'x-credit-balance': String(credit.balance),
        },
      });
    } catch (err) {
      return json(
        { error: 'upstream_error', detail: err && err.message ? err.message : 'unknown' },
        502,
        origin,
      );
    }
  },
};
