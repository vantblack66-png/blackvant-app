import { AppError } from './errors.js';
import { hmacSha256Hex } from './crypto.js';

export class BinanceError extends AppError {
  constructor(code, status, publicMessage, exchangeCode = null, exchangeMessage = '') {
    super(code, status, publicMessage);
    this.name = 'BinanceError';
    this.exchangeCode = exchangeCode;
    this.exchangeMessage = exchangeMessage;
  }
}

export function binanceBase(env) {
  const value = String(env?.BINANCE_API_BASE ?? 'https://api.binance.com').trim();
  return value.replace(/\/+$/, '');
}

const QUOTE_SUFFIXES = ['FDUSD', 'USDT', 'USDC', 'TUSD', 'BUSD', 'BTC', 'ETH', 'BNB', 'EUR', 'TRY', 'BRL'];
const STABLE_QUOTES = new Set(['USDT', 'USDC', 'FDUSD', 'TUSD', 'BUSD', 'BRL', 'EUR', 'TRY']);

/**
 * Simbol platform (UI/Radar) → pasangan Binance SPOT.
 * Aset TradFi/futures dalam senarai platform TIDAK boleh didagangkan di spot;
 * ia ditolak dengan `unsupported_market` dan 5 kredit direfund.
 */
const PLATFORM_TO_SPOT = {
  BTCUSD: 'BTCUSDT',
  ETHUSD: 'ETHUSDT',
  SOLUSD: 'SOLUSDT',
  BNBUSD: 'BNBUSDT',
  XRPUSD: 'XRPUSDT',
  ADAUSD: 'ADAUSDT',
  DOGEUSD: 'DOGEUSDT',
  LINKUSD: 'LINKUSDT',
  // Kripto tambahan — Binance Spot (22 kripto keseluruhan)
  AVAXUSD: 'AVAXUSDT',
  DOTUSD: 'DOTUSDT',
  TRXUSD: 'TRXUSDT',
  LTCUSD: 'LTCUSDT',
  BCHUSD: 'BCHUSDT',
  NEARUSD: 'NEARUSDT',
  APTUSD: 'APTUSDT',
  SUIUSD: 'SUIUSDT',
  ARBUSD: 'ARBUSDT',
  OPUSD: 'OPUSDT',
  ATOMUSD: 'ATOMUSDT',
  INJUSD: 'INJUSDT',
  PEPEUSD: 'PEPEUSDT',
  TONUSD: 'TONUSDT',
  // XAUUSD dijejaki melalui PAXG/USDT (token emas) — proksi spot.
  XAUUSD: 'PAXGUSDT',
};

const FUTURES_ONLY = new Set([
  'XPTUSD', 'XPDUSD', 'COPPERUSD', 'WTIUSD', 'BRENTUSD', 'NATGASUSD',
  'USDBRLUSD', 'SPYUSD', 'QQQUSD', 'NVDAUSD', 'XAGUSD',
]);

/**
 * 8 pasangan Forex major — data dari Twelve Data, BUKAN Binance.
 * Binance tiada pasangan FX spot; auto-trade sebenar mesti menolak simbol ini
 * SEBELUM sebarang order atau caj kredit. Hanya Alpha Vault (simulasi)
 * menyokongnya.
 */
const FOREX_SYMBOLS = new Set([
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY',
]);

export function toSpotSymbol(symbol) {
  const upper = String(symbol ?? '').trim().toUpperCase();
  if (FOREX_SYMBOLS.has(upper)) {
    throw new AppError(
      'forex_not_tradeable',
      422,
      'Binance tidak menyediakan Forex. Pasangan ini hanya tersedia untuk simulasi Alpha Vault.',
    );
  }
  if (FUTURES_ONLY.has(upper)) {
    throw new AppError(
      'unsupported_market',
      422,
      'Pasaran ini hanya tersedia di Binance Futures; auto-trade spot tidak menyokongnya.',
    );
  }
  return PLATFORM_TO_SPOT[upper] ?? upper;
}

export function splitSymbol(symbol) {
  const upper = String(symbol ?? '').toUpperCase();
  for (const suffix of QUOTE_SUFFIXES) {
    if (upper.length > suffix.length && upper.endsWith(suffix)) {
      return { base: upper.slice(0, -suffix.length), quote: suffix };
    }
  }
  return { base: upper, quote: 'USDT' };
}

function decimalString(value, digits = 12) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return '0';
  return n.toFixed(digits).replace(/\.?0+$/, '');
}

