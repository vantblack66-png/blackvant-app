/**
 * BlackVant Auto-Trade Worker
 *
 * Routes:
 *   GET    /health
 *   POST   /keys                     (JWT + langganan aktif) simpan Binance API key (AES-256-GCM)
 *   POST   /connect                  (alias /keys)
 *   POST   /api/autotrade/connect    (alias /keys)
 *   GET    /keys                     (JWT) status kunci (tiada rahsia)
 *   DELETE /keys                     (JWT) revoke kunci
 *   GET    /status                   (JWT) akses, langganan, posisi
 *   POST   /positions/:id/close      (JWT) stop pengguna → MARKET SELL
 *   POST   /signal                   (HMAC) AI Radar / Alpha Vault signal
 *   POST   /subscription/activate    (HMAC) pembayaran $19/bulan
 *
 * Secrets (wrangler secret put):
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
 *   AUTOTRADE_ENCRYPTION_KEY (base64 32 bait),
 *   AUTOTRADE_ENCRYPTION_KEY_PREVIOUS (pilihan),
 *   AUTOTRADE_KEY_VERSION (pilihan, lalai 1),
 *   AUTOTRADE_INTERNAL_SECRET (>= 32 aksara)
 */

import { AppError, toAppError } from './errors.js';
import { json, preflight, readJsonBody, bearerToken, requireEnv } from './http.js';
import { verifyInternalRequest } from './auth.js';
import { verifyUserToken } from './supabase.js';
import {
  saveUserKey,
  revokeUserKey,
  readUserStatus,
  executeSignal,
  closePositionForUser,
  activateSubscriptionForUser,
} from './engine.js';

const SERVICE = 'blackvant-autotrade';
const VERSION = '1.0.0';
const MAX_RAW_BYTES = 32 * 1024;
const KEY_SAVE_PATHS = new Set(['/keys', '/connect', '/api/autotrade/connect']);

function errorResponse(err, origin, requestId) {
  const appErr = toAppError(err);
  if (appErr.status >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'request_failed',
        request_id: requestId,
        code: appErr.code,
        status: appErr.status,
        exchange_code: err?.exchangeCode ?? null,
      }),
    );
  }
  return json(
    { error: appErr.code, message: appErr.publicMessage, request_id: requestId },
    appErr.status,
    origin,
  );
}

async function readRawJson(request) {
  const raw = await request.text();
  if (!raw) throw new AppError('invalid_body', 400, 'Body JSON diperlukan.');
  if (raw.length > MAX_RAW_BYTES) throw new AppError('body_too_large', 413, 'Body terlalu besar.');
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new AppError('invalid_json', 400, 'Body mesti JSON yang sah.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('invalid_body', 400, 'Body mesti objek JSON.');
  }
  return { body, raw };
}

async function requireUser(request, env, fetchImpl) {
  const token = bearerToken(request);
  if (!token) throw new AppError('unauthorized', 401, 'Bearer token diperlukan.');
  const user = await verifyUserToken(env, token, fetchImpl);
  if (!user) throw new AppError('unauthorized', 401, 'Sesi tidak sah atau telah tamat.');
  return { user, token };
}

function requireUserEnv(env) {
  requireEnv(env, ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'AUTOTRADE_ENCRYPTION_KEY']);
}

function requireInternalEnv(env) {
  requireEnv(env, [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'AUTOTRADE_ENCRYPTION_KEY',
    'AUTOTRADE_INTERNAL_SECRET',
  ]);
}

export function createApp({ fetchImpl = (...args) => fetch(...args) } = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      const origin = request.headers.get('Origin') || '';
      const requestId = crypto.randomUUID();

      if (request.method === 'OPTIONS') return preflight(origin);

      try {
        if (url.pathname === '/health' && request.method === 'GET') {
          return json(
            { ok: true, service: SERVICE, version: VERSION, time: new Date().toISOString() },
            200,
            origin,
            { 'X-Request-Id': requestId },
          );
        }

        if (KEY_SAVE_PATHS.has(url.pathname) && request.method === 'POST') {
          requireUserEnv(env);
          const { user, token } = await requireUser(request, env, fetchImpl);

          // Gate langganan di edge: jangan panggil Binance/encrypt jika akses
          // tidak aktif. RPC save_binance_api_key juga menyemak semula di DB.
          const status = await readUserStatus(env, token, fetchImpl);
          if (!status.hasAccess) {
            throw new AppError(
              'auto_trade_access_required',
              403,
              'Langganan auto-trade $19/bulan diperlukan untuk menyambung API Key.',
            );
          }

          const { body } = await readJsonBody(request);
          const result = await saveUserKey(env, user.id, body, fetchImpl);
          return json(result, 200, origin, { 'X-Request-Id': requestId });
        }

        if (url.pathname === '/keys' && request.method === 'GET') {
          requireUserEnv(env);
          const { token } = await requireUser(request, env, fetchImpl);
          const status = await readUserStatus(env, token, fetchImpl);
          return json(
            {
              ok: true,
              key: {
                connected: status.keyConnected,
                hint: status.keyHint,
                fingerprint: status.keyFingerprint,
                permissions: status.keyPermissions,
              },
            },
            200,
            origin,
            { 'X-Request-Id': requestId },
          );
        }

        if (url.pathname === '/keys' && request.method === 'DELETE') {
          requireUserEnv(env);
          const { user } = await requireUser(request, env, fetchImpl);
          const result = await revokeUserKey(env, user.id, fetchImpl);
          return json(result, 200, origin, { 'X-Request-Id': requestId });
        }

        if (url.pathname === '/status' && request.method === 'GET') {
          requireUserEnv(env);
          const { token } = await requireUser(request, env, fetchImpl);
          const status = await readUserStatus(env, token, fetchImpl);
          return json({ ok: true, status }, 200, origin, { 'X-Request-Id': requestId });
        }

        const closeMatch = url.pathname.match(
          /^\/positions\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/close$/i,
        );
        if (closeMatch && request.method === 'POST') {
          requireUserEnv(env);
          const { user } = await requireUser(request, env, fetchImpl);
          const result = await closePositionForUser(
            env,
            user.id,
            closeMatch[1],
            fetchImpl,
          );
          return json(result, 200, origin, { 'X-Request-Id': requestId });
        }

        if (url.pathname === '/signal' && request.method === 'POST') {
          requireInternalEnv(env);
          const { body, raw } = await readRawJson(request);
          await verifyInternalRequest(request, raw, env);
          const result = await executeSignal(env, body, fetchImpl);
          return json(result, 200, origin, { 'X-Request-Id': requestId });
        }

        if (url.pathname === '/subscription/activate' && request.method === 'POST') {
          requireInternalEnv(env);
          const { body, raw } = await readRawJson(request);
          await verifyInternalRequest(request, raw, env);
          const result = await activateSubscriptionForUser(env, body, fetchImpl);
          return json(result, 200, origin, { 'X-Request-Id': requestId });
        }

        return json(
          { error: 'not_found', message: 'Laluan tidak dijumpai.', request_id: requestId },
          404,
          origin,
          { 'X-Request-Id': requestId },
        );
      } catch (err) {
        return errorResponse(err, origin, requestId);
      }
    },
  };
}

const app = createApp();

export default {
  fetch(request, env) {
    return app.fetch(request, env);
  },
};
