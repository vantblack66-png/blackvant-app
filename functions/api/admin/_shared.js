/**
 * Helper kongsi untuk Pages Functions di /api/admin/*.
 *
 * Model keselamatan (3 langkah, semua di server):
 *   1. Authorization: Bearer <Supabase access token> disahkan ke /auth/v1/user.
 *   2. Peranan dibaca dari public.profiles melalui JWT pengguna (RLS: baris sendiri).
 *   3. RPC SECURITY DEFINER itu sendiri menyemak public.is_admin() — pertahanan
 *      berlapis walaupun API ini dipintas.
 *
 * Tiada service_role key digunakan di sini. Klien tidak boleh menghantar role.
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
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(data, status = 200, origin = '', extra = {}) {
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

export function preflight(origin) {
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export function supabaseConfig(env) {
  const url = String(env?.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = String(env?.SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !key) return null;
  return { url, key };
}

function authHeaders(config, token) {
  return {
    apikey: config.key,
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Sahkan JWT Supabase. Pulangkan { user, token, config } atau { response }.
 */
export async function authenticate(request, env, origin) {
  const config = supabaseConfig(env);
  if (!config) {
    return {
      response: json(
        {
          error: 'server_misconfigured',
          message: 'SUPABASE_URL dan SUPABASE_ANON_KEY mesti diset pada Pages project.',
        },
        500,
        origin,
      ),
    };
  }

  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return { response: json({ error: 'unauthorized', message: 'Bearer token diperlukan.' }, 401, origin) };
  }

  const token = header.slice(7).trim();
  if (!token) {
    return { response: json({ error: 'unauthorized', message: 'Bearer token diperlukan.' }, 401, origin) };
  }

  let res;
  try {
    res = await fetch(`${config.url}/auth/v1/user`, { headers: authHeaders(config, token) });
  } catch {
    return { response: json({ error: 'auth_unavailable', message: 'Auth tidak dapat dihubungi.' }, 503, origin) };
  }

  if (!res.ok) {
    return { response: json({ error: 'unauthorized', message: 'Sesi tidak sah atau telah tamat.' }, 401, origin) };
  }

  const user = await res.json().catch(() => null);
  if (!user || typeof user.id !== 'string' || !user.id) {
    return { response: json({ error: 'unauthorized', message: 'Sesi tidak sah.' }, 401, origin) };
  }

  return { user, token, config };
}

/**
 * Baca role dari profiles menggunakan JWT pengguna (bukan service role).
 * Gagal tertutup (fail closed): apa-apa ralat → 403/500, bukan akses.
 */
export async function requireAdmin(auth, origin) {
  const { user, token, config } = auth;
  const query = new URLSearchParams({ select: 'role', id: `eq.${user.id}` });

  let res;
  try {
    res = await fetch(`${config.url}/rest/v1/profiles?${query.toString()}`, {
      headers: authHeaders(config, token),
    });
  } catch {
    return { response: json({ error: 'admin_check_failed', message: 'Semakan peranan gagal.' }, 503, origin) };
  }

  if (!res.ok) {
    return {
      response: json(
        {
          error: 'admin_check_failed',
          message: 'Semakan peranan gagal. Pastikan migrasi Fasa 12 telah diapply.',
        },
        503,
        origin,
      ),
    };
  }

  const rows = await res.json().catch(() => null);
  const role = Array.isArray(rows) ? rows[0]?.role : null;

  if (role !== 'admin') {
    return { response: json({ error: 'forbidden', message: 'Akses ini hanya untuk admin.' }, 403, origin) };
  }

  return { ok: true };
}

export async function callRpc(config, token, name, body) {
  let res;
  try {
    res = await fetch(`${config.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        ...authHeaders(config, token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 503, payload: null, data: null };
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  const payload = data && !Array.isArray(data) && typeof data === 'object' ? data : null;
  return { ok: res.ok, status: res.status, payload, data };
}

const RPC_ERRORS = [
  ['forbidden', 403, 'forbidden', 'Akses ini hanya untuk admin.'],
  ['user_not_found', 404, 'user_not_found', 'Tiada akaun dengan ID tersebut.'],
  ['invalid_user_id', 400, 'invalid_user_id', 'userId tidak sah.'],
  ['invalid_email', 422, 'invalid_email', 'E-mel tidak sah.'],
  ['invalid_amount', 422, 'invalid_amount', 'Amount mesti integer positif.'],
  ['amount_too_large', 422, 'amount_too_large', 'Maksimum 1,000,000 kredit setiap panggilan.'],
  ['invalid_reason', 422, 'invalid_reason', 'Reason mesti 3–500 aksara.'],
];

export function rpcErrorResponse(result, origin) {
  const message = String(result?.payload?.message ?? '');

  for (const [needle, status, error, human] of RPC_ERRORS) {
    if (message.toLowerCase().includes(needle)) {
      return json({ error, message: human }, status, origin);
    }
  }

  // Jangan bocorkan teks SQL/PostgREST kepada klien.
  console.error('admin_api_rpc_error', {
    status: result?.status ?? 0,
    code: result?.payload?.code ?? 'unknown',
  });
  return json({ error: 'internal_error', message: 'Ralat pelayan. Cuba lagi.' }, 500, origin);
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toAdminUser(row) {
  return {
    id: row.id ?? row.target_user_id,
    email: row.email ?? row.profile_email,
    displayName: row.display_name ?? row.profile_display_name ?? null,
    role: row.role ?? row.profile_role,
    createdAt: row.created_at ?? row.profile_created_at,
    balances: {
      vant_reserve: Number(row.vant_reserve ?? row.out_vant_reserve ?? 0),
      core_node: Number(row.core_node ?? row.out_core_node ?? 0),
      alpha_vault: Number(row.alpha_vault ?? row.out_alpha_vault ?? 0),
      settlement_vault: Number(row.settlement_vault ?? row.out_settlement_vault ?? 0),
    },
  };
}
