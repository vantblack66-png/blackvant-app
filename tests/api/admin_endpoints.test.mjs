import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequest as usersHandler } from '../../functions/api/admin/users.js';
import { onRequest as addCreditsHandler } from '../../functions/api/admin/add-credits.js';
import { onRequest as transactionsHandler } from '../../functions/api/admin/users/[id]/transactions.js';
import { onRequest as middleware } from '../../functions/_middleware.js';

const ENV = { SUPABASE_URL: 'https://sb.test', SUPABASE_ANON_KEY: 'anon-key' };
const ADMIN_ID = '11111111-1111-1111-1111-111111111111';
const USER_ID = '22222222-2222-2222-2222-222222222222';

const GET_ROW = {
  id: USER_ID,
  email: 'u1@bv.test',
  display_name: 'U1',
  role: 'user',
  created_at: '2026-01-02T03:04:05.000Z',
  vant_reserve: 100,
  core_node: 50,
  alpha_vault: 25,
  settlement_vault: 5,
};

const CREDIT_ROW = {
  ledger_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  ledger_created_at: '2026-10-20T00:00:00.000Z',
  target_user_id: USER_ID,
  profile_email: 'u1@bv.test',
  profile_display_name: 'U1',
  profile_role: 'user',
  profile_created_at: '2026-01-02T03:04:05.000Z',
  balance_before: 100,
  balance_after: 600,
  out_vant_reserve: 612.34,
  out_core_node: 50,
  out_alpha_vault: 25,
  out_settlement_vault: 5,
};

const TX_ROWS = Array.from({ length: 55 }, (_, i) => ({
  ledger_id: `bbbbbbbb-bbbb-bbbb-bbbb-${String(i + 1).padStart(12, '0')}`,
  target_user_id: USER_ID,
  wallet: i % 2 === 0 ? 'core_node' : 'vant_reserve',
  amount: i === 0 ? 12.34 : 55 - i,
  ledger_type: 'adjustment',
  description: i === 0 ? null : `tx ${55 - i}`,
  ledger_created_at: new Date(Date.UTC(2026, 0, 1, 0, 55 - i)).toISOString(),
}));

function resp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installFetch(options = {}) {
  const {
    role = 'admin',
    searchRows = [],
    creditRow = null,
    txRows = [],
    authFail = false,
    rpcResponse = null,
  } = options;
  const calls = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    let body = null;
    if (init.body) {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = null;
      }
    }
    calls.push({
      path: url.pathname,
      search: url.search,
      method: init.method || 'GET',
      body,
      headers: init.headers || {},
    });

    if (url.pathname === '/auth/v1/user') {
      if (authFail) return resp({ message: 'invalid jwt' }, 401);
      const token = String(init.headers?.Authorization || '').replace(/^Bearer /, '');
      if (token === 'admin-token') return resp({ id: ADMIN_ID });
      if (token === 'user-token') return resp({ id: USER_ID });
      return resp({ message: 'invalid jwt' }, 401);
    }

    if (url.pathname === '/rest/v1/profiles') {
      return resp([{ role }]);
    }

    if (url.pathname === '/rest/v1/rpc/admin_search_user') {
      if (rpcResponse) return rpcResponse;
      return resp(searchRows);
    }

    if (url.pathname === '/rest/v1/rpc/admin_add_credits') {
      if (rpcResponse) return rpcResponse;
      return resp(creditRow ? [creditRow] : []);
    }

    if (url.pathname === '/rest/v1/rpc/admin_user_transactions') {
      if (rpcResponse) return rpcResponse;
      return resp(txRows);
    }

    return resp({ message: 'not found' }, 404);
  };

  return calls;
}

function request(path, { method = 'GET', token, body, rawBody, origin } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;

  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    headers['Content-Type'] = 'application/json';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  return new Request(`https://app.test${path}`, { method, headers, body: payload });
}

async function call(handler, path, opts, env = ENV, params) {
  const res = await handler({ request: request(path, opts), env, params });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { res, json };
}

