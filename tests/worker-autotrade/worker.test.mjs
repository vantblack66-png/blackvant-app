/**
 * Ujian worker auto-trade: kripto, tandatangan Binance, endpoint, dan
 * jaminan tiada rahsia dalam log.
 *
 * Jalankan: node --test tests/worker-autotrade/worker.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../worker-autotrade/src/index.js';
import {
  encryptJson,
  decryptJson,
  hmacSha256Hex,
  apiKeyFingerprint,
} from '../../worker-autotrade/src/crypto.js';
import { assertKeyPermissions, getApiRestrictions, splitSymbol, toSpotSymbol } from '../../worker-autotrade/src/binance.js';
import { validateSignal } from '../../worker-autotrade/src/engine.js';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER = '22222222-2222-2222-2222-222222222222';
const POSITION_ID = '33333333-3333-3333-3333-333333333333';

const ENC_KEY = Buffer.alloc(32, 7).toString('base64');
const INTERNAL_SECRET = 'test-internal-secret-0123456789abcdef';
const API_KEY = 'A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R8S9T0U1V2W3X4Y5Z6';
const API_SECRET = 'z9Y8X7W6V5U4T3S2R1Q0P9O8N7M6L5K4J3I2H1G0F9E8D7C6B5A4';

const ENV = {
  SUPABASE_URL: 'https://sb.test',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  AUTOTRADE_ENCRYPTION_KEY: ENC_KEY,
  AUTOTRADE_INTERNAL_SECRET: INTERNAL_SECRET,
  AUTOTRADE_KEY_VERSION: '1',
  BINANCE_API_BASE: 'https://api.binance.com',
};

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeFetch({ rpc = {}, authUser = { id: USER_ID }, order, restrictions, ticker, hasAccess = true } = {}) {
  const calls = [];
  const rpcImpl = {
    // Lalai: pengguna mempunyai langganan aktif. Ujian gate boleh override.
    get_auto_trade_status: () => [
      {
        out_has_access: hasAccess,
        out_subscription_expires_at: hasAccess ? '2099-01-01T00:00:00Z' : '2020-01-01T00:00:00Z',
      },
    ],
    ...rpc,
  };

  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), method, body, headers: init.headers || {} });

    if (u.hostname === 'sb.test') {
      if (u.pathname === '/auth/v1/user') {
        const auth = String(init.headers?.Authorization ?? '');
        if (auth === 'Bearer user-token') return jsonRes(authUser);
        return jsonRes({ message: 'invalid token' }, 401);
      }

      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const name = u.pathname.split('/').pop();
        const fn = rpcImpl[name];
        if (!fn) return jsonRes({ message: `rpc_not_stubbed:${name}` }, 500);
        const out = fn(body);
        if (out && typeof out === 'object' && out.__status) {
          return jsonRes(out.body, out.__status);
        }
        return jsonRes(out);
      }
    }

    if (u.hostname === 'api.binance.com') {
      if (u.pathname === '/sapi/v1/account/apiRestrictions') {
        return jsonRes(
          restrictions ?? {
            enableReading: true,
            enableWithdrawals: false,
            enableInternalTransfer: false,
            permitsUniversalTransfer: false,
            enableSpotAndMarginTrading: true,
            enableFutures: false,
            enableMarginLoan: false,
            ipRestrict: false,
          },
        );
      }
      if (u.pathname === '/api/v3/order') {
        if (!order) return jsonRes({ code: -1000, msg: 'no order stub' }, 500);
        return jsonRes(order);
      }
      if (u.pathname === '/api/v3/ticker/price') {
        return jsonRes({ symbol: u.searchParams.get('symbol'), price: String(ticker ?? 100000) });
      }
    }

    return jsonRes({ message: `unexpected:${u.hostname}${u.pathname}` }, 500);
  };

  return { fetchImpl, calls };
}

function makeApp(fetchImpl) {
  return createApp({ fetchImpl });
}

function signedHeaders(raw) {
  const ts = Math.floor(Date.now() / 1000).toString();
  return hmacSha256Hex(INTERNAL_SECRET, `${ts}.${raw}`).then((sig) => ({
    'Content-Type': 'application/json',
    'X-BV-Timestamp': ts,
    'X-BV-Signature': sig,
  }));
}

function userRequest(path, init = {}) {
  return new Request(`https://auto.test${path}`, {
    ...init,
    headers: {
      Authorization: 'Bearer user-token',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function seededKey(overrides = {}) {
  const encrypted = await encryptJson({ apiKey: API_KEY, secret: API_SECRET }, ENV, USER_ID);
  return {
    out_ciphertext: encrypted.ciphertext,
    out_iv: encrypted.iv,
    out_key_version: encrypted.keyVersion,
    out_key_hint: 'Y5Z6',
    out_fingerprint: await apiKeyFingerprint(API_KEY),
    out_permissions: { read: true, trade: true, withdraw: false },
    out_revoked_at: null,
    ...overrides,
  };
}

function baseBuyOrder(overrides = {}) {
  return {
    symbol: 'BTCUSDT',
    orderId: 987654,
    clientOrderId: 'bvtestsignal000000000',
    status: 'FILLED',
    executedQty: '0.00100000',
    cummulativeQuoteQty: '100.00000000',
    fills: [
      {
        price: '100000.00000000',
        qty: '0.00100000',
        commission: '0.00000100',
        commissionAsset: 'BTC',
      },
    ],
    ...overrides,
  };
}

const BUY_SIGNAL = {
  signal_id: 'radar-2026-10-20-BTCUSDT-01',
  user_id: USER_ID,
  source: 'radar',
  action: 'BUY',
  symbol: 'BTCUSD',
  quote_amount_usd: 100,
  metadata: { reason: 'breakout', strategy: 'momentum' },
};

// ── Kripto ────────────────────────────────────────────────────────────────────

test('AES-256-GCM: round-trip, IV rawak, tiada plaintext', async () => {
  const payload = { apiKey: API_KEY, secret: API_SECRET };
  const a = await encryptJson(payload, ENV, USER_ID);
  const b = await encryptJson(payload, ENV, USER_ID);

  assert.notEqual(a.ciphertext, b.ciphertext, 'IV rawak mesti menghasilkan ciphertext berbeza');
  assert.notEqual(a.iv, b.iv);
  assert.ok(!a.ciphertext.includes(API_SECRET));
  assert.ok(!a.ciphertext.includes(API_KEY));

  const decoded = await decryptJson(
    { ciphertext: a.ciphertext, iv: a.iv, keyVersion: a.keyVersion },
    ENV,
    USER_ID,
  );
  assert.deepEqual(decoded, payload);
});

test('AES-256-GCM: AAD mengikat ciphertext kepada pengguna', async () => {
  const encrypted = await encryptJson({ apiKey: API_KEY, secret: API_SECRET }, ENV, USER_ID);
  await assert.rejects(
    decryptJson(
      { ciphertext: encrypted.ciphertext, iv: encrypted.iv, keyVersion: encrypted.keyVersion },
      ENV,
      OTHER_USER,
    ),
    /encrypted_key_invalid/,
  );
});

test('AES-256-GCM: ciphertext diubah ditolak', async () => {
  const encrypted = await encryptJson({ apiKey: API_KEY, secret: API_SECRET }, ENV, USER_ID);
  const tampered = encrypted.ciphertext.slice(0, -2) + 'AA';
  await assert.rejects(
    decryptJson(
      { ciphertext: tampered, iv: encrypted.iv, keyVersion: encrypted.keyVersion },
      ENV,
      USER_ID,
    ),
    /encrypted_key_invalid/,
  );
});

test('kunci enkripsi salah panjang ditolak', async () => {
  await assert.rejects(
    encryptJson({ apiKey: API_KEY, secret: API_SECRET }, { ...ENV, AUTOTRADE_ENCRYPTION_KEY: 'c2hvcnQ=' }, USER_ID),
    /server_misconfigured/,
  );
});

// ── Binance ───────────────────────────────────────────────────────────────────

test('permissions: withdraw=true ditolak, flag hilang ditolak', () => {
  assert.throws(
    () =>
      assertKeyPermissions({
        enableReading: true,
        enableSpotAndMarginTrading: true,
        enableWithdrawals: true,
      }),
    /api_key_withdraw_forbidden/,
  );

  assert.throws(
    () =>
      assertKeyPermissions({
        enableReading: true,
        enableSpotAndMarginTrading: true,
      }),
    /api_key_withdraw_forbidden/,
  );

  const ok = assertKeyPermissions({
    enableReading: true,
    enableSpotAndMarginTrading: true,
    enableWithdrawals: false,
    enableInternalTransfer: false,
    permitsUniversalTransfer: false,
  });
  assert.equal(ok.withdraw, false);
  assert.equal(ok.trade, true);
});

test('getApiRestrictions: -2008 invalid key → api_key_invalid 422', async () => {
  const fetchImpl = async () =>
    new Response(JSON.stringify({ code: -2008, msg: 'Invalid Api-Key ID.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });

  await assert.rejects(
    getApiRestrictions({ apiKey: API_KEY, secret: API_SECRET, env: ENV, fetchImpl }),
    (err) => {
      assert.equal(err.code, 'api_key_invalid');
      assert.equal(err.status, 422);
      return true;
    },
  );
});

test('splitSymbol memilih quote terpanjang', () => {
  assert.deepEqual(splitSymbol('BTCUSDT'), { base: 'BTC', quote: 'USDT' });
  assert.deepEqual(splitSymbol('ETHBTC'), { base: 'ETH', quote: 'BTC' });
  assert.deepEqual(splitSymbol('BTCFDUSD'), { base: 'BTC', quote: 'FDUSD' });
});

test('toSpotSymbol: platform → Binance spot, futures ditolak', () => {
  assert.equal(toSpotSymbol('BTCUSD'), 'BTCUSDT');
  assert.equal(toSpotSymbol('ETHUSD'), 'ETHUSDT');
  assert.equal(toSpotSymbol('XAUUSD'), 'PAXGUSDT');
  assert.equal(toSpotSymbol('BTCUSDT'), 'BTCUSDT');
  assert.throws(() => toSpotSymbol('XPTUSD'), /unsupported_market/);
  assert.throws(() => toSpotSymbol('SPYUSD'), /unsupported_market/);

  // 8 Forex major: Binance tiada FX — mesti ditolak dengan kod jelas,
  // bukan dihantar sebagai simbol spot yang tidak wujud.
  for (const fx of ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY']) {
    assert.throws(() => toSpotSymbol(fx), /forex_not_tradeable/, fx);
    assert.throws(() => toSpotSymbol(fx.toLowerCase()), /forex_not_tradeable/, fx);
  }

  // 22 kripto platform mesti dipetakan ke pasangan spot Binance.
  const crypto22 = {
    AVAXUSD: 'AVAXUSDT',
    DOTUSD: 'DOTUSDT',
    TRXUSD: 'TRXUSDT',
    LTCUSD: 'LTCUSDT',
    BCHUSD: 'BCHUSDT',
    NEARUSD: 'NEARUSDT',
    APTUSD: 'APTUSDT',
    SUIUSD: 'SUIUSDT',
    ARBUSD: 'ARBUSDT',
    OPUSD: 'OPUSDT',
    ATOMUSD: 'ATOMUSDT',
    INJUSD: 'INJUSDT',
    PEPEUSD: 'PEPEUSDT',
    TONUSD: 'TONUSDT',
  };
  for (const [platform, exchange] of Object.entries(crypto22)) {
    assert.equal(toSpotSymbol(platform), exchange, platform);
  }
});

// ── POST /keys ────────────────────────────────────────────────────────────────

test('POST /keys: 401 tanpa JWT', async () => {
  const { fetchImpl } = makeFetch();
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
    }),
    ENV,
  );
  assert.equal(res.status, 401);
});

test('POST /keys: langganan tidak aktif → 403 sebelum Binance dan simpan', async () => {
  let saved = false;
  const { fetchImpl, calls } = makeFetch({
    hasAccess: false,
    rpc: {
      save_binance_api_key: () => {
        saved = true;
        return true;
      },
    },
  });

  const res = await makeApp(fetchImpl).fetch(
    userRequest('/keys', {
      method: 'POST',
      body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
    }),
    ENV,
  );

  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, 'auto_trade_access_required');
  assert.equal(saved, false);
  assert.equal(calls.filter((c) => c.url.includes('binance')).length, 0);
  assert.ok(calls.some((c) => c.url.includes('/rpc/get_auto_trade_status')));
});

test('POST /connect dan /api/autotrade/connect: alias berfungsi', async () => {
  for (const path of ['/connect', '/api/autotrade/connect']) {
    let saved = false;
    const { fetchImpl } = makeFetch({
      rpc: {
        save_binance_api_key: () => {
          saved = true;
          return true;
        },
      },
    });

    const unauth = await makeApp(fetchImpl).fetch(
      new Request(`https://auto.test${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
      }),
      ENV,
    );
    assert.equal(unauth.status, 401, `${path} tanpa JWT`);

    const res = await makeApp(fetchImpl).fetch(
      userRequest(path, {
        method: 'POST',
        body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
      }),
      ENV,
    );
    assert.equal(res.status, 200, `${path} dengan JWT aktif`);
    assert.equal(saved, true);
  }
});

test('POST /keys: format tidak sah ditolak sebelum Binance', async () => {
  const { fetchImpl, calls } = makeFetch();
  const res = await makeApp(fetchImpl).fetch(
    userRequest('/keys', {
      method: 'POST',
      body: JSON.stringify({ apiKey: 'short', secret: 'x' }),
    }),
    ENV,
  );
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error, 'invalid_api_key_format');
  assert.equal(calls.filter((c) => c.url.includes('binance')).length, 0);
});

test('POST /keys: withdraw permission ditolak dan tiada simpanan', async () => {
  let saved = false;
  const { fetchImpl } = makeFetch({
    restrictions: {
      enableReading: true,
      enableSpotAndMarginTrading: true,
      enableWithdrawals: true,
      enableInternalTransfer: false,
      permitsUniversalTransfer: false,
    },
    rpc: {
      save_binance_api_key: () => {
        saved = true;
        return true;
      },
    },
  });

  const res = await makeApp(fetchImpl).fetch(
    userRequest('/keys', {
      method: 'POST',
      body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
    }),
    ENV,
  );

  assert.equal(res.status, 422);
  assert.equal((await res.json()).error, 'api_key_withdraw_forbidden');
  assert.equal(saved, false);
});

test('POST /keys: simpan ciphertext, respons tanpa rahsia, log bersih', async () => {
  let saveBody = null;
  const logs = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));

  try {
    const { fetchImpl, calls } = makeFetch({
      rpc: {
        save_binance_api_key: (body) => {
          saveBody = body;
          return true;
        },
      },
    });

    const res = await makeApp(fetchImpl).fetch(
      userRequest('/keys', {
        method: 'POST',
        body: JSON.stringify({ apiKey: API_KEY, secret: API_SECRET }),
      }),
      ENV,
    );

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.key.connected, true);
    assert.equal(body.key.hint, API_KEY.slice(-4));
    assert.equal(body.key.fingerprint, await apiKeyFingerprint(API_KEY));
    assert.equal(body.key.permissions.withdraw, false);

    const text = JSON.stringify(body);
    assert.ok(!text.includes(API_SECRET));
    assert.ok(!text.includes(API_KEY));
    assert.ok(!text.includes(saveBody.p_ciphertext));

    assert.ok(saveBody, 'RPC save mesti dipanggil');
    assert.ok(!JSON.stringify(saveBody).includes(API_SECRET));
    assert.ok(!JSON.stringify(saveBody).includes(API_KEY));

    const statusIdx = calls.findIndex((c) => c.url.includes('/rpc/get_auto_trade_status'));
    const binanceIdx = calls.findIndex((c) => c.url.includes('apiRestrictions'));
    assert.ok(statusIdx >= 0, 'status langganan mesti disemak');
    assert.ok(binanceIdx > statusIdx, 'gate langganan mesti sebelum panggilan Binance');

    const decoded = await decryptJson(
      {
        ciphertext: saveBody.p_ciphertext,
        iv: saveBody.p_iv,
        keyVersion: saveBody.p_key_version,
      },
      ENV,
      USER_ID,
    );
    assert.deepEqual(decoded, { apiKey: API_KEY, secret: API_SECRET });

    const joined = logs.join('\n');
    assert.ok(!joined.includes(API_SECRET), 'secret tidak boleh muncul dalam log');
    assert.ok(!joined.includes(API_KEY), 'API key tidak boleh muncul dalam log');
  } finally {
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  }
});

test('GET /keys: hanya metadata, tiada ciphertext', async () => {
  const key = await seededKey();
  const { fetchImpl } = makeFetch({
    rpc: {
      get_auto_trade_status: () => [
        {
          out_has_access: true,
          out_subscription_expires_at: '2026-11-20T00:00:00Z',
          out_key_connected: true,
          out_key_hint: key.out_key_hint,
          out_key_fingerprint: key.out_fingerprint,
          out_key_permissions: key.out_permissions,
          out_alpha_vault: 95,
          out_credits_per_signal: 5,
          out_open_positions: 0,
        },
      ],
    },
  });

  const res = await makeApp(fetchImpl).fetch(userRequest('/keys'), ENV);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.key.connected, true);
  assert.equal(body.key.hint, 'Y5Z6');
  const text = JSON.stringify(body);
  assert.ok(!text.includes(key.out_ciphertext));
  assert.ok(!text.includes(API_SECRET));
});

// ── POST /signal ──────────────────────────────────────────────────────────────

test('validateSignal: BUY perlukan quote_amount_usd sah', () => {
  assert.throws(() => validateSignal({ ...BUY_SIGNAL, quote_amount_usd: 0 }), /invalid_quote_amount/);
  assert.throws(() => validateSignal({ ...BUY_SIGNAL, symbol: 'btc-usdt' }), /invalid_symbol/);
  assert.throws(() => validateSignal({ ...BUY_SIGNAL, action: 'SHORT' }), /invalid_action/);
  const sell = validateSignal({ ...BUY_SIGNAL, action: 'SELL', quote_amount_usd: undefined });
  assert.equal(sell.quoteAmount, null);
  assert.equal(sell.closeReason, 'ai_take_profit');
});

test('POST /signal: HMAC salah ditolak sebelum RPC', async () => {
  const { fetchImpl, calls } = makeFetch();
  const raw = JSON.stringify(BUY_SIGNAL);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BV-Timestamp': Math.floor(Date.now() / 1000).toString(),
        'X-BV-Signature': 'deadbeef',
      },
      body: raw,
    }),
    ENV,
  );

  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

test('POST /signal: timestamp basi ditolak', async () => {
  const { fetchImpl } = makeFetch();
  const raw = JSON.stringify(BUY_SIGNAL);
  const ts = Math.floor(Date.now() / 1000 - 1000).toString();
  const sig = await hmacSha256Hex(INTERNAL_SECRET, `${ts}.${raw}`);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BV-Timestamp': ts,
        'X-BV-Signature': sig,
      },
      body: raw,
    }),
    ENV,
  );
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error, 'stale_timestamp');
});

test('POST /signal: kredit tidak cukup → 402, tiada order', async () => {
  const key = await seededKey();
  const { fetchImpl, calls } = makeFetch({
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => ({
        __status: 400,
        body: { code: 'P0001', message: 'insufficient_alpha_vault' },
      }),
    },
  });

  const raw = JSON.stringify(BUY_SIGNAL);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 402);
  assert.equal((await res.json()).error, 'insufficient_alpha_vault');
  assert.equal(calls.filter((c) => c.url.includes('api.binance.com/api/v3/order')).length, 0);
});

test('POST /signal: Forex ditolak sebelum caj kredit & order Binance', async () => {
  const key = await seededKey();
  const { fetchImpl, calls } = makeFetch({
    rpc: {
      get_binance_api_key: () => [key],
      // Jika dipanggil, ujian gagal — Forex tidak boleh dicaj.
      auto_trade_charge_signal: () => {
        throw new Error('auto_trade_charge_signal tidak sepatutnya dipanggil untuk Forex');
      },
    },
  });

  for (const symbol of ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY']) {
    const raw = JSON.stringify({ ...BUY_SIGNAL, signal_id: `forex-signal-${symbol}`, symbol });
    const headers = await signedHeaders(raw);
    const res = await makeApp(fetchImpl).fetch(
      new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
      ENV,
    );

    assert.equal(res.status, 422, symbol);
    assert.equal((await res.json()).error, 'forex_not_tradeable', symbol);
  }

  assert.equal(calls.filter((c) => c.url.includes('/api/v3/order')).length, 0);
  assert.equal(calls.filter((c) => c.url.includes('auto_trade_charge_signal')).length, 0);
});

test('POST /signal: fee tertunggak → 402, tiada order Binance', async () => {
  const key = await seededKey();
  const { fetchImpl, calls } = makeFetch({
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => ({
        __status: 400,
        body: { code: 'P0001', message: 'unpaid_auto_trade_fee' },
      }),
    },
  });

  const raw = JSON.stringify(BUY_SIGNAL);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 402);
  assert.equal((await res.json()).error, 'unpaid_auto_trade_fee');
  assert.equal(calls.filter((c) => c.url.includes('api.binance.com/api/v3/order')).length, 0);
});

test('POST /signal: BUY berjaya, caj 5, order MARKET quoteOrderQty', async () => {
  const key = await seededKey();
  const { fetchImpl, calls } = makeFetch({
    order: baseBuyOrder(),
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => [
        {
          out_signal_id: BUY_SIGNAL.signal_id,
          out_credits: 5,
          out_balance_before: 100,
          out_balance_after: 95,
          out_already_charged: false,
          out_status: 'charged',
        },
      ],
      get_open_position: () => [],
      auto_trade_open_position: () => [
        {
          out_position_id: POSITION_ID,
          out_status: 'open',
          out_already_open: false,
          out_opened_at: '2026-10-20T12:00:00Z',
        },
      ],
      touch_binance_api_key: () => null,
    },
  });

  const raw = JSON.stringify(BUY_SIGNAL);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.creditsCharged, 5);
  assert.equal(body.alphaVaultAfter, 95);
  assert.equal(body.order.side, 'BUY');
  assert.equal(body.order.avgPrice, '100000');
  assert.equal(body.order.feeUsd, '0.1');
  assert.equal(body.position.id, POSITION_ID);

  const orderCall = calls.find((c) => c.url.includes('/api/v3/order'));
  assert.ok(orderCall);
  const params = new URL(orderCall.url).searchParams;
  assert.equal(params.get('type'), 'MARKET');
  assert.equal(params.get('side'), 'BUY');
  assert.equal(params.get('symbol'), 'BTCUSDT');
  assert.equal(params.get('quoteOrderQty'), '100.00');
  assert.equal(params.get('quantity'), null);
  assert.ok(params.get('newClientOrderId').startsWith('bv'));

  // Sahkan tandatangan Binance.
  const signature = params.get('signature');
  params.delete('signature');
  const expected = await hmacSha256Hex(API_SECRET, params.toString());
  assert.equal(signature, expected);

  const openCall = calls.find((c) => c.url.endsWith('/rpc/auto_trade_open_position'));
  assert.equal(openCall.body.p_symbol, 'BTCUSDT');
  assert.equal(openCall.body.p_entry_price, '100000');
  assert.equal(openCall.body.p_quantity, '0.001');
  assert.equal(openCall.body.p_entry_fee_usd, '0.1');
});

test('POST /signal: Binance tolak → refund 5 kredit + signal failed', async () => {
  const key = await seededKey();
  const refunds = [];
  const failures = [];
  const { fetchImpl } = makeFetch({
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => [
        {
          out_signal_id: BUY_SIGNAL.signal_id,
          out_credits: 5,
          out_balance_before: 100,
          out_balance_after: 95,
          out_already_charged: false,
          out_status: 'charged',
        },
      ],
      get_open_position: () => [],
      auto_trade_refund_signal: (body) => {
        refunds.push(body);
        return [{ out_refunded: true, out_credits: 5, out_balance_after: 100 }];
      },
      auto_trade_fail_signal: (body) => {
        failures.push(body);
        return true;
      },
    },
    order: undefined,
  });

  // Buat Binance memulangkan ralat -2010.
  const originalFetch = fetchImpl;
  const wrapped = async (url, init) => {
    if (String(url).includes('/api/v3/order')) {
      return jsonRes({ code: -2010, msg: 'Account has insufficient balance for requested action.' }, 400);
    }
    return originalFetch(url, init);
  };

  const raw = JSON.stringify(BUY_SIGNAL);
  const headers = await signedHeaders(raw);
  const res = await makeApp(wrapped).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.error, 'exchange_insufficient_balance');
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].p_reason, 'exchange_insufficient_balance');
  assert.equal(failures.length, 1);
});

test('POST /signal: signal sudah diproses tidak hantar order kedua', async () => {
  const key = await seededKey();
  const { fetchImpl, calls } = makeFetch({
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => [
        {
          out_signal_id: BUY_SIGNAL.signal_id,
          out_credits: 5,
          out_balance_before: 100,
          out_balance_after: 95,
          out_already_charged: true,
          out_status: 'executed',
        },
      ],
    },
  });

  const raw = JSON.stringify(BUY_SIGNAL);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, 'duplicate_signal');
  assert.equal(calls.filter((c) => c.url.includes('/api/v3/order')).length, 0);
});

test('POST /signal: SELL menutup posisi, fee 10% direkod', async () => {
  const key = await seededKey();
  const closeCalls = [];
  const { fetchImpl, calls } = makeFetch({
    order: {
      symbol: 'BTCUSDT',
      orderId: 555,
      clientOrderId: 'bvtestsell0000000000',
      status: 'FILLED',
      executedQty: '0.5',
      cummulativeQuoteQty: '55000',
      fills: [
        { price: '110000', qty: '0.5', commission: '0.05', commissionAsset: 'USDT' },
      ],
    },
    rpc: {
      get_binance_api_key: () => [key],
      auto_trade_charge_signal: () => [
        {
          out_signal_id: 'radar-2026-10-20-BTCUSDT-02',
          out_credits: 5,
          out_balance_before: 95,
          out_balance_after: 90,
          out_already_charged: false,
          out_status: 'charged',
        },
      ],
      get_open_position: () => [
        {
          out_id: POSITION_ID,
          out_user_id: USER_ID,
          out_signal_id: 'radar-2026-10-20-BTCUSDT-01',
          out_symbol: 'BTCUSDT',
          out_side: 'BUY',
          out_status: 'open',
          out_allocated_credits: 0,
          out_entry_price: '100000',
          out_quantity: '0.5',
          out_entry_fee_usd: '0.05',
          out_opened_at: '2026-10-20T12:00:00Z',
        },
      ],
      auto_trade_close_position: (body) => {
        closeCalls.push(body);
        return [
          {
            out_position_id: POSITION_ID,
            out_status: 'closed',
            out_gross_pnl_usd: '5000',
            out_net_pnl_usd: '4999.90',
            out_performance_fee_usd: '1499.97',
            out_trader_share_usd: '3499.93',
            out_trader_balance_usd: '3499.93',
            out_platform_balance_usd: '1499.97',
            out_already_closed: false,
            out_closed_at: '2026-10-20T12:05:00Z',
          },
        ];
      },
      touch_binance_api_key: () => null,
    },
  });

  const sell = { ...BUY_SIGNAL, action: 'SELL', signal_id: 'radar-2026-10-20-BTCUSDT-02' };
  delete sell.quote_amount_usd;
  const raw = JSON.stringify(sell);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
    ENV,
  );

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.action, 'SELL');
  assert.equal(body.settlement.performanceFeeUsd, 1499.97);
  assert.equal(body.settlement.traderShareUsd, 3499.93);
  assert.equal(body.settlement.traderBalanceUsd, 3499.93);

  const orderCall = calls.find((c) => c.url.includes('/api/v3/order'));
  const params = new URL(orderCall.url).searchParams;
  assert.equal(params.get('side'), 'SELL');
  assert.equal(params.get('symbol'), 'BTCUSDT');
  assert.equal(params.get('quantity'), '0.5');
  assert.equal(params.get('quoteOrderQty'), null);

  assert.equal(closeCalls.length, 1);
  assert.equal(closeCalls[0].p_close_reason, 'ai_take_profit');
  assert.equal(closeCalls[0].p_exit_price, '110000');
  assert.equal(closeCalls[0].p_exit_fee_usd, '0.05');
});

// ── Stop pengguna ─────────────────────────────────────────────────────────────

test('POST /positions/:id/close: harga klien diabaikan, guna fill Binance', async () => {
  const key = await seededKey();
  const closeCalls = [];
  const { fetchImpl } = makeFetch({
    order: {
      symbol: 'BTCUSDT',
      orderId: 777,
      clientOrderId: 'bvclose0000000000000',
      status: 'FILLED',
      executedQty: '0.5',
      cummulativeQuoteQty: '55000',
      fills: [{ price: '110000', qty: '0.5', commission: '0.05', commissionAsset: 'USDT' }],
    },
    rpc: {
      get_binance_api_key: () => [key],
      get_position: () => [
        {
          out_id: POSITION_ID,
          out_user_id: USER_ID,
          out_signal_id: 'radar-2026-10-20-BTCUSDT-01',
          out_symbol: 'BTCUSDT',
          out_side: 'BUY',
          out_status: 'open',
          out_allocated_credits: 0,
          out_entry_price: '100000',
          out_quantity: '0.5',
          out_entry_fee_usd: '0.05',
          out_opened_at: '2026-10-20T12:00:00Z',
          out_closed_at: null,
        },
      ],
      auto_trade_close_position: (body) => {
        closeCalls.push(body);
        return [
          {
            out_position_id: POSITION_ID,
            out_status: 'closed',
            out_gross_pnl_usd: '5000',
            out_net_pnl_usd: '4999.95',
            out_performance_fee_usd: '1499.985',
            out_trader_share_usd: '3499.965',
            out_trader_balance_usd: '3499.96',
            out_platform_balance_usd: '1499.985',
            out_already_closed: false,
            out_closed_at: '2026-10-20T12:05:00Z',
          },
        ];
      },
      touch_binance_api_key: () => null,
    },
  });

  const res = await makeApp(fetchImpl).fetch(
    userRequest(`/positions/${POSITION_ID}/close`, {
      method: 'POST',
      body: JSON.stringify({ exit_price: 999999 }),
    }),
    ENV,
  );

  assert.equal(res.status, 200);
  assert.equal(closeCalls.length, 1);
  assert.equal(closeCalls[0].p_exit_price, '110000');
  assert.equal(closeCalls[0].p_close_reason, 'user_stop');
  assert.equal(closeCalls[0].p_exit_fee_usd, '0.05');
});

test('POST /positions/:id/close: posisi pengguna lain → 404', async () => {
  const { fetchImpl } = makeFetch({
    rpc: {
      get_position: () => [
        {
          out_id: POSITION_ID,
          out_user_id: OTHER_USER,
          out_status: 'open',
          out_symbol: 'BTCUSDT',
          out_quantity: '0.5',
        },
      ],
    },
  });

  const res = await makeApp(fetchImpl).fetch(
    userRequest(`/positions/${POSITION_ID}/close`, { method: 'POST', body: '{}' }),
    ENV,
  );
  assert.equal(res.status, 404);
});

test('POST /positions/:id/close: posisi sudah ditutup → idempotent, tiada order', async () => {
  const { fetchImpl, calls } = makeFetch({
    rpc: {
      get_position: () => [
        {
          out_id: POSITION_ID,
          out_user_id: USER_ID,
          out_status: 'closed',
          out_symbol: 'BTCUSDT',
          out_quantity: '0.5',
          out_gross_pnl_usd: '20',
          out_net_pnl_usd: '19.5',
          out_performance_fee_usd: '5.85',
          out_trader_share_usd: '13.65',
          out_trader_balance_usd: '13.65',
          out_fee_incomplete: false,
          out_closed_at: '2026-10-20T12:05:00Z',
        },
      ],
    },
  });

  const res = await makeApp(fetchImpl).fetch(
    userRequest(`/positions/${POSITION_ID}/close`, { method: 'POST', body: '{}' }),
    ENV,
  );

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.settlement.alreadyClosed, true);
  assert.equal(body.settlement.performanceFeeUsd, 5.85);
  assert.equal(body.settlement.traderShareUsd, 13.65);
  assert.equal(body.settlement.traderBalanceUsd, 13.65);
  assert.equal(body.order, null);
  assert.equal(calls.filter((c) => c.url.includes('/api/v3/order')).length, 0);
});

// ── Langganan ─────────────────────────────────────────────────────────────────

test('POST /subscription/activate: HMAC sah mengaktifkan, respons tepat', async () => {
  let body = null;
  const { fetchImpl } = makeFetch({
    rpc: {
      activate_auto_trade_subscription: (b) => {
        body = b;
        return [
          {
            out_user_id: USER_ID,
            out_payment_id: 'pay_123',
            out_expires_at: '2026-11-19T12:00:00Z',
            out_activated: true,
            out_amount_usd: 19,
          },
        ];
      },
    },
  });

  const payload = { user_id: USER_ID, payment_id: 'pay_123', days: 30, amount_usd: 19 };
  const raw = JSON.stringify(payload);
  const headers = await signedHeaders(raw);
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/subscription/activate', {
      method: 'POST',
      headers,
      body: raw,
    }),
    ENV,
  );

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.activated, true);
  assert.equal(data.expiresAt, '2026-11-19T12:00:00Z');
  assert.equal(body.p_payment_id, 'pay_123');
  assert.equal(body.p_amount_usd, 19);
});

test('POST /subscription/activate: HMAC salah → 401 tanpa RPC', async () => {
  const { fetchImpl, calls } = makeFetch();
  const raw = JSON.stringify({ user_id: USER_ID, payment_id: 'pay_123' });
  const res = await makeApp(fetchImpl).fetch(
    new Request('https://auto.test/subscription/activate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BV-Timestamp': Math.floor(Date.now() / 1000).toString(),
        'X-BV-Signature': 'nope',
      },
      body: raw,
    }),
    ENV,
  );
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

// ── Log keseluruhan ──────────────────────────────────────────────────────────

test('aliran penuh: tiada API key/secret dalam sebarang log', async () => {
  const key = await seededKey();
  const logs = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));

  try {
    const { fetchImpl } = makeFetch({
      order: baseBuyOrder(),
      rpc: {
        get_binance_api_key: () => [key],
        auto_trade_charge_signal: () => [
          {
            out_signal_id: BUY_SIGNAL.signal_id,
            out_credits: 5,
            out_balance_before: 100,
            out_balance_after: 95,
            out_already_charged: false,
            out_status: 'charged',
          },
        ],
        get_open_position: () => [],
        auto_trade_open_position: () => [
          { out_position_id: POSITION_ID, out_status: 'open', out_already_open: false },
        ],
        touch_binance_api_key: () => null,
      },
    });

    const raw = JSON.stringify(BUY_SIGNAL);
    const headers = await signedHeaders(raw);
    const res = await makeApp(fetchImpl).fetch(
      new Request('https://auto.test/signal', { method: 'POST', headers, body: raw }),
      ENV,
    );
    assert.equal(res.status, 200);
  } finally {
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  }

  const joined = logs.join('\n');
  assert.ok(!joined.includes(API_KEY));
  assert.ok(!joined.includes(API_SECRET));
});
