/**
 * Ujian Pages Function /api/forex/* (Twelve Data proxy).
 *
 * Menyemak kontrak keselamatan & format yang tidak diliputi ujian lain:
 *  - API key kekal di server dan tidak muncul dalam respons
 *  - allowlist endpoint / simbol / interval menghalang proxy terbuka
 *  - time_series sentiasa UTC, menaik, dan outputsize diklam
 *  - batch price 8 pasangan dihantar dalam satu permintaan
 *
 * `fetch` global diganti stub supaya tiada kredit Twelve Data digunakan.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../../functions/api/forex/[[path]].js';

const KEY = 'test-key-not-real';

let upstreamUrl = null;
let upstreamCalls = 0;

globalThis.fetch = async (url) => {
  upstreamCalls += 1;
  upstreamUrl = String(url);
  return new Response(JSON.stringify({ status: 'ok', values: [], price: '1.1' }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
};

async function call(path, env = { TWELVE_DATA_API_KEY: KEY }) {
  upstreamCalls = 0;
  upstreamUrl = null;

  const endpoint = new URL(`https://blackvant.space${path}`).pathname.replace('/api/forex/', '');
  const res = await onRequestGet({
    request: new Request(`https://blackvant.space${path}`),
    env,
    params: { path: endpoint.split('/') },
  });

  return { status: res.status, body: await res.text(), calls: upstreamCalls, upstream: upstreamUrl };
}

test('tanpa TWELVE_DATA_API_KEY → 503 tanpa memanggil upstream', async () => {
  const r = await call('/api/forex/price?symbol=EUR/USD', {});
  assert.equal(r.status, 503);
  assert.match(r.body, /forex_not_configured/);
  assert.equal(r.calls, 0);
});

test('endpoint di luar allowlist → 404', async () => {
  const r = await call('/api/forex/quotes?symbol=EUR/USD');
  assert.equal(r.status, 404);
  assert.equal(r.calls, 0);
});

test('simbol bukan Forex → 422 tanpa memanggil upstream', async () => {
  for (const pair of ['BTC/USD', 'EURUSD', 'EUR/USDT', 'XAU/USD']) {
    const r = await call(`/api/forex/price?symbol=${encodeURIComponent(pair)}`);
    assert.equal(r.status, 422, pair);
    assert.match(r.body, /invalid_symbol/, pair);
    assert.equal(r.calls, 0, pair);
  }
});

test('lebih 8 simbol dalam satu permintaan → 422', async () => {
  const pairs = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'NZD/USD', 'GBP/JPY', 'EUR/USD'];
  const r = await call(`/api/forex/price?symbol=${pairs.join(',')}`);
  assert.equal(r.status, 422);
  assert.match(r.body, /too_many_symbols/);
});

test('time_series: simbol dinormalisasi, UTC + menaik, outputsize diklam', async () => {
  const r = await call('/api/forex/time_series?symbol=eur/usd&interval=1h&outputsize=99999');
  assert.equal(r.status, 200);

  const url = new URL(r.upstream);
  assert.equal(url.searchParams.get('symbol'), 'EUR/USD');
  assert.equal(url.searchParams.get('order'), 'ASC');
  assert.equal(url.searchParams.get('timezone'), 'UTC');
  assert.equal(url.searchParams.get('outputsize'), '5000');
  assert.equal(url.searchParams.get('apikey'), KEY);

  // Kunci hanya dihantar ke upstream, tidak dipantulkan ke pelayar.
  assert.ok(!r.body.includes(KEY));
});

test('time_series: interval tidak sah → 422 tanpa upstream', async () => {
  const r = await call('/api/forex/time_series?symbol=EUR/USD&interval=7min');
  assert.equal(r.status, 422);
  assert.match(r.body, /invalid_interval/);
  assert.equal(r.calls, 0);
});

test('time_series: hanya satu simbol dibenarkan', async () => {
  const r = await call('/api/forex/time_series?symbol=EUR/USD,GBP/USD');
  assert.equal(r.status, 422);
  assert.equal(r.calls, 0);
});

test('price: 8 pasangan dihantar dalam SATU permintaan', async () => {
  const pairs = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'NZD/USD', 'GBP/JPY'];
  const r = await call(`/api/forex/price?symbol=${pairs.join(',')}`);
  assert.equal(r.status, 200);
  assert.equal(r.calls, 1);

  const url = new URL(r.upstream);
  assert.deepEqual(url.searchParams.get('symbol').split(','), pairs);
});

test('GBP/JPY diterima (huruf kecil dinormalisasi) dan dihantar ke upstream', async () => {
  for (const pair of ['GBP/JPY', 'gbp/jpy']) {
    const r = await call(`/api/forex/price?symbol=${encodeURIComponent(pair)}`);
    assert.equal(r.status, 200, pair);
    assert.equal(r.calls, 1, pair);

    const url = new URL(r.upstream);
    assert.equal(url.searchParams.get('symbol'), 'GBP/JPY', pair);
  }
});

test('GBP/JPY untuk time_series tidak tercampur dengan pasangan lain', async () => {
  const r = await call('/api/forex/time_series?symbol=GBP/JPY&interval=1h&outputsize=3');
  assert.equal(r.status, 200);

  const url = new URL(r.upstream);
  assert.equal(url.searchParams.get('symbol'), 'GBP/JPY');
  assert.equal(url.searchParams.get('interval'), '1h');
});

test('OPTIONS disokong untuk preflight', async () => {
  const { onRequestOptions } = await import('../../functions/api/forex/[[path]].js');
  const res = await onRequestOptions();
  assert.equal(res.status, 204);
  assert.match(res.headers.get('Allow') ?? '', /GET/);
});
