import { AppError, toAppError, safeErrorCode } from './errors.js';
import {
  BinanceError,
  getApiRestrictions,
  assertKeyPermissions,
  placeMarketOrder,
  summarizeOrder,
  toSpotSymbol,
} from './binance.js';
import {
  DbError,
  activateSubscription,
  chargeSignal,
  refundSignal,
  openPosition,
  closePosition,
  failSignal,
  getOpenPosition,
  getPosition,
  getKey,
  saveKey,
  revokeKey,
  touchKey,
  getStatus,
} from './supabase.js';
import { encryptJson, decryptJson, apiKeyFingerprint, sha256Hex, keyVersion } from './crypto.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNAL_RE = /^[A-Za-z0-9:_-]{8,128}$/;
const SYMBOL_RE = /^[A-Z0-9]{5,20}$/;
const API_KEY_RE = /^[A-Za-z0-9]{16,128}$/;

const SAFE_REFUND_CODES = new Set([
  'exchange_rejected',
  'exchange_filter',
  'exchange_insufficient_balance',
  'exchange_auth_failed',
  'exchange_rate_limited',
  'api_key_invalid',
  'position_already_open',
  'no_open_position',
  'invalid_order',
]);

export function validateUuid(value, field = 'id') {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!UUID_RE.test(text)) {
    throw new AppError(`invalid_${field}`, 422, `${field} mesti UUID yang sah.`);
  }
  return text.toLowerCase();
}

function mapDbError(err) {
  if (!(err instanceof DbError)) return toAppError(err);

  const map = {
    auto_trade_access_required: [403, 'Langganan auto-trade $19/bulan diperlukan.'],
    unpaid_auto_trade_fee: [
      402,
      'Performance fee tertunggak. Selesaikan bayaran sebelum membuka posisi baharu.',
    ],
    insufficient_alpha_vault: [402, 'Baki Alpha Vault tidak mencukupi (5 kredit diperlukan).'],
    insufficient_vant_reserve: [402, 'Baki VANT Reserve tidak mencukupi untuk performance fee.'],
    signal_already_refunded: [409, 'Signal ini sudah direfund. Guna signal_id baharu.'],
    signal_owner_mismatch: [403, 'Signal ini milik pengguna lain.'],
    position_already_open: [409, 'Sudah ada posisi terbuka untuk simbol ini.'],
    position_not_found: [404, 'Posisi tidak dijumpai.'],
    signal_not_charged: [409, 'Signal ini belum dicaj.'],
    user_not_found: [404, 'Pengguna tidak dijumpai.'],
    treasury_not_found: [409, 'Treasury pengguna tidak dijumpai.'],
    not_authenticated: [401, 'Sesi tidak sah.'],
    forbidden: [403, 'Akses ditolak.'],
    database_unreachable: [503, 'Pangkalan data tidak dapat dihubungi.'],
  };

  if (map[err.code]) {
    const [status, message] = map[err.code];
    return new AppError(err.code, status, message);
  }

  if (err.code.startsWith('invalid_')) {
    return new AppError(err.code, 422, 'Permintaan tidak sah.');
  }

  return new AppError('internal_error', 500, 'Ralat pelayan. Cuba lagi.');
}

function safeMetadata(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  if (typeof value.reason === 'string') out.reason = value.reason.slice(0, 120);
  if (typeof value.strategy === 'string') out.strategy = value.strategy.slice(0, 40);
  if (typeof value.timeframe === 'string') out.timeframe = value.timeframe.slice(0, 10);
  return out;
}