test('GET /api/admin/users', async (t) => {
  await t.test('OPTIONS → 204 + CORS untuk origin sah', async () => {
    installFetch();
    const { res } = await call(usersHandler, '/api/admin/users', {
      method: 'OPTIONS',
      origin: 'https://blackvant.space',
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://blackvant.space');
  });

  await t.test('tanpa token → 401', async () => {
    const calls = installFetch();
    const { res, json } = await call(usersHandler, '/api/admin/users?email=u1@bv.test');
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
    assert.equal(calls.length, 0);
  });

  await t.test('token tidak sah → 401', async () => {
    installFetch({ authFail: true });
    const { res, json } = await call(usersHandler, '/api/admin/users?email=u1@bv.test', {
      token: 'bad-token',
    });
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
  });

  await t.test('bukan admin → 403 dan RPC tidak dipanggil', async () => {
    const calls = installFetch({ role: 'user' });
    const { res, json } = await call(usersHandler, '/api/admin/users?email=u1@bv.test', {
      token: 'user-token',
    });
    assert.equal(res.status, 403);
    assert.equal(json.error, 'forbidden');
    assert.equal(calls.some((c) => c.path.includes('/rpc/')), false);
  });

  await t.test('tanpa email → 400', async () => {
    installFetch();
    const { res, json } = await call(usersHandler, '/api/admin/users', { token: 'admin-token' });
    assert.equal(res.status, 400);
    assert.equal(json.error, 'missing_email');
  });

  await t.test('email tiada → 404', async () => {
    installFetch({ searchRows: [] });
    const { res, json } = await call(usersHandler, '/api/admin/users?email=tiada@bv.test', {
      token: 'admin-token',
    });
    assert.equal(res.status, 404);
    assert.equal(json.error, 'user_not_found');
  });

  await t.test('admin → 200 dengan profil & baki', async () => {
    const calls = installFetch({ searchRows: [GET_ROW] });
    const { res, json } = await call(usersHandler, '/api/admin/users?email=U1@bv.test', {
      token: 'admin-token',
    });
    assert.equal(res.status, 200);
    assert.deepEqual(json.user, {
      id: USER_ID,
      email: 'u1@bv.test',
      displayName: 'U1',
      role: 'user',
      createdAt: '2026-01-02T03:04:05.000Z',
      balances: { vant_reserve: 100, core_node: 50, alpha_vault: 25, settlement_vault: 5 },
    });
    const rpc = calls.find((c) => c.path === '/rest/v1/rpc/admin_search_user');
    assert.deepEqual(rpc.body, { p_email: 'U1@bv.test' });
    assert.equal(res.headers.get('cache-control'), 'no-store');

    const authCall = calls.find((c) => c.path === '/auth/v1/user');
    assert.equal(authCall.headers.apikey, 'anon-key');
    assert.equal(authCall.headers.Authorization, 'Bearer admin-token');

    const roleCall = calls.find((c) => c.path === '/rest/v1/profiles');
    assert.equal(roleCall.search, `?select=role&id=eq.${ADMIN_ID}`);
    assert.equal(roleCall.headers.Authorization, 'Bearer admin-token');
  });

  await t.test('Origin tidak dibenarkan → tiada ACAO', async () => {
    installFetch({ searchRows: [GET_ROW] });
    const { res } = await call(usersHandler, '/api/admin/users?email=u1@bv.test', {
      token: 'admin-token',
      origin: 'https://evil.example',
    });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  await t.test('env tidak lengkap → 500', async () => {
    installFetch();
    const { res, json } = await call(
      usersHandler,
      '/api/admin/users?email=u1@bv.test',
      { token: 'admin-token' },
      { SUPABASE_URL: 'https://sb.test' },
    );
    assert.equal(res.status, 500);
    assert.equal(json.error, 'server_misconfigured');
  });
});

test('POST /api/admin/add-credits', async (t) => {
  const validBody = { userId: USER_ID, amount: 12.34, reason: 'Private round allocation' };

  await t.test('GET → 405', async () => {
    installFetch();
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {});
    assert.equal(res.status, 405);
    assert.equal(json.error, 'method_not_allowed');
    assert.equal(res.headers.get('allow'), 'POST, OPTIONS');
  });

  await t.test('bukan admin → 403', async () => {
    const calls = installFetch({ role: 'user' });
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'user-token',
      body: validBody,
    });
    assert.equal(res.status, 403);
    assert.equal(json.error, 'forbidden');
    assert.equal(calls.some((c) => c.path.includes('/rpc/')), false);
  });

  await t.test('JSON rosak → 400', async () => {
    installFetch();
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'admin-token',
      rawBody: '{not json',
    });
    assert.equal(res.status, 400);
    assert.equal(json.error, 'invalid_json');
  });

  await t.test('userId bukan UUID → 400', async () => {
    installFetch();
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'admin-token',
      body: { ...validBody, userId: 'usr_123' },
    });
    assert.equal(res.status, 400);
    assert.equal(json.error, 'invalid_user_id');
  });

  for (const [name, patch, expected] of [
    ['amount 3 perpuluhan → 422', { amount: 1.555 }, 'invalid_amount'],
    ['amount sifar → 422', { amount: 0 }, 'invalid_amount'],
    ['amount negatif → 422', { amount: -10 }, 'invalid_amount'],
    ['amount > 1,000,000 → 422', { amount: 1_000_001 }, 'amount_too_large'],
    ['reason pendek → 422', { reason: 'ab' }, 'invalid_reason'],
    ['wallet lain → 422', { wallet: 'core_node' }, 'unsupported_wallet'],
  ]) {
    await t.test(name, async () => {
      installFetch();
      const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
        method: 'POST',
        token: 'admin-token',
        body: { ...validBody, ...patch },
      });
      assert.equal(res.status, 422);
      assert.equal(json.error, expected);
    });
  }

  await t.test('admin → 200, kredit ke vant_reserve + transaksi', async () => {
    const calls = installFetch({ creditRow: CREDIT_ROW });
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'admin-token',
      body: { ...validBody, reason: '  Private round allocation  ' },
    });
    assert.equal(res.status, 200);
    assert.equal(json.user.balances.vant_reserve, 612.34);
    assert.deepEqual(json.transaction, {
      id: CREDIT_ROW.ledger_id,
      userId: USER_ID,
      wallet: 'vant_reserve',
      amount: 12.34,
      currency: 'USD',
      type: 'adjustment',
      reason: 'Private round allocation',
      status: 'completed',
      createdAt: '2026-10-20T00:00:00.000Z',
    });
    const rpc = calls.find((c) => c.path === '/rest/v1/rpc/admin_add_credits');
    assert.deepEqual(rpc.body, {
      p_user_id: USER_ID,
      p_amount: 12.34,
      p_reason: 'Private round allocation',
    });
  });

  await t.test('RPC user_not_found → 404', async () => {
    installFetch({
      rpcResponse: resp({ code: 'P0002', message: 'user_not_found' }, 404),
    });
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'admin-token',
      body: validBody,
    });
    assert.equal(res.status, 404);
    assert.equal(json.error, 'user_not_found');
  });

  await t.test('RPC forbidden (pertahanan DB) → 403', async () => {
    installFetch({
      rpcResponse: resp({ code: '42501', message: 'forbidden' }, 403),
    });
    const { res, json } = await call(addCreditsHandler, '/api/admin/add-credits', {
      method: 'POST',
      token: 'admin-token',
      body: validBody,
    });
    assert.equal(res.status, 403);
    assert.equal(json.error, 'forbidden');
  });
});

