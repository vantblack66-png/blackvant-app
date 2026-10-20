import { AppError } from './errors.js';

export class DbError extends Error {
  constructor(code, status = 500) {
    super(code);
    this.name = 'DbError';
    this.code = code;
    this.status = status;
  }
}

function config(env) {
  const url = String(env?.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anon = String(env?.SUPABASE_ANON_KEY ?? '').trim();
  const service = String(env?.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !anon || !service) {
    throw new AppError('server_misconfigured', 500, 'Konfigurasi Supabase tidak lengkap.');
  }
  return { url, anon, service };
}

function headers(key, token, extra = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function extractDbCode(status, payload) {
  const message = String(payload?.message ?? '');
  const match = message.match(/^[a-zA-Z0-9_]+/);
  if (match) return match[0].toLowerCase();
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  return 'db_error';
}

async function parse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function postRpc({ env, name, body, token, key, fetchImpl }) {
  const { url } = config(env);
  let response;
  try {
    response = await fetchImpl(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: headers(key, token),
      body: JSON.stringify(body),
    });
  } catch {
    throw new DbError('database_unreachable', 503);
  }

  const data = await parse(response);
  if (!response.ok) {
    // Jangan sertakan body/response mentah dalam ralat (boleh mengandungi SQL).
    throw new DbError(extractDbCode(response.status, data), response.status);
  }
  return data;
}

export function serviceRpc(env, name, body, fetchImpl) {
  const { service } = config(env);
  return postRpc({ env, name, body, token: service, key: service, fetchImpl });
}

export function userRpc(env, token, name, body, fetchImpl) {
  const { anon } = config(env);
  return postRpc({ env, name, body, token, key: anon, fetchImpl });
}

export function firstRow(data) {
  if (Array.isArray(data)) return data[0] ?? null;
  if (data && typeof data === 'object') return data;
  return null;
}

export async function verifyUserToken(env, token, fetchImpl) {
  if (!token) return null;
  const { url, anon } = config(env);
  let response;
  try {
    response = await fetchImpl(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new AppError('auth_unavailable', 503, 'Auth tidak dapat dihubungi.');
  }
  if (!response.ok) return null;
  const user = await parse(response);
  if (!user || typeof user.id !== 'string' || !user.id) return null;
  return user;
}

// ── RPC wrapper ──────────────────────────────────────────────────────────────

export const activateSubscription = (env, body, fetchImpl) =>
  serviceRpc(env, 'activate_auto_trade_subscription', body, fetchImpl);

export const chargeSignal = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'auto_trade_charge_signal', body, fetchImpl));

export const refundSignal = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'auto_trade_refund_signal', body, fetchImpl));

export const openPosition = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'auto_trade_open_position', body, fetchImpl));

export const closePosition = (env, body, fetchImpl, token = null) =>
  token
    ? userRpc(env, token, 'auto_trade_close_position', body, fetchImpl).then(firstRow)
    : serviceRpc(env, 'auto_trade_close_position', body, fetchImpl).then(firstRow);

export const failSignal = (env, body, fetchImpl) =>
  serviceRpc(env, 'auto_trade_fail_signal', body, fetchImpl);

export const getOpenPosition = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'get_open_position', body, fetchImpl));

export const getPosition = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'get_position', body, fetchImpl));

export const getKey = async (env, body, fetchImpl) =>
  firstRow(await serviceRpc(env, 'get_binance_api_key', body, fetchImpl));

export const saveKey = (env, body, fetchImpl) =>
  serviceRpc(env, 'save_binance_api_key', body, fetchImpl);

export const revokeKey = (env, body, fetchImpl) =>
  serviceRpc(env, 'revoke_binance_api_key', body, fetchImpl);

export const touchKey = (env, body, fetchImpl) =>
  serviceRpc(env, 'touch_binance_api_key', body, fetchImpl);

export const getStatus = async (env, token, fetchImpl) =>
  firstRow(await userRpc(env, token, 'get_auto_trade_status', {}, fetchImpl));