export function validateSignal(body) {
  const userId = validateUuid(body?.user_id, 'user_id');
  const signalId = String(body?.signal_id ?? '').trim();
  if (!SIGNAL_RE.test(signalId)) {
    throw new AppError('invalid_signal_id', 422, 'signal_id tidak sah (8–128 aksara).');
  }

  const source = String(body?.source ?? '').trim();
  if (source !== 'radar' && source !== 'alpha_vault') {
    throw new AppError('invalid_source', 422, 'source mesti radar atau alpha_vault.');
  }

  const action = String(body?.action ?? '').trim().toUpperCase();
  if (action !== 'BUY' && action !== 'SELL') {
    throw new AppError('invalid_action', 422, 'action mesti BUY atau SELL.');
  }

  const symbol = String(body?.symbol ?? '').trim().toUpperCase();
  if (!SYMBOL_RE.test(symbol)) {
    throw new AppError('invalid_symbol', 422, 'symbol tidak sah (contoh: BTCUSDT).');
  }

  let quoteAmount = null;
  if (action === 'BUY') {
    quoteAmount = Number(body?.quote_amount_usd);
    if (!Number.isFinite(quoteAmount) || quoteAmount < 1 || quoteAmount > 100000) {
      throw new AppError(
        'invalid_quote_amount',
        422,
        'quote_amount_usd mesti antara 1 dan 100,000.',
      );
    }
    quoteAmount = quoteAmount.toFixed(2);
  }

  const closeReason =
    body?.close_reason === 'risk_stop' ? 'risk_stop' : 'ai_take_profit';

  let allocatedCredits = 0;
  if (body?.allocated_credits !== undefined) {
    allocatedCredits = Number(body.allocated_credits);
    if (!Number.isInteger(allocatedCredits) || allocatedCredits < 0 || allocatedCredits > 1000000) {
      throw new AppError(
        'invalid_allocated_credits',
        422,
        'allocated_credits mesti integer 0–1,000,000.',
      );
    }
  }

  return {
    user_id: userId,
    signal_id: signalId,
    source,
    action,
    symbol,
    quoteAmount,
    closeReason,
    allocatedCredits,
    metadata: safeMetadata(body?.metadata),
  };
}

function validateKeyInput(body) {
  const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
  const secret = typeof body?.secret === 'string' ? body.secret.trim() : '';

  if (!API_KEY_RE.test(apiKey) || !API_KEY_RE.test(secret)) {
    throw new AppError(
      'invalid_api_key_format',
      422,
      'API Key dan Secret Key mesti 16–128 aksara alfanumerik.',
    );
  }

  if (apiKey === secret) {
    throw new AppError('invalid_api_key_format', 422, 'API Key dan Secret tidak boleh sama.');
  }

  return { apiKey, secret };
}

export async function saveUserKey(env, userId, body, fetchImpl) {
  const { apiKey, secret } = validateKeyInput(body);

  // Sahkan kebenaran SEBELUM menyimpan apa-apa.
  const restrictions = await getApiRestrictions({ apiKey, secret, env, fetchImpl });
  const permissions = assertKeyPermissions(restrictions);

  const encrypted = await encryptJson({ apiKey, secret }, env, userId);
  const fingerprint = await apiKeyFingerprint(apiKey);
  const hint = apiKey.slice(-4);

  try {
    await saveKey(
      env,
      {
        p_user_id: userId,
        p_ciphertext: encrypted.ciphertext,
        p_iv: encrypted.iv,
        p_key_version: encrypted.keyVersion,
        p_key_hint: hint,
        p_fingerprint: fingerprint,
        p_permissions: permissions,
      },
      fetchImpl,
    );
  } catch (err) {
    throw mapDbError(err);
  }

  return {
    ok: true,
    key: {
      connected: true,
      hint,
      fingerprint,
      permissions,
      keyVersion: encrypted.keyVersion,
    },
  };
}

export async function revokeUserKey(env, userId, fetchImpl) {
  try {
    const revoked = await revokeKey(env, { p_user_id: userId }, fetchImpl);
    return { ok: true, revoked: revoked === true };
  } catch (err) {
    throw mapDbError(err);
  }
}

