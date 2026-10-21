import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import worker from '../../worker-payments/src/index.js';

const SECRET = 'ipn-secret';
const ENV = {
  SUPABASE_URL: 'https://sb.test',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  NOWPAYMENTS_IPN_SECRET: SECRET,
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function sign(payload) {
  const sorted = Object.keys(payload)
    .sort()
    .reduce((acc, key) => {
      acc[key] = payload[key];
      return acc;
    }, {});
  return createHmac('sha512', SECRET).update(JSON.stringify(sorted)).digest('hex');
}

function webhookRequest(payload, signature) {
  return new Request('https://worker.test/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-nowpayments-sig': signature ?? sign(payload),
    },
    body: JSON.stringify(payload),
  });
}

function payload(overrides = {}) {
  return {
    payment_id: 'PAY-1',
    order_id: 'bv_order_1',
    payment_status: 'finished',
    price_amount: 50,
    price_currency: 'usd',
    ...overrides,
  };
}

function installFetch(options = {}) {
  const {
    creditResults = ['true'],
    rewardOk = true,
    rewardBody = { ok: true },
    creditThrows = false,
    rewardThrows = false,
  } = options;
  const calls = [];
  let creditIndex = 0;

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, body, headers: init.headers || {} });

    if (url.pathname === '/rest/v1/rpc/credit_topup') {
      if (creditThrows) throw new Error('network down');
      const result = creditResults[Math.min(creditIndex, creditResults.length - 1)];
      creditIndex += 1;
      if (result === 'error') return new Response('credit boom', { status: 500 });
      return new Response(result, { status: 200 });
    }

    if (url.pathname === '/rest/v1/rpc/apply_affiliate_rewards') {
      if (rewardThrows) throw new Error('network down');
      if (!rewardOk) return new Response('reward boom', { status: 500 });
      return jsonResponse(rewardBody);
    }

    if (url.pathname === '/rest/v1/rpc/activate_auto_trade_subscription') {
      return jsonResponse([
        {
          out_user_id: body?.p_user_id ?? null,
          out_payment_id: body?.p_payment_id ?? null,
          out_expires_at: '2026-11-19T00:00:00.000Z',
          out_activated: true,
          out_amount_usd: 19,
        },
      ]);
    }

    return jsonResponse({ error: 'unexpected' }, 500);
  };

  return calls;
}

async function call(request) {
  const res = await worker.fetch(request, ENV);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { res, text, json };
}

