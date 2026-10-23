import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../../worker-groq/src/index.js';

const USER_ID = '22222222-2222-2222-2222-222222222222';

const ENV = {
  SUPABASE_URL: 'https://sb.test',
  SUPABASE_ANON_KEY: 'anon-key',
  DEEPSEEK_API_KEY: 'sk-test',
  DEEPSEEK_API_URL: 'https://deepseek.test/chat/completions',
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
    deepseekThrows = false,
    deepseekStatus = 200,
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

    if (url.hostname === 'deepseek.test') {
      if (deepseekThrows) throw new Error('network down');
      if (deepseekStatus !== 200) {
        return jsonResponse({ error: 'upstream_error' }, deepseekStatus);
      }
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

test('worker-deepseek credit enforcement', async (t) => {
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

  await t.test('tanpa JWT → 401 tanpa panggilan RPC/DeepSeek', async () => {
    const calls = installFetch();
    const { res, json } = await call({ token: null });
    assert.equal(res.status, 401);
    assert.equal(json.error, 'unauthorized');
    assert.equal(calls.some((c) => c.path.includes('deduct_ai_credit')), false);
    assert.equal(calls.some((c) => c.host === 'deepseek.test'), false);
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

  await t.test('baki 0 → 402 dan DeepSeek tidak dipanggil', async () => {
    const calls = installFetch({ rpcMode: 'insufficient' });
    const { res, json } = await call();
    assert.equal(res.status, 402);
    assert.equal(json.error, 'insufficient_credits');
    assert.equal(res.headers.get('x-credit-balance'), '0');
    assert.equal(calls.some((c) => c.host === 'deepseek.test'), false);
  });

  await t.test('treasury tiada → 402 dan DeepSeek tidak dipanggil', async () => {
    const calls = installFetch({ rpcMode: 'treasury_missing' });
    const { res, json } = await call();
    assert.equal(res.status, 402);
    assert.equal(json.error, 'insufficient_credits');
    assert.equal(calls.some((c) => c.host === 'deepseek.test'), false);
  });

  await t.test('kredit cukup → RPC dahulu, kemudian DeepSeek', async () => {
    const calls = installFetch({ rpcMode: 'ok' });
    const { res, text } = await call();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-credit-balance'), '1');
    assert.match(text, /data: ok/);

    const rpcIndex = calls.findIndex((c) => c.path === '/rest/v1/rpc/deduct_ai_credit');
    const upstreamIndex = calls.findIndex((c) => c.host === 'deepseek.test');
    assert.ok(rpcIndex >= 0, 'RPC mesti dipanggil');
    assert.ok(upstreamIndex > rpcIndex, 'DeepSeek hanya selepas RPC');

    const rpc = calls[rpcIndex];
    assert.equal(rpc.method, 'POST');
    assert.equal(rpc.headers.Authorization, 'Bearer valid-token');
    assert.equal(rpc.headers.apikey, 'anon-key');
  });

  await t.test('model dikunci deepseek-chat, header DeepSeek sahaja', async () => {
    const calls = installFetch({ rpcMode: 'ok' });
    const { res } = await call({
      body: {
        model: 'qwen/qwen3.8-27b',
        stream: true,
        messages: [{ role: 'user', content: 'hello' }],
      },
    });
    assert.equal(res.status, 200);

    const upstream = calls.find((c) => c.host === 'deepseek.test');
    assert.ok(upstream, 'DeepSeek mesti dipanggil');
    const sent = JSON.parse(upstream.body);
    assert.equal(sent.model, 'deepseek-chat');
    assert.equal(sent.stream, true);
    assert.equal(upstream.headers.Authorization, 'Bearer sk-test');
    assert.equal(upstream.headers['x-api-key'], undefined);
    assert.equal(upstream.headers['HTTP-Referer'], undefined);
  });

  await t.test('DeepSeek 401 → 502 upstream_config_error, bukan 401 UI', async () => {
    const calls = installFetch({ rpcMode: 'ok', deepseekStatus: 401 });
    const { res, json } = await call();
    assert.equal(res.status, 502);
    assert.equal(json.error, 'upstream_config_error');
    assert.ok(calls.some((c) => c.host === 'deepseek.test'));
  });

  await t.test('RPC gagal lain → 500 tanpa DeepSeek dan tanpa detail SQL', async () => {
    const calls = installFetch({ rpcMode: 'error' });
    const { res, json } = await call();
    assert.equal(res.status, 500);
    assert.equal(json.error, 'credit_error');
    assert.equal(json.detail, undefined);
    assert.equal(calls.some((c) => c.host === 'deepseek.test'), false);
  });

  await t.test('RPC respons bukan nombor → 500 tanpa DeepSeek', async () => {
    const calls = installFetch({ rpcMode: 'invalid' });
    const { res, json } = await call();
    assert.equal(res.status, 500);
    assert.equal(json.error, 'credit_error');
    assert.equal(calls.some((c) => c.host === 'deepseek.test'), false);
  });

  await t.test('DeepSeek gagal selepas potong → 502', async () => {
    installFetch({ rpcMode: 'ok', deepseekThrows: true });
    const { res, json } = await call();
    assert.equal(res.status, 502);
    assert.equal(json.error, 'upstream_error');
  });

  await t.test('env tidak lengkap → 500 tanpa upstream', async () => {
    const calls = installFetch();
    const { res, json } = await call({}, { DEEPSEEK_API_KEY: 'x' });
    assert.equal(res.status, 500);
    assert.equal(json.error, 'server_misconfigured');
    assert.equal(calls.length, 0);
  });

  await t.test('identiti BlackVant disuntik selepas mesej sistem klien', async () => {
    const calls = installFetch({ rpcMode: 'ok' });
    await call({
      body: {
        messages: [
          { role: 'system', content: 'Persona klien.' },
          { role: 'system', content: 'Konteks pasaran.' },
          { role: 'user', content: 'hello' },
        ],
      },
    });

    const upstream = calls.find((c) => c.host === 'deepseek.test');
    const sent = JSON.parse(upstream.body);
    assert.equal(sent.messages.length, 4);
    assert.equal(sent.messages[0].content, 'Persona klien.');
    assert.equal(sent.messages[1].content, 'Konteks pasaran.');
    assert.equal(sent.messages[2].role, 'system');
    assert.match(sent.messages[2].content, /independent AI assistant owned and operated by BlackVant/);
    assert.match(sent.messages[2].content, /no affiliation/i);
    assert.equal(sent.messages[3].content, 'hello');
  });

  await t.test('tanpa mesej sistem klien, identiti kekal mesej pertama', async () => {
    const calls = installFetch({ rpcMode: 'ok' });
    await call({ body: { messages: [{ role: 'user', content: 'hello' }] } });

    const upstream = calls.find((c) => c.host === 'deepseek.test');
    const sent = JSON.parse(upstream.body);
    assert.equal(sent.messages.length, 2);
    assert.equal(sent.messages[0].role, 'system');
    assert.match(sent.messages[0].content, /independent AI assistant owned and operated by BlackVant/);
    assert.equal(sent.messages[1].content, 'hello');
  });
});