export async function readUserStatus(env, token, fetchImpl) {
  try {
    const row = await getStatus(env, token, fetchImpl);
    if (!row) throw new AppError('status_unavailable', 503, 'Status tidak tersedia.');
    return {
      hasAccess: row.out_has_access === true,
      subscriptionExpiresAt: row.out_subscription_expires_at ?? null,
      keyConnected: row.out_key_connected === true,
      keyHint: row.out_key_hint ?? null,
      keyFingerprint: row.out_key_fingerprint ?? null,
      keyPermissions: row.out_key_permissions ?? null,
      alphaVault: Number(row.out_alpha_vault ?? 0),
      creditsPerSignal: Number(row.out_credits_per_signal ?? 5),
      openPositions: Number(row.out_open_positions ?? 0),
      unpaidFeeUsd: Number(row.out_unpaid_fee_usd ?? 0),
      vantReserve: Number(row.out_vant_reserve ?? 0),
      canOpenTrade: row.out_can_open_trade !== false,
      settlementVault: Number(row.out_settlement_vault ?? 0),
      autoTradeTrackerUsd: Number(row.out_auto_trade_tracker_usd ?? 0),
      realizedPnlUsd: Number(row.out_realized_pnl_usd ?? 0),
      highWaterMarkUsd: Number(row.out_high_water_mark_usd ?? 0),
    };
  } catch (err) {
    throw mapDbError(err);
  }
}

async function loadCredentials(env, userId, fetchImpl) {
  let record;
  try {
    record = await getKey(env, { p_user_id: userId }, fetchImpl);
  } catch (err) {
    throw mapDbError(err);
  }

  if (!record || record.out_revoked_at) {
    throw new AppError('api_key_missing', 409, 'Sila sambungkan API Key Binance dahulu.');
  }

  return decryptJson(
    {
      ciphertext: record.out_ciphertext,
      iv: record.out_iv,
      keyVersion: record.out_key_version,
    },
    env,
    userId,
  );
}

async function clientOrderIdFor(signalId) {
  const hash = await sha256Hex(`blackvant:${signalId}`);
  return `bv${hash.slice(0, 20)}`;
}

