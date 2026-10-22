/**
 * GET /api/forex/time_series?symbol=EUR/USD&interval=1h&outputsize=500
 * GET /api/forex/price?symbol=EUR/USD,GBP/USD,...
 *
 * Proxy Twelve Data untuk 8 pasangan Forex major.
 *
 * Kenapa proxy:
 *   - `TWELVE_DATA_API_KEY` kekal di server (Pages env), tidak masuk bundle JS.
 *   - Allowlist simbol/interval/saiz menghalang proxy terbuka yang boleh
 *     menghabiskan kuota 800 permintaan/hari pelan percuma.
 *
 * Set di Cloudflare Pages → Settings → Environment variables:
 *   TWELVE_DATA_API_KEY = <kunci Twelve Data>
 */

const TWELVE_DATA_API = 'https://api.twelvedata.com';

const ALLOWED_ENDPOINTS = new Set(['time_series', 'price']);

/** 8 pasangan yang dibenarkan sahaja */
const ALLOWED_PAIRS = new Set([
  'EUR/USD',
  'GBP/USD',
  'USD/JPY',
  'AUD/USD',
  'USD/CAD',
  'USD/CHF',
  'NZD/USD',
  'GBP/JPY',
]);

const ALLOWED_INTERVALS = new Set(['1min', '5min', '15min', '1h', '4h', '1day']);

const MAX_SYMBOLS_PER_REQUEST = 8;
const DEFAULT_OUTPUT_SIZE = 500;
const MAX_OUTPUT_SIZE = 5000;

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

function parseSymbols(raw) {
  return String(raw ?? '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
}

function clampOutputSize(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return DEFAULT_OUTPUT_SIZE;
  return Math.min(MAX_OUTPUT_SIZE, Math.max(1, Math.floor(value)));
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: 'GET, OPTIONS',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}

export async function onRequestGet({ request, env, params }) {
  const apiKey = String(env?.TWELVE_DATA_API_KEY ?? '').trim();
  if (!apiKey) {
    return json(
      {
        error: 'forex_not_configured',
        message: 'TWELVE_DATA_API_KEY belum diset pada Pages project.',
      },
      503,
    );
  }

  const segment = params?.path;
  const endpoint = (Array.isArray(segment) ? segment.join('/') : String(segment ?? '')).toLowerCase();

  if (!ALLOWED_ENDPOINTS.has(endpoint)) {
    return json({ error: 'forex_endpoint_not_allowed' }, 404);
  }

  const url = new URL(request.url);
  const symbols = parseSymbols(url.searchParams.get('symbol'));

  if (symbols.length === 0 || symbols.some((pair) => !ALLOWED_PAIRS.has(pair))) {
    return json({ error: 'invalid_symbol', message: 'Simbol Forex tidak disokong.' }, 422);
  }

  if (symbols.length > MAX_SYMBOLS_PER_REQUEST) {
    return json({ error: 'too_many_symbols' }, 422);
  }

  if (endpoint === 'time_series' && symbols.length !== 1) {
    return json({ error: 'invalid_symbol', message: 'time_series menerima satu simbol sahaja.' }, 422);
  }

  const upstream = new URL(`${TWELVE_DATA_API}/${endpoint}`);
  upstream.searchParams.set('symbol', symbols.join(','));
  upstream.searchParams.set('apikey', apiKey);

  if (endpoint === 'time_series') {
    const interval = String(url.searchParams.get('interval') ?? '1h').toLowerCase();
    if (!ALLOWED_INTERVALS.has(interval)) {
      return json({ error: 'invalid_interval' }, 422);
    }
    upstream.searchParams.set('interval', interval);
    upstream.searchParams.set('outputsize', String(clampOutputSize(url.searchParams.get('outputsize'))));
    // Selaras dengan parser frontend — sentiasa UTC & menaik.
    upstream.searchParams.set('order', 'ASC');
    upstream.searchParams.set('timezone', 'UTC');
  }

  let res;
  try {
    res = await fetch(upstream.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return json({ error: 'forex_unavailable', message: 'Twelve Data tidak dapat dihubungi.' }, 504);
  }

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    return json({ error: 'forex_bad_response' }, 502);
  }

  // 429 = had kredit. Cache pendek supaya pelayar tidak mengulang segera.
  const cacheControl =
    res.status === 429 ? 'no-store' : 'public, max-age=15, s-maxage=30';

  return json(data, res.status, { 'Cache-Control': cacheControl });
}
