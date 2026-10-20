import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import {
  extractDodoPayment,
  parseUsdAmount,
  roundMoney,
  verifyDodoSignature,
} from '../../functions/api/dodo/_shared.js';

const SECRET = `whsec_${Buffer.from('dodo-test-secret').toString('base64')}`;

function b64(bytes) {
  return Buffer.from(bytes).toString('base64');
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
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  return b64(new Uint8Array(sig));
}

function headersFor(id, timestamp, signature) {
  return new Headers({
    'webhook-id': id,
    'webhook-timestamp': String(timestamp),
    'webhook-signature': `v1,${signature}`,
  });
}

test('verifyDodoSignature accepts a fresh v1 signature', async () => {
  const now = 1_790_000_000;
  const body = JSON.stringify({ type: 'payment.succeeded' });
  const sig = await sign('evt_1', now, body);

  assert.equal(
    await verifyDodoSignature(body, headersFor('evt_1', now, sig), SECRET, now),
    true,
  );
});

test('verifyDodoSignature accepts one valid signature among several', async () => {
  const now = 1_790_000_000;
  const body = JSON.stringify({ type: 'payment.succeeded' });
  const sig = await sign('evt_2', now, body);
  const headers = new Headers({
    'webhook-id': 'evt_2',
    'webhook-timestamp': String(now),
    'webhook-signature': `v1,AAAA v1,${sig}`,
  });

  assert.equal(await verifyDodoSignature(body, headers, SECRET, now), true);
});

test('verifyDodoSignature rejects tampered bodies', async () => {
  const now = 1_790_000_000;
  const body = JSON.stringify({ type: 'payment.succeeded', data: { total_amount: 250 } });
  const sig = await sign('evt_3', now, body);
  const tampered = body.replace('250', '2500');

  assert.equal(
    await verifyDodoSignature(tampered, headersFor('evt_3', now, sig), SECRET, now),
    false,
  );
});

test('verifyDodoSignature rejects stale timestamps', async () => {
  const now = 1_790_000_000;
  const old = now - 301;
  const body = JSON.stringify({ type: 'payment.succeeded' });
  const sig = await sign('evt_4', old, body);

  assert.equal(
    await verifyDodoSignature(body, headersFor('evt_4', old, sig), SECRET, now),
    false,
  );
});

test('verifyDodoSignature rejects missing headers', async () => {
  const body = '{}';
  assert.equal(await verifyDodoSignature(body, new Headers(), SECRET, 1_790_000_000), false);
});

test('extractDodoPayment credits the metadata subtotal, not the tax-inclusive total', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_1',
      total_amount: 250,
      tax: 50,
      currency: 'USD',
      metadata: { user_id: '11111111-1111-4111-8111-111111111111', amount_usd: '2.00' },
    },
    { user_id: '11111111-1111-4111-8111-111111111111', amount_usd: '2.00' },
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.amountUsd, 2);
  assert.equal(parsed.totalUsd, 2.5);
  assert.equal(parsed.taxUsd, 0.5);
  assert.equal(parsed.userId, '11111111-1111-4111-8111-111111111111');
});

test('extractDodoPayment derives tax when Dodo does not report it', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_2',
      total_amount: 250,
      currency: 'USD',
      metadata: { amount_usd: '2.00' },
    },
    { amount_usd: '2.00' },
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.amountUsd, 2);
  assert.equal(parsed.taxUsd, 0.5);
});

test('extractDodoPayment falls back to product_cart before total-tax', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_3',
      total_amount: 1080,
      tax: 80,
      currency: 'USD',
      product_cart: [{ amount: 1000, quantity: 1 }],
      metadata: {},
    },
    {},
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.amountUsd, 10);
  assert.equal(parsed.taxUsd, 0.8);
});

test('extractDodoPayment falls back to total minus tax when metadata/cart are absent', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_4',
      total_amount: 250,
      tax: 50,
      currency: 'USD',
    },
    {},
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.amountUsd, 2);
  assert.equal(parsed.taxUsd, 0.5);
});

test('extractDodoPayment never credits more than the total charged', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_5',
      total_amount: 250,
      tax: 0,
      currency: 'USD',
      metadata: { amount_usd: '3.00' },
    },
    { amount_usd: '3.00' },
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.amountUsd, 2.5);
});

test('extractDodoPayment rejects non-USD payments', () => {
  const parsed = extractDodoPayment(
    { payment_id: 'pay_6', total_amount: 250, tax: 50, currency: 'EUR' },
    {},
  );

  assert.equal(parsed.ok, false);
  assert.equal(parsed.error, 'unsupported_currency');
});

test('extractDodoPayment rejects payments without an id or total', () => {
  assert.equal(extractDodoPayment({ total_amount: 250 }, {}).error, 'missing_payment_id');
  assert.equal(extractDodoPayment({ payment_id: 'pay_7' }, {}).error, 'missing_total_amount');
});

test('extractDodoPayment ignores a malformed metadata user id', () => {
  const parsed = extractDodoPayment(
    {
      payment_id: 'pay_8',
      total_amount: 200,
      currency: 'USD',
      metadata: { user_id: 'not-a-uuid', amount_usd: '2.00' },
    },
    { user_id: 'not-a-uuid', amount_usd: '2.00' },
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.userId, null);
});

test('roundMoney keeps two decimals', () => {
  assert.equal(roundMoney(2.005), 2.01);
  assert.equal(roundMoney(2.004), 2);
  assert.equal(roundMoney('10.999'), 11);
});

test('parseUsdAmount accepts a large custom amount ($10,000)', () => {
  const parsed = parseUsdAmount(10000);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.usd, 10000);
  assert.equal(parsed.cents, 1_000_000);
});

test('parseUsdAmount has no business maximum', () => {
  for (const amount of [100000, 1_000_000, 25_000_000]) {
    const parsed = parseUsdAmount(amount);
    assert.equal(parsed.ok, true, String(amount));
    assert.equal(parsed.cents, amount * 100);
  }
});

test('parseUsdAmount accepts numeric strings and 2-decimal values', () => {
  const parsed = parseUsdAmount('2500.50');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.usd, 2500.5);
  assert.equal(parsed.cents, 250_050);
});

test('parseUsdAmount rejects below the $2 minimum', () => {
  const parsed = parseUsdAmount(1.99);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.error, 'invalid_amount');
  assert.match(parsed.message, /\$2\.00/);
});

test('parseUsdAmount rejects more than 2 decimal places', () => {
  const parsed = parseUsdAmount(10.001);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.error, 'invalid_amount');
  assert.match(parsed.message, /2 decimal/);
});

test('parseUsdAmount rejects amounts outside the safe-cent range', () => {
  const parsed = parseUsdAmount(1e21);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.error, 'invalid_amount');
  assert.match(parsed.message, /too large/);
});

test('webhook/checkout source does not log API keys, webhook secrets, or raw payloads', async () => {
  const sources = await Promise.all([
    readFile(new URL('../../functions/api/dodo/webhook.js', import.meta.url), 'utf8'),
    readFile(new URL('../../functions/api/dodo/checkout.js', import.meta.url), 'utf8'),
    readFile(new URL('../../functions/api/dodo/_shared.js', import.meta.url), 'utf8'),
  ]);
  const joined = sources.join('\n');

  assert.equal(/console\.(log|warn|error)\([^)]*(DODO_API_KEY|DODO_WEBHOOK_SECRET)/s.test(joined), false);
  assert.equal(/console\.(log|warn|error)\([^)]*\braw\b/s.test(joined), false);
  assert.equal(joined.includes('sk_live_'), false);
});
