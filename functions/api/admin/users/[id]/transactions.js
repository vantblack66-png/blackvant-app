/**
 * GET /api/admin/users/:id/transactions
 *
 * Pulangkan 50 transaksi terkini daripada public.ledger untuk pengguna :id,
 * disusun mengikut created_at menurun. Jika pengguna tiada transaksi,
 * `transactions` ialah array kosong (200), bukan 404.
 *
 * Akses: Bearer <Supabase access token> milik pengguna dengan profiles.role='admin'.
 * Tiga lapis: JWT → profiles.role di DB → public.is_admin() di dalam RPC.
 */

import {
  authenticate,
  callRpc,
  json,
  preflight,
  requireAdmin,
  rpcErrorResponse,
  UUID_RE,
} from '../../_shared.js';

const MAX_TRANSACTIONS = 50;

/** Ambil :id daripada context.params atau laluan URL (fallback). */
function userIdFrom(context) {
  const param = context.params?.id;
  if (typeof param === 'string' && param.trim()) return param.trim();

  const match = new URL(context.request.url).pathname.match(
    /\/api\/admin\/users\/([^/]+)\/transactions\/?$/,
  );
  return match ? decodeURIComponent(match[1]).trim() : '';
}

/** Peta baris RPC (snake_case) kepada bentuk kontrak (camelCase). */
function toAdminTransaction(row) {
  return {
    id: row.ledger_id ?? row.id,
    userId: row.target_user_id ?? row.user_id,
    wallet: row.wallet,
    amount: Number(row.amount ?? 0),
    type: row.ledger_type ?? row.type,
    reason: row.description ?? '',
    status: 'completed',
    createdAt: row.ledger_created_at ?? row.created_at,
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';

  if (request.method === 'OPTIONS') return preflight(origin);

  if (request.method !== 'GET') {
    return json(
      { error: 'method_not_allowed', message: 'Guna GET untuk endpoint ini.' },
      405,
      origin,
      { Allow: 'GET, OPTIONS' },
    );
  }

  try {
    const auth = await authenticate(request, env, origin);
    if (auth.response) return auth.response;

    const admin = await requireAdmin(auth, origin);
    if (admin.response) return admin.response;

    const userId = userIdFrom(context);
    if (!UUID_RE.test(userId)) {
      return json(
        { error: 'invalid_user_id', message: 'ID pengguna mesti UUID yang sah.' },
        400,
        origin,
      );
    }

    const result = await callRpc(auth.config, auth.token, 'admin_user_transactions', {
      p_user_id: userId,
      p_limit: MAX_TRANSACTIONS,
    });
    if (!result.ok) return rpcErrorResponse(result, origin);

    const rows = Array.isArray(result.data)
      ? result.data
      : result.data
        ? [result.data]
        : [];

    const transactions = rows.slice(0, MAX_TRANSACTIONS).map(toAdminTransaction);

    return json({ userId, count: transactions.length, transactions }, 200, origin);
  } catch (err) {
    console.error('admin_user_transactions_unhandled', { name: err?.name ?? 'Error' });
    return json({ error: 'internal_error', message: 'Ralat pelayan. Cuba lagi.' }, 500, origin);
  }
}
