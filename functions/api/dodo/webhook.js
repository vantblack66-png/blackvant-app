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
  isSubscriptionMetadata,
  isUuid,
  json,
  lookupUserIdByEmail,
  preflight,
  roundMoney,
  subscriptionDays,
  supabaseRpc,
  verifyDodoSignature,
} from './_shared.js';

const SUBSCRIPTION_USD = 19;
const SUBSCRIPTION_DAYS = 30;

async function resolveSubscriptionUser(env, metadata, email) {
  for (const key of ['user_id', 'userId', 'supabase_user_id']) {
    if (isUuid(metadata?.[key])) return metadata[key];
  }
  return lookupUserIdByEmail(
    env,
    String(email || '').trim().toLowerCase() || null,
  );
}

async function activateSubscription(env, userId, paymentId, amountUsd, days, metadata) {
  const result = await supabaseRpc(env, 'activate_auto_trade_subscription', {
    p_user_id: userId,
    p_payment_id: paymentId,
    p_days: days,
    p_amount_usd: amountUsd,
    p_metadata: { ...metadata, provider: 'dodo' },
  });

  if (!result.ok) return { ok: false, status: result.status };

  const row = Array.isArray(result.data) ? result.data[0] : result.data;
  return {
    ok: true,
    until: row?.out_expires_at ?? null,
    activated: row?.out_activated === true,
  };
}

/**
 * `subscription.renewed` — setiap bayaran berulang. `payment_id` ialah ID
 * bayaran yang memperbaharui langganan; gunakan ID yang sama dengan
 * `payment.succeeded` supaya RPC idempotent tidak memanjangkan dua kali.
 */
async function handleSubscriptionRenewed(env, data, origin) {
  const metadata = data?.metadata && typeof data.metadata === 'object' ? data.metadata : {};
  const paymentId = String(data?.payment_id || '').trim();
  if (!paymentId) {
    return json({ ok: true, ignored: 'missing_payment_id' }, 200, origin);
  }

  const amountCents = Number(data?.recurring_pre_tax_amount);
  const amountUsd = Number.isFinite(amountCents) && amountCents > 0
    ? roundMoney(amountCents / 100)
    : SUBSCRIPTION_USD;

  if (amountUsd + 0.009 < SUBSCRIPTION_USD) {
    return json({ ok: true, ignored: 'below_subscription_price' }, 200, origin);
  }

  const userId = await resolveSubscriptionUser(env, metadata, data?.customer?.email);
  if (!userId) {
    return json({ ok: true, ignored: 'unknown_user' }, 200, origin);
  }

  const result = await activateSubscription(
    env,
    userId,
    paymentId,
    amountUsd,
    subscriptionDays(metadata, SUBSCRIPTION_DAYS),
    {
      event: 'subscription.renewed',
      subscription_id: String(data?.subscription_id || '').slice(0, 160) || null,
      next_billing_date: data?.next_billing_date ?? null,
    },
  );

  if (!result.ok) {
    console.error('dodo_subscription_renewal_failed', {
      payment_id: paymentId.slice(0, 80),
      status: result.status,
    });
    return json({ error: 'subscription_failed' }, 500, origin);
  }

  return json(
    {
      ok: true,
      subscription: true,
      renewed: true,
      activated: result.activated,
      until: result.until,
      payment_id: paymentId,
    },
    200,
    origin,
  );
}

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
    if (String(body?.type || '') === 'subscription.renewed') {
      const renewal = body.data && typeof body.data === 'object' ? body.data : {};
      return handleSubscriptionRenewed(env, renewal, origin);
    }
    return json({ ok: true, ignored: String(body?.type || 'unknown') }, 200, origin);
  }

  const data = body.data && typeof body.data === 'object' ? body.data : {};
  const metadata = data.metadata && typeof data.metadata === 'object' ? data.metadata : {};
  const isSubscription =
    isSubscriptionMetadata(metadata) || Boolean(String(data.subscription_id || '').trim());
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

  if (isSubscription) {
    if (parsed.amountUsd + 0.009 < SUBSCRIPTION_USD) {
      console.warn('dodo_subscription_amount_rejected', {
        payment_id: parsed.paymentId.slice(0, 80),
        amount_usd: parsed.amountUsd,
      });
      return json({ error: 'invalid_subscription_amount' }, 422, origin);
    }

    const subscription = await activateSubscription(
      env,
      userId,
      parsed.paymentId,
      parsed.amountUsd,
      subscriptionDays(metadata, SUBSCRIPTION_DAYS),
      {
        event: 'payment.succeeded',
        order_id: metadata.order_id ?? null,
        subscription_id:
          String(data.subscription_id || metadata.subscription_id || '').slice(0, 160) || null,
      },
    );

    if (!subscription.ok) {
      console.error('dodo_subscription_activation_failed', {
        payment_id: parsed.paymentId.slice(0, 80),
        status: subscription.status,
      });
      return json({ error: 'subscription_failed' }, 500, origin);
    }

    return json(
      {
        ok: true,
        subscription: true,
        payment_id: parsed.paymentId,
        amount_usd: parsed.amountUsd,
        until: subscription.until,
        activated: subscription.activated,
        duplicate: subscription.activated === false,
      },
      200,
      origin,
    );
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

  // Komisen affiliate mesti dijalankan selepas kredit berjaya — termasuk pada
  // IPN berulang (credited === false) supaya bonus yang gagal pada percubaan
  // pertama boleh dipulihkan. RPC itu idempotent melalui
  // affiliate_reward_events UNIQUE(payment_id, kind) dan ia juga menetapkan
  // profiles.has_topped_up = true untuk pembayar.
  const reward = await supabaseRpc(env, 'apply_affiliate_rewards_provider', {
    p_provider: 'dodo',
    p_payment_id: parsed.paymentId,
    p_user_id: userId,
    p_amount_usd: parsed.amountUsd,
  });

  if (!reward.ok) {
    console.error('dodo_affiliate_reward_failed', {
      payment_id: parsed.paymentId.slice(0, 80),
      status: reward.status,
    });
    return json({ error: 'affiliate_reward_failed' }, 500, origin);
  }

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