test('GET /api/admin/users/:id/transactions', async (t) => {
  const PATH = `/api/admin/users/${USER_ID}/transactions`;
  const PARAMS = { id: USER_ID };

  await t.test('OPTIONS → 204 + CORS untuk origin sah', async () => {
    installFetch();
    const { res } = await call(
      transactionsHandler,
      PATH,
      { method: 'OPTIONS', origin: 'https://blackvant.space' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://blackvant.space');
  });

  await t.test('tanpa token → 401', async () => {
    const calls = installFetch();
    const { res, json } = await call(transactionsHandler, PATH, {}, ENV, PARAMS);
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
    assert.equal(calls.length, 0);
  });

  await t.test('token tidak sah → 401', async () => {
    installFetch({ authFail: true });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'bad-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
  });

  await t.test('bukan admin → 403 dan RPC tidak dipanggil', async () => {
    const calls = installFetch({ role: 'user', txRows: TX_ROWS });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'user-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 403);
    assert.equal(json.error, 'forbidden');
    assert.equal(calls.some((c) => c.path.includes('/rpc/')), false);
  });

  await t.test('POST → 405', async () => {
    installFetch();
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { method: 'POST', token: 'admin-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 405);
    assert.equal(json.error, 'method_not_allowed');
    assert.equal(res.headers.get('allow'), 'GET, OPTIONS');
  });

  await t.test('id bukan UUID → 400 dan RPC tidak dipanggil', async () => {
    const calls = installFetch();
    const { res, json } = await call(
      transactionsHandler,
      '/api/admin/users/usr_123/transactions',
      { token: 'admin-token' },
      ENV,
      { id: 'usr_123' },
    );
    assert.equal(res.status, 400);
    assert.equal(json.error, 'invalid_user_id');
    assert.equal(calls.some((c) => c.path.includes('/rpc/')), false);
  });

  await t.test('admin → 200, maksimum 50 transaksi terkini', async () => {
    const calls = installFetch({ txRows: TX_ROWS });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token' },
      ENV,
      PARAMS,
    );

    assert.equal(res.status, 200);
    assert.equal(json.userId, USER_ID);
    assert.equal(json.count, 50);
    assert.equal(json.transactions.length, 50);
    assert.equal(json.transactions[0].id, TX_ROWS[0].ledger_id);
    assert.deepEqual(json.transactions[0], {
      id: TX_ROWS[0].ledger_id,
      userId: USER_ID,
      wallet: 'core_node',
      amount: 12.34,
      type: 'adjustment',
      reason: '',
      status: 'completed',
      createdAt: TX_ROWS[0].ledger_created_at,
    });
    assert.equal(json.transactions[1].reason, 'tx 54');
    assert.equal(res.headers.get('cache-control'), 'no-store');

    const rpc = calls.find((c) => c.path === '/rest/v1/rpc/admin_user_transactions');
    assert.deepEqual(rpc.body, { p_user_id: USER_ID, p_limit: 50 });
    assert.equal(rpc.headers.Authorization, 'Bearer admin-token');
    assert.equal(rpc.headers.apikey, 'anon-key');

    // Tiada service_role: hanya token pengguna yang dihantar.
    assert.equal(
      calls.every(
        (c) => c.headers.Authorization === undefined || c.headers.Authorization === 'Bearer admin-token',
      ),
      true,
    );
  });

  await t.test('params tiada → id diambil daripada URL', async () => {
    const calls = installFetch({ txRows: TX_ROWS });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token' },
      ENV,
      undefined,
    );
    assert.equal(res.status, 200);
    assert.equal(json.userId, USER_ID);
    assert.equal(calls.some((c) => c.path === '/rest/v1/rpc/admin_user_transactions'), true);
  });

  await t.test('pengguna tiada → 404', async () => {
    installFetch({ rpcResponse: resp({ code: 'P0002', message: 'user_not_found' }, 404) });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 404);
    assert.equal(json.error, 'user_not_found');
  });

  await t.test('RPC forbidden (pertahanan DB) → 403', async () => {
    installFetch({ rpcResponse: resp({ code: '42501', message: 'forbidden' }, 403) });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 403);
    assert.equal(json.error, 'forbidden');
  });

  await t.test('tiada transaksi → 200 dengan array kosong', async () => {
    installFetch({ txRows: [] });
    const { res, json } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token' },
      ENV,
      PARAMS,
    );
    assert.equal(res.status, 200);
    assert.deepEqual(json.transactions, []);
    assert.equal(json.count, 0);
  });

  await t.test('Origin tidak dibenarkan → tiada ACAO', async () => {
    installFetch({ txRows: TX_ROWS });
    const { res } = await call(
      transactionsHandler,
      PATH,
      { token: 'admin-token', origin: 'https://evil.example' },
      ENV,
      PARAMS,
    );
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });
});

