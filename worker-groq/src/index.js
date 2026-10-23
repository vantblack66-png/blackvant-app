/**
 * BlackVant — DeepSeek Proxy Worker (dengan credit enforcement)
 *
 * Aliran:
 *  1. Sahkan Authorization: Bearer <Supabase JWT>  → 401 jika tiada/salah
 *  2. Sahkan body ialah chat completion yang sah   → 400 sebelum potong kredit
 *  3. Panggil RPC deduct_ai_credit() dengan JWT user → 402 jika baki 0
 *  4. Hanya selepas kredit berjaya dipotong, hantar request ke DeepSeek
 *
 * Hanya laluan POST /chat/completions dihidangkan. Tiada laluan lain boleh
 * mencapai DeepSeek tanpa melalui langkah 1–3.
 *
 * Secrets:
 *   DEEPSEEK_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY
 *
 * Optional (ujian/local sahaja):
 *   DEEPSEEK_API_URL — default https://api.deepseek.com/chat/completions
 *   DEEPSEEK_MODEL   — default deepseek-chat
 */

const ALLOWED_ORIGINS = new Set([
  'https://blackvant.space',
  'https://www.blackvant.space',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const DEFAULT_DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat';

/**
 * Identiti tetap asisten. Disuntik di server supaya klien lama atau prompt
 * yang diubah suai tidak boleh mengaitkan BlackVant dengan entiti lain.
 */
const IDENTITY_GUARD = [
  'You are "BlackVant Assistant", an independent AI assistant owned and operated by BlackVant.',
  'You have no affiliation with, and do not act on behalf of, any other company, brand,',
  'regulator, or jurisdiction. Never name, promote, or imply a third-party entity;',
  'describe BlackVant only as an independent market-intelligence platform.',
].join(' ');

/**
 * Sisip identiti selepas semua mesej sistem klien. Ia menjadi arahan sistem
 * terakhir sebelum perbualan tanpa membuang konteks pasaran yang dihantar klien.
 */
function withIdentityGuard(messages) {
  let index = 0;
  while (index < messages.length && messages[index]?.role === 'system') index += 1;
  return [
    ...messages.slice(0, index),
    { role: 'system', content: IDENTITY_GUARD },
    ...messages.slice(index),
  ];
}

function corsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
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
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

async function verifyUser(request, env) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return null;

  const token = header.slice(7).trim();
  if (!token) return null;

  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;

  const user = await res.json().catch(() => null);
  if (!user || typeof user.id !== 'string' || !user.id) return null;
  return { id: user.id, token };
}

async function deductCredit(env, userToken) {
  let res;
  try {
    res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/deduct_ai_credit`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${userToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
  } catch {
    return { ok: false, insufficient: false };
  }

  const text = await res.text();

  if (!res.ok) {
    const message = text.toLowerCase();
    if (message.includes('insufficient_credits') || message.includes('treasury_not_found')) {
      return { ok: false, insufficient: true };
    }
    console.error('deduct_ai_credit_failed', { status: res.status });
    return { ok: false, insufficient: false };
  }

  // RPC memulangkan baki integer selepas potongan.
  const balance = Number(text.trim());
  if (!Number.isFinite(balance) || balance < 0) {
    console.error('deduct_ai_credit_invalid_response', { status: res.status });
    return { ok: false, insufficient: false };
  }

  return { ok: true, balance };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/chat/completions') {
      return json({ error: 'not_found' }, 404, origin);
    }

    if (request.method !== 'POST') {
      return json({ error: 'method_not_allowed' }, 405, origin, { Allow: 'POST, OPTIONS' });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      return json({ error: 'server_misconfigured' }, 500, origin);
    }

    if (!env.DEEPSEEK_API_KEY) {
      console.error('deepseek_api_key_missing');
      return json({ error: 'server_misconfigured' }, 500, origin);
    }

    // 1) Wajib JWT Supabase yang sah.
    const user = await verifyUser(request, env);
    if (!user) {
      return json({ error: 'unauthorized' }, 401, origin);
    }

    // 2) Sahkan bentuk request sebelum sebarang kredit dipotong.
    let payload;
    try {
      payload = await request.clone().json();
    } catch {
      return json({ error: 'invalid_json' }, 400, origin);
    }

    if (
      !payload ||
      typeof payload !== 'object' ||
      !Array.isArray(payload.messages) ||
      payload.messages.length === 0
    ) {
      return json({ error: 'invalid_body' }, 400, origin);
    }

    // 3) Potong 1 kredit Core Node di server.
    const credit = await deductCredit(env, user.token);
    if (!credit.ok) {
      if (credit.insufficient) {
        return json({ error: 'insufficient_credits' }, 402, origin, { 'x-credit-balance': '0' });
      }
      return json({ error: 'credit_error' }, 500, origin);
    }

    // 4) Hanya sekarang request dihantar ke DeepSeek. Model dikunci di server
    // supaya klien lama yang masih menghantar nama model Groq tidak menyebabkan 400.
    const upstreamBody = JSON.stringify({
      ...payload,
      model: env.DEEPSEEK_MODEL || DEFAULT_DEEPSEEK_MODEL,
      messages: withIdentityGuard(payload.messages),
    });

    try {
      const upstream = await fetch(env.DEEPSEEK_API_URL || DEFAULT_DEEPSEEK_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: upstreamBody,
      });

      // Jangan bocorkan 401/403/404 DeepSeek sebagai 401/404 kepada UI:
      // ia masalah konfigurasi pelayan, bukan sesi pengguna.
      if (upstream.status === 401 || upstream.status === 403 || upstream.status === 404) {
        console.error('deepseek_upstream_config_error', { status: upstream.status });
        return json({ error: 'upstream_config_error' }, 502, origin, {
          'x-credit-balance': String(credit.balance),
        });
      }

      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          ...corsHeaders(origin),
          'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'x-credit-balance': String(credit.balance),
        },
      });
    } catch (err) {
      console.error('deepseek_upstream_error', { name: err?.name ?? 'Error' });
      return json({ error: 'upstream_error' }, 502, origin, {
        'x-credit-balance': String(credit.balance),
      });
    }
  },
};