test('worker-payments webhook + affiliate rewards', async (t) => {
  await t.test('IPN berulang: kredit idempotent, bonus dipanggil dua kali tetapi DB yang menahan duplikasi', async () => {
    const calls = installFetch({ creditResults: ['true', 'false'] });
    const body = payload();

    const first = await call(webhookRequest(body));
    assert.equal(first.res.status, 200);
    assert.equal(first.json.credited, true);
    assert.deepEqual(first.json, { ok: true, credited: true });

    const second = await call(webhookRequest(body));
    assert.equal(second.res.status, 200);
    assert.equal(second.json.credited, false);

    const paths = calls.map((c) => c.path);
    assert.deepEqual(paths, [
      '/rest/v1/rpc/credit_topup',
      '/rest/v1/rpc/apply_affiliate_rewards',
      '/rest/v1/rpc/credit_topup',
      '/rest/v1/rpc/apply_affiliate_rewards',
    ]);

    const rewardCalls = calls.filter((c) => c.path === '/rest/v1/rpc/apply_affiliate_rewards');
    assert.equal(rewardCalls.length, 2);
    for (const call of rewardCalls) {
      assert.deepEqual(call.body, { p_payment_id: 'PAY-1', p_order_id: 'bv_order_1' });
    }
  });

  await t.test('status bukan finished: tiada kredit, tiada bonus', async () => {
    const calls = installFetch();
    const result = await call(webhookRequest(payload({ payment_status: 'waiting' })));
    assert.equal(result.res.status, 200);
    assert.deepEqual(result.json, { ok: true, ignored: 'waiting' });
    assert.equal(calls.length, 0);
  });

  await t.test('tandatangan salah: 401 dan tiada RPC', async () => {
    const calls = installFetch();
    const result = await call(webhookRequest(payload(), '0'.repeat(128)));
    assert.equal(result.res.status, 401);
    assert.deepEqual(result.json, { error: 'invalid_signature' });
    assert.equal(calls.length, 0);
  });

  await t.test('credit_topup gagal: 500, bonus tidak dipanggil', async () => {
    const calls = installFetch({ creditResults: ['error'] });
    const result = await call(webhookRequest(payload()));
    assert.equal(result.res.status, 500);
    assert.equal(result.json.error, 'credit_failed');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, '/rest/v1/rpc/credit_topup');
  });

  await t.test('rangkaian Supabase gagal semasa kredit: 500 JSON, bukan page Cloudflare', async () => {
    const calls = installFetch({ creditThrows: true });
    const result = await call(webhookRequest(payload()));
    assert.equal(result.res.status, 500);
    assert.deepEqual(result.json, { error: 'supabase_unavailable' });
    assert.equal(calls.length, 1);
  });

  await t.test('rangkaian Supabase gagal semasa bonus: 500 JSON untuk retry', async () => {
    const calls = installFetch({ rewardThrows: true });
    const result = await call(webhookRequest(payload()));
    assert.equal(result.res.status, 500);
    assert.deepEqual(result.json, { error: 'affiliate_reward_failed' });
    assert.deepEqual(
      calls.map((c) => c.path),
      ['/rest/v1/rpc/credit_topup', '/rest/v1/rpc/apply_affiliate_rewards'],
    );
  });

  await t.test('bonus gagal: 500 supaya NOWPayments menghantar semula IPN', async () => {
    const calls = installFetch({ rewardOk: false });
    const result = await call(webhookRequest(payload()));
    assert.equal(result.res.status, 500);
    assert.deepEqual(result.json, { error: 'affiliate_reward_failed' });
    assert.deepEqual(
      calls.map((c) => c.path),
      ['/rest/v1/rpc/credit_topup', '/rest/v1/rpc/apply_affiliate_rewards'],
    );
  });

  await t.test('langganan premium: aktifkan 30 hari tanpa kredit/affiliate', async () => {
    const userId = '11111111-1111-1111-1111-111111111111';
    const orderId = `bvsub_${userId.replace(/-/g, '')}_abc123`;
    const calls = installFetch();

    const result = await call(
      webhookRequest(payload({ payment_id: 'PAY-SUB-1', order_id: orderId, price_amount: 19 })),
    );

    assert.equal(result.res.status, 200);
    assert.equal(result.json.ok, true);
    assert.equal(result.json.subscription, true);
    assert.equal(result.json.activated, true);

    assert.deepEqual(
      calls.map((c) => c.path),
      ['/rest/v1/rpc/activate_auto_trade_subscription'],
    );
    assert.equal(calls[0].body.p_user_id, userId);
    assert.equal(calls[0].body.p_payment_id, 'PAY-SUB-1');
    assert.equal(calls[0].body.p_days, 30);
    assert.equal(calls[0].body.p_amount_usd, 19);
    assert.equal(calls[0].body.p_metadata.order_id, orderId);
  });

  await t.test('payment_id/order_id hilang: 400 tanpa RPC', async () => {
    const calls = installFetch();

    const noPayment = await call(webhookRequest(payload({ payment_id: '' })));
    assert.equal(noPayment.res.status, 400);
    assert.deepEqual(noPayment.json, { error: 'missing_payment_reference' });

    const noOrder = await call(webhookRequest(payload({ order_id: '' })));
    assert.equal(noOrder.res.status, 400);
    assert.deepEqual(noOrder.json, { error: 'missing_payment_reference' });

    assert.equal(calls.length, 0);
  });
});

test('invoice $2 (p2) diterima dan menyimpan amount_usd, bukan credits', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    if (url.pathname === '/rest/v1/payment_intents') {
      return new Response('', { status: 201 });
    }
    if (url.hostname === 'api.nowpayments.io') {
      return jsonResponse({ invoice_url: 'https://nowpayments.io/pay/p2' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/invoice', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: 'p2' }),
    }),
  );

  assert.equal(result.res.status, 200);
  assert.equal(result.json.invoice_url, 'https://nowpayments.io/pay/p2');

  const intent = calls.find((c) => c.path === '/rest/v1/payment_intents');
  assert.equal(intent.body.amount_usd, 2);
  assert.equal(intent.body.credits, 100);

  const invoice = calls.find((c) => c.host === 'api.nowpayments.io');
  assert.equal(invoice.body.price_amount, 2);
  assert.match(invoice.body.order_description, /\$2\.00/);
});