export async function executeSignal(env, input, fetchImpl) {
  const signal = validateSignal(input);
  // Simbol kanonik Binance: satu posisi terbuka per pasangan sebenar,
  // walaupun AI menghantar BTCUSD atau BTCUSDT.
  const exchangeSymbol = toSpotSymbol(signal.symbol);

  // Preflight: jangan caj jika kunci tiada. Charge DB tetap menyemak akses + baki.
  let keyRecord;
  try {
    keyRecord = await getKey(env, { p_user_id: signal.user_id }, fetchImpl);
  } catch (err) {
    throw mapDbError(err);
  }
  if (!keyRecord || keyRecord.out_revoked_at) {
    throw new AppError('api_key_missing', 409, 'Sila sambungkan API Key Binance dahulu.');
  }

  let charge;
  try {
    charge = await chargeSignal(
      env,
      {
        p_user_id: signal.user_id,
        p_signal_id: signal.signal_id,
        p_source: signal.source,
        p_action: signal.action,
        p_symbol: exchangeSymbol,
        p_payload: signal.metadata,
      },
      fetchImpl,
    );
  } catch (err) {
    throw mapDbError(err);
  }

  if (!charge) {
    throw new AppError('charge_failed', 500, 'Caj kredit gagal.');
  }

  const alreadyCharged = charge.out_already_charged === true;
  const chargeStatus = String(charge.out_status ?? '');
  if (alreadyCharged && chargeStatus !== 'charged') {
    throw new AppError('duplicate_signal', 409, 'Signal ini sudah diproses.');
  }

  const creditsCharged = Number(charge.out_credits ?? 5);
  const alphaVaultAfter = Number(charge.out_balance_after ?? 0);

  let orderAttempted = false;
  let positionRecorded = false;

  try {
    const credentials = await loadCredentials(env, signal.user_id, fetchImpl);
    const clientOrderId = await clientOrderIdFor(signal.signal_id);

    let order;
    let positionId = null;
    let settlement = null;

    if (signal.action === 'BUY') {
      let existing;
      try {
        existing = await getOpenPosition(
          env,
          { p_user_id: signal.user_id, p_symbol: exchangeSymbol },
          fetchImpl,
        );
      } catch (err) {
        throw mapDbError(err);
      }

      if (existing) {
        throw new AppError('position_already_open', 409, 'Sudah ada posisi terbuka untuk simbol ini.');
      }

      orderAttempted = true;
      order = await placeMarketOrder({
        apiKey: credentials.apiKey,
        secret: credentials.secret,
        symbol: exchangeSymbol,
        side: 'BUY',
        quoteOrderQty: signal.quoteAmount,
        clientOrderId,
        env,
        fetchImpl,
      });
      const fill = await summarizeOrder(order, { env, fetchImpl });

      let opened;
      try {
        opened = await openPosition(
          env,
          {
            p_user_id: signal.user_id,
            p_signal_id: signal.signal_id,
            p_symbol: exchangeSymbol,
            p_entry_price: fill.avgPrice,
            p_quantity: fill.executedQty,
            p_allocated_credits: signal.allocatedCredits,
            p_entry_fee_usd: fill.feeUsd,
            p_exchange_order_id: fill.orderId,
            p_fee_incomplete: fill.feeIncomplete,
          },
          fetchImpl,
        );
      } catch {
        console.error(
          JSON.stringify({
            level: 'critical',
            event: 'position_record_failed',
            signal_id: signal.signal_id,
            order_id: fill.orderId,
          }),
        );
        throw new AppError(
          'position_record_failed',
          502,
          'Order dihantar ke Binance tetapi posisi gagal direkod. Hubungi sokongan.',
        );
      }

      positionId = opened?.out_position_id ?? null;
      positionRecorded = Boolean(positionId);
      if (!positionId) {
        throw new AppError(
          'position_record_failed',
          502,
          'Order dihantar tetapi posisi gagal direkod.',
        );
      }

      await touchKey(env, { p_user_id: signal.user_id }, fetchImpl).catch(() => {});

      return {
        ok: true,
        signalId: signal.signal_id,
        status: 'executed',
        action: signal.action,
        creditsCharged,
        alphaVaultAfter,
        order: {
          id: fill.orderId,
          clientOrderId: fill.clientOrderId,
          symbol: exchangeSymbol,
          side: 'BUY',
          executedQty: fill.executedQty,
          quoteQty: fill.quoteQty,
          avgPrice: fill.avgPrice,
          feeUsd: fill.feeUsd,
          feeIncomplete: fill.feeIncomplete,
        },
        position: { id: positionId, status: 'open' },
        settlement: null,
      };
    }

    // SELL: tutup posisi spot sedia ada (spot tidak boleh short).
    let existing;
    try {
      existing = await getOpenPosition(
        env,
        { p_user_id: signal.user_id, p_symbol: exchangeSymbol },
        fetchImpl,
      );
    } catch (err) {
      throw mapDbError(err);
    }

    if (!existing) {
      throw new AppError('no_open_position', 409, 'Tiada posisi terbuka untuk dijual.');
    }

    orderAttempted = true;
    order = await placeMarketOrder({
      apiKey: credentials.apiKey,
      secret: credentials.secret,
      symbol: exchangeSymbol,
      side: 'SELL',
      quantity: existing.out_quantity,
      clientOrderId,
      env,
      fetchImpl,
    });
    const fill = await summarizeOrder(order, { env, fetchImpl });

    try {
      settlement = await closePosition(
        env,
        {
          p_user_id: signal.user_id,
          p_position_id: existing.out_id,
          p_exit_price: fill.avgPrice,
          p_close_reason: signal.closeReason,
          p_exit_fee_usd: fill.feeUsd,
          p_exit_fee_incomplete: fill.feeIncomplete,
        },
        fetchImpl,
      );
    } catch {
      console.error(
        JSON.stringify({
          level: 'critical',
          event: 'close_record_failed',
          signal_id: signal.signal_id,
          order_id: fill.orderId,
        }),
      );
      throw new AppError(
        'close_record_failed',
        502,
        'Order jual dihantar tetapi penutupan posisi gagal direkod. Hubungi sokongan.',
      );
    }

    positionRecorded = true;
    await touchKey(env, { p_user_id: signal.user_id }, fetchImpl).catch(() => {});

    return {
      ok: true,
      signalId: signal.signal_id,
      status: 'executed',
      action: signal.action,
      creditsCharged,
      alphaVaultAfter,
      order: {
        id: fill.orderId,
        clientOrderId: fill.clientOrderId,
        symbol: exchangeSymbol,
        side: 'SELL',
        executedQty: fill.executedQty,
        quoteQty: fill.quoteQty,
        avgPrice: fill.avgPrice,
        feeUsd: fill.feeUsd,
        feeIncomplete: fill.feeIncomplete,
      },
      position: { id: existing.out_id, status: 'closed' },
      settlement: settlement
        ? {
            grossPnlUsd: Number(settlement.out_gross_pnl_usd ?? 0),
            netPnlUsd: Number(settlement.out_net_pnl_usd ?? 0),
            performanceFeeUsd: Number(settlement.out_performance_fee_usd ?? 0),
            traderShareUsd: Number(settlement.out_trader_share_usd ?? 0),
            traderBalanceUsd: Number(settlement.out_trader_balance_usd ?? 0),
            platformBalanceUsd: Number(settlement.out_platform_balance_usd ?? 0),
            feeIncomplete: settlement.out_fee_incomplete === true,
          }
        : null,
    };
  } catch (err) {
    const appErr = toAppError(err);

    // Refund hanya jika kita pasti order TIDAK diterima Binance.
    const definitelyRejected =
      err instanceof BinanceError
        ? SAFE_REFUND_CODES.has(err.code)
        : orderAttempted === false;

    if (!orderAttempted || definitelyRejected) {
      await refundSignal(
        env,
        { p_signal_id: signal.signal_id, p_reason: safeErrorCode(appErr) },
        fetchImpl,
      ).catch(() => {});
      await failSignal(
        env,
        { p_signal_id: signal.signal_id, p_error_code: safeErrorCode(appErr) },
        fetchImpl,
      ).catch(() => {});
    } else {
      // Order mungkin sudah sampai ke Binance: JANGAN refund.
      await failSignal(
        env,
        { p_signal_id: signal.signal_id, p_error_code: safeErrorCode(appErr) },
        fetchImpl,
      ).catch(() => {});
      if (!positionRecorded) {
        console.error(
          JSON.stringify({
            level: 'critical',
            event: 'order_not_recorded',
            signal_id: signal.signal_id,
            code: safeErrorCode(appErr),
          }),
        );
      }
    }

    throw appErr;
  }
}

