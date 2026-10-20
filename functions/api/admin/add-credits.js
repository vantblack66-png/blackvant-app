/**
 * POST /api/admin/add-credits
 *
 * Body JSON:
 *   { "userId": "<uuid>", "amount": 12.34, "reason": "Private round allocation" }
 *
 * Menambah USD (2 perpuluhan) ke VANT Reserve SAHAJA. Tiada parameter wallet —
 * medan `wallet` yang berbeza daripada 'vant_reserve' ditolak supaya UI tidak
 * tersilap sangka dana masuk ke dompet lain.
 *
 * Akses: Bearer <Supabase access token> milik pengguna dengan profiles.role='admin'.
 * Setiap panggilan menulis ledger + admin_audit_log (atomik di DB).
 */

import {
  authenticate,
  callRpc,
  json,
  preflight,
  requireAdmin,
  rpcErrorResponse,
  toAdminUser,
  UUID_RE,
} from './_shared.js';

const MAX_AMOUNT = 1_000_000;

export async function onRequest(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';

  if (request.method === 'OPTIONS') return preflight(origin);

  if (request.method !== 'POST') {
    return json(
      { error: 'method_not_allowed', message: 'Guna POST untuk endpoint ini.' },
      405,
      origin,
      { Allow: 'POST, OPTIONS' },
    );
  }

  try {
    const auth = await authenticate(request, env, origin);
    if (auth.response) return auth.response;

    const admin = await requireAdmin(auth, origin);
    if (admin.response) return admin.response;

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'invalid_json', message: 'Body mesti JSON yang sah.' }, 400, origin);
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'invalid_body', message: 'Body mesti objek JSON.' }, 400, origin);
    }

    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    if (!UUID_RE.test(userId)) {
      return json({ error: 'invalid_user_id', message: 'userId mesti UUID yang sah.' }, 400, origin);
    }

    if (body.wallet !== undefined && body.wallet !== 'vant_reserve') {
      return json(
        {
          error: 'unsupported_wallet',
          message: 'Endpoint ini hanya menambah USD ke vant_reserve.',
        },
        422,
        origin,
      );
    }

    const amount = body.amount;
    if (
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.round(amount * 100) / 100 !== amount
    ) {
      return json(
        { error: 'invalid_amount', message: 'amount mesti nombor USD positif (maks 2 perpuluhan).' },
        422,
        origin,
      );
    }
    if (amount > MAX_AMOUNT) {
      return json(
        {
          error: 'amount_too_large',
          message: `Maksimum $${MAX_AMOUNT.toLocaleString('en-US')}.00 setiap panggilan.`,
        },
        422,
        origin,
      );
    }

    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 500) {
      return json(
        { error: 'invalid_reason', message: 'reason mesti 3–500 aksara.' },
        422,
        origin,
      );
    }

    const result = await callRpc(auth.config, auth.token, 'admin_add_credits', {
      p_user_id: userId,
      p_amount: amount,
      p_reason: reason,
    });
    if (!result.ok) return rpcErrorResponse(result, origin);

    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    if (!row) {
      return json({ error: 'internal_error', message: 'Kredit tidak dapat disahkan.' }, 500, origin);
    }

    return json(
      {
        user: toAdminUser(row),
        transaction: {
          id: row.ledger_id,
          userId: row.target_user_id,
          wallet: 'vant_reserve',
          amount: Number(amount),
          currency: 'USD',
          type: 'adjustment',
          reason,
          status: 'completed',
          createdAt: row.ledger_created_at,
        },
      },
      200,
      origin,
    );
  } catch (err) {
    console.error('admin_add_credits_unhandled', { name: err?.name ?? 'Error' });
    return json({ error: 'internal_error', message: 'Ralat pelayan. Cuba lagi.' }, 500, origin);
  }
}