test('invoice amount $10,000 dinamik diterima tanpa had maksimum', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    if (url.pathname === '/rest/v1/payment_intents') {
      return new Response('', { status: 201 });
    }
    if (url.hostname === 'api.nowpayments.io') {
      return jsonResponse({ invoice_url: 'https://nowpayments.io/pay/10000' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/invoice', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 10000 }),
    }),
  );

  assert.equal(result.res.status, 200);
  assert.equal(result.json.invoice_url, 'https://nowpayments.io/pay/10000');

  const intent = calls.find((c) => c.path === '/rest/v1/payment_intents');
  assert.equal(intent.body.amount_usd, 10000);
  assert.equal(intent.body.credits, 500000);

  const invoice = calls.find((c) => c.host === 'api.nowpayments.io');
  assert.equal(invoice.body.price_amount, 10000);
  assert.match(invoice.body.order_description, /\$10000\.00/);
});

test('alias /api/nowpayments/invoice menerima amount dinamik dan mengatasi package', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    if (url.pathname === '/rest/v1/payment_intents') {
      return new Response('', { status: 201 });
    }
    if (url.hostname === 'api.nowpayments.io') {
      return jsonResponse({ invoice_url: 'https://nowpayments.io/pay/2500.5' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/api/nowpayments/invoice', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 2500.5, package: 'p2' }),
    }),
  );

  assert.equal(result.res.status, 200);
  const intent = calls.find((c) => c.path === '/rest/v1/payment_intents');
  assert.equal(intent.body.amount_usd, 2500.5);
  const invoice = calls.find((c) => c.host === 'api.nowpayments.io');
  assert.equal(invoice.body.price_amount, 2500.5);
});

test('invoice amount di bawah $2 ditolak sebelum invoice dicipta', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });
    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/invoice', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 1.99 }),
    }),
  );

  assert.equal(result.res.status, 422);
  assert.equal(result.json.error, 'invalid_amount');
  assert.equal(calls.some((c) => c.path === '/rest/v1/payment_intents'), false);
  assert.equal(calls.some((c) => c.host === 'api.nowpayments.io'), false);
});

test('POST /api/subscription/checkout mencipta invoice $19 tanpa payment_intents', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    if (url.hostname === 'api.nowpayments.io') {
      return jsonResponse({ invoice_url: 'https://nowpayments.io/pay/sub19' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/api/subscription/checkout', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      // Body cuba menukar jumlah; endpoint mesti memaksa pakej premium $19.
      body: JSON.stringify({ amount: 1, package: 'p2' }),
    }),
  );

  assert.equal(result.res.status, 200);
  assert.equal(result.json.checkout_url, 'https://nowpayments.io/pay/sub19');
  assert.equal(result.json.invoice_url, 'https://nowpayments.io/pay/sub19');
  assert.equal(result.json.provider, 'nowpayments');
  assert.equal(result.json.mode, 'one_time');
  assert.equal(result.json.amount_usd, 19);
  assert.equal(result.json.days, 30);

  assert.equal(calls.some((c) => c.path === '/rest/v1/payment_intents'), false);

  const invoice = calls.find((c) => c.host === 'api.nowpayments.io');
  assert.equal(invoice.body.price_amount, 19);
  assert.match(invoice.body.order_id, /^bvsub_[0-9a-f]{32}_/);
  assert.match(invoice.body.order_description, /Real Trading/);
});

test('invoice premium lama masih berfungsi dan tidak menulis payment_intents', async () => {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path: url.pathname, host: url.hostname, body });

    if (url.pathname === '/auth/v1/user') {
      return jsonResponse({ id: '11111111-1111-1111-1111-111111111111', email: 'u@test' });
    }
    if (url.hostname === 'api.nowpayments.io') {
      return jsonResponse({ invoice_url: 'https://nowpayments.io/pay/legacy-sub' });
    }
    return jsonResponse({ error: 'unexpected' }, 500);
  };

  const result = await call(
    new Request('https://worker.test/invoice', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: 'premium' }),
    }),
  );

  assert.equal(result.res.status, 200);
  assert.equal(result.json.invoice_url, 'https://nowpayments.io/pay/legacy-sub');
  assert.equal(result.json.checkout_url, 'https://nowpayments.io/pay/legacy-sub');
  assert.equal(calls.some((c) => c.path === '/rest/v1/payment_intents'), false);
});

test('IPN langganan di bawah $19 ditolak tanpa mengaktifkan akses', async () => {
  const userId = '11111111-1111-1111-1111-111111111111';
  const orderId = `bvsub_${userId.replace(/-/g, '')}_abc123`;
  const calls = installFetch();

  const result = await call(
    webhookRequest(
      payload({ payment_id: 'PAY-SUB-LOW', order_id: orderId, price_amount: 18.99 }),
    ),
  );

  assert.equal(result.res.status, 422);
  assert.deepEqual(result.json, { error: 'invalid_subscription_amount' });
  assert.equal(calls.length, 0);
});