function mapExchangeError(status, payload) {
  const exchangeCode = Number(payload?.code ?? 0) || null;
  const message = String(payload?.msg ?? '');

  if (status === 429 || status === 418) {
    return new BinanceError(
      'exchange_rate_limited',
      503,
      'Binance mengehadkan kadar permintaan. Cuba sebentar lagi.',
      exchangeCode,
      message,
    );
  }

  if (message.toLowerCase().includes('duplicate order')) {
    return new BinanceError(
      'exchange_duplicate_order',
      409,
      'Arahan yang sama telah dihantar ke Binance.',
      exchangeCode,
      message,
    );
  }

  if (
    exchangeCode === -2008 ||
    exchangeCode === -2009 ||
    exchangeCode === -2014 ||
    exchangeCode === -2015 ||
    exchangeCode === -1022
  ) {
    return new BinanceError(
      'exchange_auth_failed',
      422,
      'Binance menolak kunci API. Semak kebenaran dan sekatan IP.',
      exchangeCode,
      message,
    );
  }

  if (exchangeCode === -1021) {
    return new BinanceError(
      'exchange_timestamp',
      502,
      'Masa pelayan tidak segerak dengan Binance.',
      exchangeCode,
      message,
    );
  }

  if (exchangeCode === -2010) {
    const insufficient = message.toLowerCase().includes('insufficient');
    return new BinanceError(
      insufficient ? 'exchange_insufficient_balance' : 'exchange_rejected',
      422,
      insufficient
        ? 'Baki Binance tidak mencukupi untuk order ini.'
        : 'Binance menolak order ini.',
      exchangeCode,
      message,
    );
  }

  if (exchangeCode === -1013) {
    return new BinanceError(
      'exchange_filter',
      422,
      'Kuantiti/nilai order tidak memenuhi had Binance.',
      exchangeCode,
      message,
    );
  }

  if (exchangeCode === -2011 || exchangeCode === -2013) {
    return new BinanceError(
      'exchange_order_not_found',
      404,
      'Order tidak dijumpai di Binance.',
      exchangeCode,
      message,
    );
  }

  return new BinanceError(
    'exchange_error',
    502,
    'Binance tidak dapat memproses permintaan ini.',
    exchangeCode,
    message,
  );
}

async function binanceFetch(url, init, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, init);
  } catch {
    throw new BinanceError(
      'exchange_unreachable',
      502,
      'Binance tidak dapat dihubungi. Cuba lagi.',
    );
  }

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    // Diagnostik selamat: status + content-type sahaja, bukan body/msg Binance.
    console.warn(
      JSON.stringify({
        event: 'binance_http_error',
        status: response.status,
        content_type: response.headers.get('content-type') || '',
      }),
    );
    throw mapExchangeError(response.status, payload);
  }

  if (!payload || typeof payload !== 'object') {
    throw new BinanceError(
      'exchange_invalid_response',
      502,
      'Respons Binance tidak sah.',
    );
  }

  return payload;
}

/**
 * Hantar request bertandatangan HMAC-SHA256.
 * Parameter diletakkan pada query string (disokong untuk GET/POST Binance Spot).
 */
export async function signedRequest({
  apiKey,
  secret,
  path,
  params = {},
  method = 'GET',
  env,
  fetchImpl,
}) {
  if (!apiKey || !secret) {
    throw new BinanceError('api_key_missing', 409, 'Kunci Binance tidak lengkap.');
  }

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  query.set('timestamp', String(Date.now()));
  query.set('recvWindow', '5000');

  const payload = query.toString();
  const signature = await hmacSha256Hex(secret, payload);
  query.set('signature', signature);

  return binanceFetch(
    `${binanceBase(env)}${path}?${query.toString()}`,
    {
      method,
      headers: {
        'X-MBX-APIKEY': apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'User-Agent': 'BlackVant-AutoTrade/1.0',
      },
    },
    fetchImpl,
  );
}

export async function getApiRestrictions({ apiKey, secret, env, fetchImpl }) {
  try {
    return await signedRequest({
      apiKey,
      secret,
      path: '/sapi/v1/account/apiRestrictions',
      env,
      fetchImpl,
    });
  } catch (err) {
    if (err instanceof BinanceError && err.code === 'exchange_auth_failed') {
      throw new BinanceError(
        'api_key_invalid',
        422,
        'Kunci API tidak sah atau tiada kebenaran membaca.',
        err.exchangeCode,
        err.exchangeMessage,
      );
    }
    throw err;
  }
}

/**
 * Wajib: read + spot trade, dan TIADA kebenaran mengeluarkan dana.
 * Internal transfer / universal transfer juga ditolak kerana ia boleh
 * memindahkan dana keluar dari akaun spot.
 */
export function assertKeyPermissions(data) {
  if (data?.enableReading !== true) {
    throw new AppError(
      'api_key_read_required',
      422,
      'Kunci API mesti mempunyai kebenaran Read.',
    );
  }

  if (data?.enableSpotAndMarginTrading !== true) {
    throw new AppError(
      'api_key_trade_required',
      422,
      'Kunci API mesti mempunyai kebenaran Spot Trading.',
    );
  }

  if (data?.enableWithdrawals !== false) {
    throw new AppError(
      'api_key_withdraw_forbidden',
      422,
      'Kunci API tidak boleh mempunyai kebenaran Withdraw. Sila buat kunci baharu tanpa Withdraw.',
    );
  }

  if (data?.enableInternalTransfer === true || data?.permitsUniversalTransfer === true) {
    throw new AppError(
      'api_key_transfer_forbidden',
      422,
      'Kunci API tidak boleh mempunyai kebenaran Internal/Universal Transfer.',
    );
  }

  return {
    read: true,
    trade: true,
    withdraw: false,
    internalTransfer: false,
    universalTransfer: false,
    futures: data?.enableFutures === true,
    margin: data?.enableMarginLoan === true,
    ipRestricted: data?.ipRestrict === true,
  };
}

