import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../../worker-groq/src/index.js';

const USER_ID = '22222222-2222-2222-2222-222222222222';

const ENV = {
  SUPABASE_URL: 'https://sb.test',
  SUPABASE_ANON_KEY: 'anon-key',
  GROQ_API_KEY: 'gsk-test',
  GROQ_API_URL: 'https://groq.test/chat/completions',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installFetch(options = {}) {
  const {
    authOk = true,
    rpcMode = 'ok',
    groqThrows = false,
  } = options;
  const calls = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    calls.push({
      url: url.toString(),
      host: url.hostname,
      path: url.pathname,
      method: init.method || 'GET',
      body: init.body,
      headers: init.headers || {},
    });

    if (url.hostname === 'sb.test' && url.pathname === '/auth/v1/user') {
      const auth = String(init.headers?.Authorization || '');
      if (authOk && auth === 'Bearer valid-token') {
        return jsonResponse({ id: USER_ID });
      }
      return jsonResponse({ message: 'invalid jwt' }, 401);
    }

    if (url.pathname === '/rest/v1/rpc/deduct_ai_credit') {
      if (rpcMode === 'ok') return new Response('1', { status: 200 });
      if (rpcMode === 'invalid') return new Response('oops', { status: 200 });
      if (rpcMode === 'insufficient') {
        return jsonResponse({ message: 'insufficient_credits' }, 400);
      }
      if (rpcMode === 'treasury_missing') {
        return jsonResponse({ message: 'treasury_not_found' }, 404);
      }
      return jsonResponse({ message: 'boom' }, 500);
    }

    if (url.hostname === 'groq.test') {
      if (groqThrows) throw new Error('network down');
      return new Response('data: ok\n\n', {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      });
    }

    return jsonResponse({ error: 'unexpected' }, 500);
  };

  return calls;
}

function makeRequest(options = {}) {
  const {
    method = 'POST',
    path = '/chat/completions',
    token = 'valid-token',
    body = { messages: [{ role: 'user', content: 'hello' }] },
    rawBody,
    origin,
  } = options;

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;

  let payload;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    payload = undefined;
  } else if (rawBody !== undefined) {
    payload = rawBody;
    headers['Content-Type'] = 'application/json';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  return new Request(`https://worker.test${path}`, { method, headers, body: payload });
}

async function call(options = {}, env = ENV) {
  const res = await worker.fetch(makeRequest(options), env);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { res, text, json };
}

test('worker-groq credit enforcement', async (t) => {
  await t.test('OPTIONS → 204 + CORS', async () => {
    installFetch();
    const { res } = await call({ method: 'OPTIONS', origin: 'https://blackvant.space', body: undefined });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://blackvant.space');
  });

  await t.test('GET → 405', async () => {
    installFetch();
    const { res, json } = await call({ method: 'GET', body: undefined });
    assert.equal(res.status, 405);
    assert.equal(json.error, 'method_not_allowed');
  });

  await t.test('laluan lain → 404 tanpa panggilan upstream', async () => {
    const calls = installFetch();
    const { res, json } = await call({ path: '/other' });
    assert.equal(res.status, 404);
    assert.equal(json.error, 'not_found');
    assert.equal(calls.length, 0);
  });

  await t.test('tanpa JWT → 401 tanpa panggilan RPC/Groq', async () => {
    const calls = installFetch();
    const { res, json } = await call({ token: null });
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
    assert.equal(calls.some((c) => c.path.includes('deduct_ai_credit')), false);
    assert.equal(calls.some((c) => c.host === 'groq.test'), false);
  });

  await t.test('JWT tidak sah → 401', async () => {
    const calls = installFetch({ authOk: false });
    const { res, json } = await call({ token: 'bad-token' });
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
    assert.equal(calls.some((c) => c.path.includes('deduct_ai_credit')), false);
  });

  await t.test('JSON rosak → 400 sebelum potong kredit', async () => {
    const calls = installFetch();
    const { res, json } = await call({ rawBody: '{not json' });
    assert.equal(res.status, 400);
    assert.equal(json.error, 'invalid_json');
    assert.equal(calls.some((c) => c.path.includes('deduct_ai_credit')), false);
  });

  await t.test('body tanpa messages → 400 sebelum potong kredit', async () => {
    const calls = installFetch();
    const { res, json } = await call({ body: { model: 'x' } });
    assert.equal(res.status, 400);
    assert.equal(json.error, 'invalid_body');
    assert.equal(calls.some((c) => c.path.includes('deduct_ai_credit')), false);
  });

  await t.test('baki 0 → 402 dan Groq tidak dipanggil', async () => {
    const calls = installFetch({ rpcMode: 'insufficient' });
    const { res, json } = await call();
    assert.equal(res.status, 402);
    assert.equal(json.error, 'insufficient_credits');
    assert.equal(res.headers.get('x-credit-balance'), '0');
    assert.equal(calls.some((c) => c.host === 'groq.test'), false);
  });

  await t.test('treasury tiada → 402 dan Groq tidak dipanggil', async () => {
    const calls = installFetch({ rpcMode: 'treasury_missing' });
    const { res, json } = await call();
    assert.equal(res.status, 402);
    assert.equal(json.error, 'insufficient_credits');
    assert.equal(calls.some((c) => c.host === 'groq.test'), false);
  });

  await t.test('kredit cukup → RPC dahulu, kemudian Groq', async () => {
    const calls = installFetch({ rpcMode: 'ok' });
    const { res, text } = await call();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-credit-balance'), '1');
    assert.match(text, /data: ok/);

    const rpcIndex = calls.findIndex((c) => c.path === '/rest/v1/rpc/deduct_ai_credit');
    const groqIndex = calls.findIndex((c) => c.host === 'groq.test');
    assert.ok(rpcIndex >= 0, 'RPC mesti dipanggil');
    assert.ok(groqIndex > rpcIndex, 'Groq hanya selepas RPC');

    const rpc = calls[rpcIndex];
    assert.equal(rpc.method, 'POST');
    assert.equal(rpc.headers.Authorization, 'Bearer valid-token');
    assert.equal(rpc.headers.apikey, 'anon-key');
  });

  await t.test('RPC gagal lain → 500 tanpa Groq dan tanpa detail SQL', async () => {
    const calls = installFetch({ rpcMode: 'error' });
    const { res, json } = await call();
    assert.equal(res.status, 500);
    assert.equal(json.error, 'credit_error');
    assert.equal(json.detail, undefined);
    assert.equal(calls.some((c) => c.host === 'groq.test'), false);
  });

  await t.test('RPC respons bukan nombor → 500 tanpa Groq', async () => {
    const calls = installFetch({ rpcMode: 'invalid' });
    const { res, json } = await call();
    assert.equal(res.status, 500);
    assert.equal(json.error, 'credit_error');
    assert.equal(calls.some((c) => c.host === 'groq.test'), false);
  });

  await t.test('Groq gagal selepas potong → 502', async () => {
    installFetch({ rpcMode: 'ok', groqThrows: true });
    const { res, json } = await call();
    assert.equal(res.status, 502);
    assert.equal(json.error, 'upstream_error');
  });

  await t.test('env tidak lengkap → 500 tanpa upstream', async () => {
    const calls = installFetch();
    const { res, json } = await call({}, { GROQ_API_KEY: 'x' });
    assert.equal(res.status, 500);
    assert.equal(json.error, 'server_misconfigured');
    assert.equal(calls.length, 0);
  });
});