/**
 * Tutup posisi atas permintaan pengguna (Stop). Harga exit TIDAK diambil
 * daripada klien — ia datang daripada fill MARKET Binance.
 */
export async function closePositionForUser(env, userId, positionId, fetchImpl) {
  const pid = validateUuid(positionId, 'position_id');

  let position;
  try {
    position = await getPosition(env, { p_position_id: pid }, fetchImpl);
  } catch (err) {
    throw mapDbError(err);
  }

  if (!position || position.out_user_id !== userId) {
    throw new AppError('position_not_found', 404, 'Posisi tidak dijumpai.');
  }

  if (position.out_status === 'closed') {
    return {
      ok: true,
      positionId: pid,
      order: null,
      settlement: {
        grossPnlUsd: Number(position.out_gross_pnl_usd ?? 0),
        netPnlUsd: Number(position.out_net_pnl_usd ?? 0),
        performanceFeeUsd: Number(position.out_performance_fee_usd ?? 0),
        traderShareUsd: Number(position.out_trader_share_usd ?? 0),
        traderBalanceUsd: Number(position.out_trader_balance_usd ?? 0),
        platformBalanceUsd: 0,
        alreadyClosed: true,
        feeIncomplete: position.out_fee_incomplete === true,
        closedAt: position.out_closed_at ?? null,
      },
    };
  }

  const credentials = await loadCredentials(env, userId, fetchImpl);
  const clientOrderId = await clientOrderIdFor(`close:${pid}`);

  const order = await placeMarketOrder({
    apiKey: credentials.apiKey,
    secret: credentials.secret,
    symbol: toSpotSymbol(position.out_symbol),
    side: 'SELL',
    quantity: position.out_quantity,
    clientOrderId,
    env,
    fetchImpl,
  });

  const fill = await summarizeOrder(order, { env, fetchImpl });

  let settlement;
  try {
    settlement = await closePosition(
      env,
      {
        p_user_id: userId,
        p_position_id: pid,
        p_exit_price: fill.avgPrice,
        p_close_reason: 'user_stop',
        p_exit_fee_usd: fill.feeUsd,
        p_exit_fee_incomplete: fill.feeIncomplete,
      },
      fetchImpl,
    );
  } catch {
    console.error(
      JSON.stringify({
        level: 'critical',
        event: 'user_close_record_failed',
        order_id: fill.orderId,
        position_id: pid,
      }),
    );
    throw new AppError(
      'close_record_failed',
      502,
      'Order jual dihantar tetapi penutupan posisi gagal direkod. Hubungi sokongan.',
    );
  }

  await touchKey(env, { p_user_id: userId }, fetchImpl).catch(() => {});

  return {
    ok: true,
    positionId: pid,
    order: {
      id: fill.orderId,
      clientOrderId: fill.clientOrderId,
      symbol: position.out_symbol,
      side: 'SELL',
      executedQty: fill.executedQty,
      avgPrice: fill.avgPrice,
      feeUsd: fill.feeUsd,
      feeIncomplete: fill.feeIncomplete,
    },
    settlement: settlement
      ? {
          grossPnlUsd: Number(settlement.out_gross_pnl_usd ?? 0),
          netPnlUsd: Number(settlement.out_net_pnl_usd ?? 0),
          performanceFeeUsd: Number(settlement.out_performance_fee_usd ?? 0),
          traderShareUsd: Number(settlement.out_trader_share_usd ?? 0),
          traderBalanceUsd: Number(settlement.out_trader_balance_usd ?? 0),
          platformBalanceUsd: Number(settlement.out_platform_balance_usd ?? 0),
          alreadyClosed: settlement.out_already_closed === true,
          feeIncomplete: settlement.out_fee_incomplete === true,
        }
      : null,
  };
}

