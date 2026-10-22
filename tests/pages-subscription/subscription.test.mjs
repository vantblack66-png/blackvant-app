import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onRequestPost as subscriptionCheckout } from '../../functions/api/subscription/checkout.js';
import { onRequestPost as dodoWebhook } from '../../functions/api/dodo/webhook.js';

const SUPABASE_URL = 'https://sb.test';
const ANON_KEY = 'anon-key';
const SERVICE_KEY = 'service-key';
const USER_ID = '11111111-1111-4111-8111-111111111111';
const SECRET = `whsec_${Buffer.from('subscription-test-secret').toString('base64')}`;

const ENV = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  DODO_API_KEY: 'dodo-key',
  DODO_SUBSCRIPTION_PRODUCT_ID: 'pdt_subscription',
  DODO_WEBHOOK_SECRET: SECRET,
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installFetch(options = {}) {
  const {
    dodoOk = true,
    dodoStatus = 200,
    workerOk = true,
    activateOk = true,
  } = options;
  const calls = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    const headers = init.headers || {};
    calls.push({ path: url.pathname, host: url.hostname, search: url.search, body, headers });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: USER_ID, email: 'subscriber@test' });
    }

    if (url.hostname === 'live.dodopayments.com' && url.pathname === '/checkouts') {
      if (!dodoOk) return jsonResponse({ error: 'checkout failed' }, dodoStatus);
      return jsonResponse({
        checkout_url: 'https://checkout.dodopayments.com/session/cks_sub',
        session_id: 'cks_sub',
      });
    }

    if (
      url.hostname === 'blackvant-payments.blackvant.workers.dev' &&
      url.pathname === '/api/subscription/checkout'
    ) {
      if (!workerOk) return jsonResponse({ error: 'invoice_failed' }, 502);
      return jsonResponse({
        checkout_url: 'https://nowpayments.io/payment/sub19',
        invoice_url: 'https://nowpayments.io/payment/sub19',
        order_id: 'bvsub_abc',
        provider: 'nowpayments',
        mode: 'one_time',
      });
    }

    if (url.pathname === '/rest/v1/profiles') {
      return jsonResponse([{ id: USER_ID }]);
    }

    if (url.pathname === '/rest/v1/rpc/activate_auto_trade_subscription') {
      if (!activateOk) return jsonResponse({ message: 'boom' }, 500);
      return jsonResponse([
        {
          out_user_id: body?.p_user_id ?? null,
          out_payment_id: body?.p_payment_id ?? null,
          out_expires_at: '2026-11-20T00:00:00.000Z',
          out_activated: true,
          out_amount_usd: body?.p_amount_usd ?? 19,
        },
      ]);
    }

    if (url.pathname === '/rest/v1/rpc/dodo_topup') {
      return jsonResponse(true);
    }

    // K2: webhook top-up mesti membayar komisen affiliate selepas kredit.
    if (url.pathname === '/rest/v1/rpc/apply_affiliate_rewards_provider') {
      return jsonResponse({ ok: true, tier1: true });
    }

    return jsonResponse({ error: 'unexpected' }, 500);
  };

  return calls;
}

async function callCheckout(env = ENV, authorization = 'Bearer user-token') {
  const request = new Request('https://app.test/api/subscription/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://blackvant.space',
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body: '{}',
  });
  const response = await subscriptionCheckout({ request, env });
  const json = await response.json().catch(() => null);
  return { response, json };
}

async function sign(id, timestamp, body, secret = SECRET) {
  const rawSecret = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const key = await crypto.subtle.importKey(
    'raw',
    rawSecret,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  return Buffer.from(new Uint8Array(signature)).toString('base64');
}

async function callWebhook(payload, env = ENV) {
  const raw = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const id = `evt_${Math.random().toString(36).slice(2)}`;
  const signature = await sign(id, timestamp, raw);

  const request = new Request('https://app.test/api/dodo/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': `v1,${signature}`,
      Origin: 'https://blackvant.space',
    },
    body: raw,
  });

  const response = await dodoWebhook({ request, env });
  const json = await response.json().catch(() => null);
  return { response, json };
}

function subscriptionPayment(overrides = {}) {
  return {
    type: 'payment.succeeded',
    data: {
      payment_id: 'pay_sub_1',
      total_amount: 1900,
      tax: 0,
      currency: 'USD',
      customer: { email: 'subscriber@test' },
      metadata: {
        user_id: USER_ID,
        kind: 'subscription',
        plan: 'real_trading',
        amount_usd: '19.00',
        days: '30',
      },
      ...overrides,
    },
  };
}

test('subscription checkout memerlukan JWT', async () => {
  const calls = installFetch();
  const { response, json } = await callCheckout(ENV, null);

  assert.equal(response.status, 401);
  assert.deepEqual(json, { error: 'unauthorized' });
  assert.equal(calls.some((c) => c.host === 'live.dodopayments.com'), false);
});

test('Dodo subscription product menghasilkan checkout berulang $19', async () => {
  const calls = installFetch();
  const { response, json } = await callCheckout();

  assert.equal(response.status, 200);
  assert.equal(json.provider, 'dodo');
  assert.equal(json.mode, 'recurring');
  assert.equal(json.checkout_url, 'https://checkout.dodopayments.com/session/cks_sub');

  const dodo = calls.find((c) => c.host === 'live.dodopayments.com');
  assert.ok(dodo);
  assert.deepEqual(dodo.body.product_cart, [{ product_id: 'pdt_subscription', quantity: 1 }]);
  assert.equal(dodo.body.product_cart[0].amount, undefined);
  assert.equal(dodo.body.billing_currency, 'USD');
  assert.deepEqual(dodo.body.subscription_data, { trial_period_days: 0 });
  assert.equal(dodo.body.metadata.user_id, USER_ID);
  assert.equal(dodo.body.metadata.kind, 'subscription');
  assert.equal(dodo.body.metadata.plan, 'real_trading');
  assert.equal(dodo.body.metadata.amount_usd, '19.00');
  assert.equal(dodo.body.metadata.days, '30');
  assert.match(dodo.headers.Authorization, /^Bearer dodo-key$/);
});

