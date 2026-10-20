/**
 * POST /api/dodo/webhook
 *
 * Dodo Payments `payment.succeeded` handler.
 *
 * Financial rule:
 *   Credit the ORIGINAL package amount before tax/fee (metadata.amount_usd,
 *   product_cart unit price, or total_amount - tax) to `treasury.vant_reserve`.
 *   Never credit `total_amount` when it includes tax.
 *
 * Idempotency: `public.dodo_topup()` inserts dodo_payments.payment_id with
 * ON CONFLICT DO NOTHING and only credits when the insert wins.
 */

import {
  extractDodoPayment,
  json,
  lookupUserIdByEmail,
  preflight,
  supabaseRpc,
  verifyDodoSignature,
} from './_shared.js';

export async function onRequestOptions({ request }) {
  return preflight(request.headers.get('Origin') || '');
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  const raw = await request.text();

  const valid = await verifyDodoSignature(raw, request.headers, env.DODO_WEBHOOK_SECRET);
  if (!valid) {
    return json({ error: 'invalid_signature' }, 401, origin);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid_json' }, 400, origin);
  }

  if (body?.type !== 'payment.succeeded') {
    return json({ ok: true, ignored: String(body?.type || 'unknown') }, 200, origin);
  }

  const data = body.data && typeof body.data === 'object' ? body.data : {};
  const metadata = data.metadata && typeof data.metadata === 'object' ? data.metadata : {};
  const parsed = extractDodoPayment(data, metadata);

  if (!parsed.ok) {
    console.warn('dodo_webhook_rejected', {
      reason: parsed.error,
      payment_id: String(data.payment_id || data.id || '').slice(0, 80),
    });
    return json({ error: parsed.error }, 422, origin);
  }

  let userId = parsed.userId;
  if (!userId && parsed.email) {
    userId = await lookupUserIdByEmail(env, parsed.email);
  }

  if (!userId) {
    console.warn('dodo_webhook_unknown_user', {
      payment_id: parsed.paymentId.slice(0, 80),
      amount_usd: parsed.amountUsd,
    });
    // Return 200 so Dodo does not retry forever. The payment can be
    // reconciled manually/replayed after the user mapping is fixed.
    return json({ ok: true, ignored: 'unknown_user' }, 200, origin);
  }

  const result = await supabaseRpc(env, 'dodo_topup', {
    p_payment_id: parsed.paymentId,
    p_user_id: userId,
    p_amount_usd: parsed.amountUsd,
    p_total_usd: parsed.totalUsd,
    p_tax_usd: parsed.taxUsd,
    p_currency: parsed.currency,
    p_raw: data,
  });

  if (!result.ok) {
    console.error('dodo_webhook_credit_failed', {
      payment_id: parsed.paymentId.slice(0, 80),
      status: result.status,
    });
    return json({ error: 'credit_failed' }, 500, origin);
  }

  const credited = result.data === true;
  return json(
    {
      ok: true,
      payment_id: parsed.paymentId,
      amount_usd: parsed.amountUsd,
      tax_usd: parsed.taxUsd,
      total_usd: parsed.totalUsd,
      credited,
      duplicate: !credited,
    },
    200,
    origin,
  );
}