export async function activateSubscriptionForUser(env, body, fetchImpl) {
  const userId = validateUuid(body?.user_id, 'user_id');
  const paymentId = String(body?.payment_id ?? '').trim();
  if (!/^[A-Za-z0-9:_-]{3,160}$/.test(paymentId)) {
    throw new AppError('invalid_payment_id', 422, 'payment_id tidak sah.');
  }

  const days = body?.days === undefined ? 30 : Number(body.days);
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    throw new AppError('invalid_period', 422, 'days mesti integer 1–366.');
  }

  const amount = body?.amount_usd === undefined ? 19 : Number(body.amount_usd);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) {
    throw new AppError('invalid_amount', 422, 'amount_usd tidak sah.');
  }

  let result;
  try {
    result = await activateSubscription(
      env,
      {
        p_user_id: userId,
        p_payment_id: paymentId,
        p_days: days,
        p_amount_usd: amount,
        p_metadata: safeMetadata(body?.metadata),
      },
      fetchImpl,
    );
  } catch (err) {
    throw mapDbError(err);
  }

  const row = Array.isArray(result) ? result[0] : result;
  if (!row) throw new AppError('subscription_failed', 500, 'Langganan gagal diaktifkan.');

  return {
    ok: true,
    userId: row.out_user_id,
    paymentId: row.out_payment_id,
    expiresAt: row.out_expires_at,
    activated: row.out_activated === true,
    amountUsd: Number(row.out_amount_usd ?? amount),
  };
}

export function encryptionVersion(env) {
  return keyVersion(env);
}