test('middleware: laluan API/aset/app tidak ditelan', async (t) => {
  const next = async () => new Response('next', { status: 200 });

  await t.test('/dashboard?ref=ABC → 301 /app?ref=ABC', async () => {
    const res = await middleware({
      request: new Request('https://app.test/dashboard?ref=ABC'),
      env: {},
      next,
    });
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), 'https://app.test/app?ref=ABC');
  });

  for (const path of [
    '/api/admin/users',
    '/api/admin/add-credits',
    `/api/admin/users/${USER_ID}/transactions`,
    '/api/does-not-exist',
    '/index.html',
    '/assets/index-abc123.js',
    '/app?tab=history&x=1',
    '/admin',
  ]) {
    await t.test(`${path} → context.next()`, async () => {
      const res = await middleware({
        request: new Request(`https://app.test${path}`),
        env: {},
        next,
      });
      assert.equal(res.status, 200);
      assert.equal(await res.text(), 'next');
    });
  }

  await t.test('aset hilang (SPA rewrite HTML 200) → 404 no-store', async () => {
    const res = await middleware({
      request: new Request('https://app.test/assets/index-OLD.js'),
      env: {},
      next: async () =>
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        }),
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });

  await t.test('aset sebenar JS → lulus tanpa diubah', async () => {
    const res = await middleware({
      request: new Request('https://app.test/assets/index-abc123.js'),
      env: {},
      next: async () =>
        new Response('console.log(1)', {
          status: 200,
          headers: { 'Content-Type': 'application/javascript' },
        }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/javascript');
    assert.equal(await res.text(), 'console.log(1)');
  });

  await t.test('API tiada (SPA rewrite HTML 200) → 404 JSON', async () => {
    const res = await middleware({
      request: new Request('https://app.test/api/does-not-exist'),
      env: {},
      next: async () =>
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal((await res.json()).error, 'not_found');
  });

  await t.test('API tiada (405 tanpa Allow) → 404 JSON', async () => {
    const res = await middleware({
      request: new Request('https://app.test/api/does-not-exist', { method: 'POST' }),
      env: {},
      next: async () => new Response('Method Not Allowed', { status: 405 }),
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal((await res.json()).error, 'not_found');
  });

  await t.test('API sah → lulus tanpa diubah', async () => {
    const res = await middleware({
      request: new Request('https://app.test/api/admin/users'),
      env: {},
      next: async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ok, true);
  });

  await t.test('laluan tidak dikenali → 404 shell dengan noindex', async () => {
    const res = await middleware({
      request: new Request('https://app.test/tiada-laluan?x=1'),
      env: {
        ASSETS: {
          fetch: async (url) =>
            new Response(`shell:${new URL(url).pathname}`, {
              status: 200,
              headers: { 'Content-Type': 'text/html' },
            }),
        },
      },
      next,
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(await res.text(), 'shell:/index.html');
  });
});