export async function placeMarketOrder({
  apiKey,
  secret,
  symbol,
  side,
  quantity,
  quoteOrderQty,
  clientOrderId,
  env,
  fetchImpl,
}) {
  const params = {
    symbol,
    side,
    type: 'MARKET',
    newOrderRespType: 'FULL',
    newClientOrderId: clientOrderId,
  };

  if (side === 'BUY') {
    if (!quoteOrderQty) {
      throw new AppError('invalid_order', 422, 'Nilai order diperlukan untuk beli.');
    }
    params.quoteOrderQty = quoteOrderQty;
  } else {
    if (!quantity) {
      throw new AppError('invalid_order', 422, 'Kuantiti diperlukan untuk jual.');
    }
    params.quantity = quantity;
  }

  return signedRequest({
    apiKey,
    secret,
    path: '/api/v3/order',
    params,
    method: 'POST',
    env,
    fetchImpl,
  });
}

export async function fetchTickerPrice({ symbol, env, fetchImpl }) {
  const payload = await binanceFetch(
    `${binanceBase(env)}/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}`,
    { method: 'GET' },
    fetchImpl,
  );
  const price = Number(payload.price);
  if (!Number.isFinite(price) || price <= 0) {
    throw new BinanceError('exchange_invalid_price', 502, 'Harga Binance tidak sah.');
  }
  return price;
}

async function commissionToUsd({
  commission,
  asset,
  avgPrice,
  base,
  quote,
  env,
  fetchImpl,
}) {
  const amount = Number(commission);
  if (!Number.isFinite(amount) || amount <= 0) return { usd: 0, complete: true };

  if (STABLE_QUOTES.has(asset)) {
    // Anggap stablecoin ≈ USD. BRL/EUR/TRY bukan stable USD; tandakan incomplete.
    if (asset === 'BRL' || asset === 'EUR' || asset === 'TRY') {
      return { usd: 0, complete: false };
    }
    return { usd: amount, complete: true };
  }

  if (asset === base) {
    return { usd: amount * avgPrice, complete: true };
  }

  if (asset === quote) {
    return { usd: amount, complete: true };
  }

  // Komisen dalam BNB/aset lain: tukar melalui pasangan <asset>USDT.
  try {
    const price = await fetchTickerPrice({ symbol: `${asset}USDT`, env, fetchImpl });
    return { usd: amount * price, complete: true };
  } catch {
    return { usd: 0, complete: false };
  }
}

/**
 * Kira harga purata, kuantiti, nilai quote dan fee USD daripada respons order.
 * Fee dikira daripada setiap fill; jika aset komisen tidak dapat ditukar,
 * feeIncomplete=true (jangan reka angka).
 */
export async function summarizeOrder(order, { env, fetchImpl }) {
  const { base, quote } = splitSymbol(order.symbol);

  let qty = Number(order.executedQty);
  let quoteQty = Number(order.cummulativeQuoteQty);

  if (!Number.isFinite(qty) || qty <= 0) {
    qty = 0;
    quoteQty = 0;
    for (const fill of order.fills ?? []) {
      qty += Number(fill.qty ?? 0);
      quoteQty += Number(fill.qty ?? 0) * Number(fill.price ?? 0);
    }
  }

  if (!Number.isFinite(quoteQty) || quoteQty <= 0) {
    quoteQty = 0;
    for (const fill of order.fills ?? []) {
      quoteQty += Number(fill.qty ?? 0) * Number(fill.price ?? 0);
    }
  }

  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(quoteQty) || quoteQty <= 0) {
    throw new BinanceError(
      'exchange_empty_fill',
      502,
      'Binance tidak memulangkan butiran fill.',
    );
  }

  const avgPrice = quoteQty / qty;

  let feeUsd = 0;
  let feeIncomplete = false;
  for (const fill of order.fills ?? []) {
    const converted = await commissionToUsd({
      commission: fill.commission,
      asset: String(fill.commissionAsset ?? ''),
      avgPrice,
      base,
      quote,
      env,
      fetchImpl,
    });
    feeUsd += converted.usd;
    if (!converted.complete) feeIncomplete = true;
  }

  return {
    orderId: String(order.orderId ?? ''),
    clientOrderId: String(order.clientOrderId ?? ''),
    status: String(order.status ?? 'UNKNOWN'),
    executedQty: decimalString(qty),
    quoteQty: decimalString(quoteQty),
    avgPrice: decimalString(avgPrice),
    feeUsd: decimalString(feeUsd, 8),
    feeIncomplete,
    fills: Array.isArray(order.fills) ? order.fills.length : 0,
  };
}
