import { AppError } from './errors.js';
import { constantTimeEqual } from './http.js';
import { hmacSha256Hex } from './crypto.js';

const MAX_SKEW_SECONDS = 300;

/**
 * Sahkan request dalaman (AI Radar / Alpha Vault / payment webhook).
 * Tandatangan = HMAC-SHA256(secret, `${timestamp}.${rawBody}`) hex.
 */
export async function verifyInternalRequest(request, rawBody, env) {
  const secret = String(env?.AUTOTRADE_INTERNAL_SECRET ?? '');
  if (secret.length < 32) {
    throw new AppError('server_misconfigured', 500, 'Secret dalaman tidak lengkap.');
  }

  const timestamp = String(request.headers.get('X-BV-Timestamp') ?? '').trim();
  const signature = String(request.headers.get('X-BV-Signature') ?? '').trim().toLowerCase();

  if (!/^\d{10,13}$/.test(timestamp)) {
    throw new AppError('invalid_signature', 401, 'Tandatangan request tidak sah.');
  }

  const tsSeconds = timestamp.length === 13 ? Number(timestamp) / 1000 : Number(timestamp);
  if (!Number.isFinite(tsSeconds) || Math.abs(Date.now() / 1000 - tsSeconds) > MAX_SKEW_SECONDS) {
    throw new AppError('stale_timestamp', 401, 'Request terlalu lama. Hantar semula.');
  }

  const expected = await hmacSha256Hex(secret, `${timestamp}.${rawBody}`);
  if (!constantTimeEqual(expected, signature)) {
    throw new AppError('invalid_signature', 401, 'Tandatangan request tidak sah.');
  }
}
