import { AppError } from './errors.js';

const ALLOWED_ORIGINS = new Set([
  'https://blackvant.space',
  'https://www.blackvant.space',
  'https://blackvant.pages.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export function corsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-BV-Timestamp, X-BV-Signature',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(data, status = 200, origin = '', extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

export function preflight(origin) {
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export function bearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

const MAX_BODY_BYTES = 32 * 1024;

export async function readJsonBody(request) {
  const text = await request.text();
  if (text.length === 0) {
    throw new AppError('invalid_body', 400, 'Body JSON diperlukan.');
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new AppError('body_too_large', 413, 'Body terlalu besar.');
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new AppError('invalid_json', 400, 'Body mesti JSON yang sah.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('invalid_body', 400, 'Body mesti objek JSON.');
  }
  return { body, raw: text };
}

/** Perbandingan masa tetap untuk hex/base64 pendek. */
export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function requireEnv(env, keys) {
  const missing = keys.filter((key) => !env || typeof env[key] !== 'string' || env[key].trim() === '');
  if (missing.length > 0) {
    // Jangan log nilai; hanya nama.
    throw new AppError('server_misconfigured', 500, 'Konfigurasi pelayan tidak lengkap.');
  }
}