test('Dodo gagal: fallback ke Worker NOWPayments', async () => {
  const calls = installFetch({ dodoOk: false, dodoStatus: 502 });
  const { response, json } = await callCheckout();

  assert.equal(response.status, 200);
  assert.equal(json.provider, 'nowpayments');
  assert.equal(json.mode, 'one_time');
  assert.equal(json.checkout_url, 'https://nowpayments.io/payment/sub19');

  const worker = calls.find((c) => c.host === 'blackvant-payments.blackvant.workers.dev');
  assert.ok(worker);
  assert.equal(worker.headers.Authorization, 'Bearer user-token');
});

test('tanpa DODO_SUBSCRIPTION_PRODUCT_ID: terus guna Worker NOWPayments', async () => {
  const calls = installFetch();
  const env = { ...ENV };
  delete env.DODO_SUBSCRIPTION_PRODUCT_ID;

  const { response, json } = await callCheckout(env);

  assert.equal(response.status, 200);
  assert.equal(json.provider, 'nowpayments');
  assert.equal(calls.some((c) => c.host === 'live.dodopayments.com'), false);
});

test('webhook payment.succeeded langganan mengaktifkan 30 hari, bukan top-up', async () => {
  const calls = installFetch();
  const { response, json } = await callWebhook(subscriptionPayment());

  assert.equal(response.status, 200);
  assert.equal(json.ok, true);
  assert.equal(json.subscription, true);
  assert.equal(json.activated, true);
  assert.equal(json.until, '2026-11-20T00:00:00.000Z');

  assert.deepEqual(
    calls.map((c) => c.path),
    ['/rest/v1/rpc/activate_auto_trade_subscription'],
  );

  const rpc = calls[0];
  assert.equal(rpc.body.p_user_id, USER_ID);
  assert.equal(rpc.body.p_payment_id, 'pay_sub_1');
  assert.equal(rpc.body.p_days, 30);
  assert.equal(rpc.body.p_amount_usd, 19);
  assert.equal(rpc.body.p_metadata.provider, 'dodo');
});

test('webhook langganan $18.99 ditolak tanpa RPC', async () => {
  const calls = installFetch();
  const payload = subscriptionPayment({
    payment_id: 'pay_sub_low',
    total_amount: 1899,
    metadata: {
      user_id: USER_ID,
      kind: 'subscription',
      plan: 'real_trading',
      amount_usd: '18.99',
    },
  });

  const { response, json } = await callWebhook(payload);

  assert.equal(response.status, 422);
  assert.deepEqual(json, { error: 'invalid_subscription_amount' });
  assert.equal(calls.length, 0);
});

test('webhook subscription.renewed memanjangkan akses menggunakan payment_id', async () => {
  const calls = installFetch();
  const payload = {
    type: 'subscription.renewed',
    data: {
      subscription_id: 'sub_123',
      payment_id: 'pay_renew_1',
      recurring_pre_tax_amount: 1900,
      currency: 'USD',
      customer: { email: 'subscriber@test' },
      metadata: { user_id: USER_ID, kind: 'subscription', plan: 'real_trading', days: '30' },
      next_billing_date: '2026-11-20T00:00:00.000Z',
    },
  };

  const { response, json } = await callWebhook(payload);

  assert.equal(response.status, 200);
  assert.equal(json.subscription, true);
  assert.equal(json.renewed, true);
  assert.equal(json.until, '2026-11-20T00:00:00.000Z');

  assert.deepEqual(
    calls.map((c) => c.path),
    ['/rest/v1/rpc/activate_auto_trade_subscription'],
  );
  assert.equal(calls[0].body.p_payment_id, 'pay_renew_1');
  assert.equal(calls[0].body.p_amount_usd, 19);
});

test('webhook top-up biasa masih mengkredit dodo_topup', async () => {
  const calls = installFetch();
  const payload = {
    type: 'payment.succeeded',
    data: {
      payment_id: 'pay_topup_1',
      total_amount: 250,
      tax: 50,
      currency: 'USD',
      customer: { email: 'subscriber@test' },
      metadata: { user_id: USER_ID, amount_usd: '2.00', source: 'blackvant' },
    },
  };

  const { response, json } = await callWebhook(payload);

  assert.equal(response.status, 200);
  assert.equal(json.credited, true);
  assert.deepEqual(
    calls.map((c) => c.path),
    ['/rest/v1/rpc/dodo_topup', '/rest/v1/rpc/apply_affiliate_rewards_provider'],
  );
  assert.equal(calls[0].body.p_amount_usd, 2);
  assert.equal(calls[0].body.p_tax_usd, 0.5);
  assert.deepEqual(calls[1].body, {
    p_provider: 'dodo',
    p_payment_id: 'pay_topup_1',
    p_user_id: USER_ID,
    p_amount_usd: 2,
  });
});

test('webhook langganan: RPC gagal memulangkan 500 untuk retry', async () => {
  installFetch({ activateOk: false });
  const { response, json } = await callWebhook(subscriptionPayment({ payment_id: 'pay_sub_fail' }));

  assert.equal(response.status, 500);
  assert.deepEqual(json, { error: 'subscription_failed' });
});
