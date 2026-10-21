# Real Auto-Trade Engine (Fasa 13)

**Status:** Migrasi telah diapply ke Supabase production (`vsywpsnhxiqomtpywvtr`)
dan `worker-autotrade` telah dideploy pada 2026-10-20:

- Worker: <https://blackvant-autotrade.blackvant.workers.dev>
- Frontend production: <https://blackvant.space> (default backend URL dibakar semasa build)

**Skop:** Binance Spot sahaja. Satu posisi terbuka per pengguna per simbol.
Langganan $19/bulan + kos 5 kredit/signal + profit split 70/30 (30% performance fee).

---

## 1. Seni bina

```
AI Radar / Alpha Vault (server-side)
        │  POST /signal  (HMAC-SHA256 + timestamp)
        ▼
┌─────────────────────────────────────────────────────────────┐
│ worker-autotrade (Cloudflare Worker)                        │
│                                                             │
│  1. Sahkan HMAC → 2. Caj 5 kredit (RPC, atomik)             │
│  3. Baca kunci Binance (ciphertext) → nyahsulit AES-256-GCM │
│  4. Hantar MARKET order ke Binance (API key pengguna)        │
│  5. Rekod posisi / tutup posisi + P&L + fee 30% (RPC)        │
└─────────────────────────────────────────────────────────────┘
        │                                    │
        ▼                                    ▼
   Binance Spot API                  Supabase Postgres
   (read + trade, NO withdraw)       profiles / treasury / positions
                                     platform_settlement_vault
```

Frontend **tidak pernah** memegang secret. Ia hanya:
- membaca `get_auto_trade_status()` dan `auto_trade_positions` (RLS),
- menghantar API key ke `POST /keys` (JWT),
- memanggil `POST /positions/:id/close` (JWT) untuk Stop.

---

## 2. Fail

| Fail | Tujuan |
|---|---|
| `supabase/migrations/20261020200000_auto_trade_engine.sql` | Kolum profil, langganan, kunci tersulit, signal/charge, posisi, platform vault, semua RPC |
| `supabase/migrations/20261020230000_autotrade_key_subscription_gate.sql` | Gate langganan pada RPC simpan API Key |
| `supabase/migrations/20261020250000_autotrade_profit_split_70_30.sql` | Profit split 70/30, trader share ke settlement_vault |
| `supabase/tests/phase13_auto_trade_engine.test.mjs` | 94 ujian PGlite: langganan, kredit, refund, P&L, profit split, RLS/GRANT, gate kunci |
| `worker-autotrade/src/crypto.js` | AES-256-GCM, HMAC, fingerprint |
| `worker-autotrade/src/binance.js` | Tandatangan Binance, semakan permission, MARKET order, kira fill/fee |
| `worker-autotrade/src/supabase.js` | RPC service-role / user-JWT |
| `worker-autotrade/src/auth.js` | HMAC request dalaman + replay window |
| `worker-autotrade/src/engine.js` | Aliran signal, refund, stop pengguna, langganan |
| `worker-autotrade/src/index.js` | HTTP routes + CORS + error handling |
| `tests/worker-autotrade/worker.test.mjs` | 29 ujian: kripto, endpoint, gate langganan, profit split, tandatangan, tiada rahsia dalam log |

---

## 3. Pangkalan data

### Kolum baharu `profiles`

| Kolum | Jenis | Nota |
|---|---|---|
| `has_auto_trade_access` | `boolean not null default false` | Pernah membeli langganan |
| `subscription_expires_at` | `timestamptz` | Sumber kebenaran akses: mesti `> now()` |

### Jadual

| Jadual | Nota |
|---|---|
| `auto_trade_subscriptions` | `payment_id UNIQUE`; bayaran berulang tidak panjangkan dua kali |
| `binance_api_keys` | `ciphertext`, `iv`, `key_version`, `key_hint`, `api_key_fingerprint`; **tiada plaintext**; tiada GRANT klien |
| `auto_trade_security_log` | `key_saved`, `key_revoked`, `key_used`, `key_rejected`; fingerprint sahaja |
| `auto_trade_signals` | `signal_id UNIQUE`; status `received/charged/executed/failed/refunded` |
| `auto_trade_charges` | Satu caj per signal; `refunded_at` menghalang refund berganda |
| `auto_trade_positions` | Satu posisi terbuka per `(user_id, symbol)`; P&L + fee disimpan |
| `platform_settlement_vault` | Satu baris `blackvant`; hasil performance fee |
| `platform_ledger` | Satu `performance_fee` per posisi (UNIQUE index) |

`platform_settlement_vault` **berasingan** daripada `treasury.settlement_vault`
(dompet tunai pengguna untuk komisen affiliate).

### RPC

| RPC | Pemanggil | Fungsi |
|---|---|---|
| `activate_auto_trade_subscription(...)` | `service_role` | Aktif/sambung 30 hari, idempotent per `payment_id` |
| `auto_trade_charge_signal(...)` | `service_role` | Semak akses + baki, potong tepat **5** kredit, tulis ledger |
| `auto_trade_refund_signal(...)` | `service_role` | Pulangkan 5 kredit jika Binance menolak |
| `auto_trade_open_position(...)` | `service_role` | Rekod posisi selepas fill |
| `auto_trade_close_position(...)` | `service_role` sahaja | Kira P&L bersih daripada harga fill Binance, fee 30% jadi receivable + trader share 70% |
| `auto_trade_fail_signal(...)` | `service_role` | Tanda gagal dengan kod selamat |
| `get_auto_trade_status()` | `authenticated` | Status langganan/kunci/baki/posisi + unpaid fee + can_open_trade |
| `pay_auto_trade_fees()` | `authenticated` | Bayar semua fee tertunggak dari VANT Reserve (tiada partial) |
| `save_binance_api_key(...)` | `service_role` | Simpan ciphertext + audit |
| `revoke_binance_api_key(...)` | `service_role` | Null-kan ciphertext, set `revoked_at` |
| `get_binance_api_key(...)` | `service_role` | Baca ciphertext untuk worker |
| `touch_binance_api_key(...)` | `service_role` | `last_used_at` + audit `key_used` |
| `get_open_position` / `get_position` / `list_open_positions` | `service_role` | Baca posisi untuk engine |

Semua RPC `SECURITY DEFINER` dengan `search_path = public, pg_temp`.

---

## 4. API Worker

Base URL (cadangan): `https://blackvant-autotrade.blackvant.workers.dev`

### `GET /health`

```json
{ "ok": true, "service": "blackvant-autotrade", "version": "1.0.0" }
```

### `POST /keys` (alias `POST /connect`, `POST /api/autotrade/connect`) — simpan kunci Binance

`Authorization: Bearer <Supabase access token>`

```json
{ "apiKey": "ABCD...", "secret": "wxyz..." }
```

**Prasyarat langganan:** pengguna mesti mempunyai `profiles.has_auto_trade_access = true`
**dan** `profiles.subscription_expires_at > now()`. Tanpa langganan aktif, worker
memulangkan `403 auto_trade_access_required` sebelum memanggil Binance atau menyulitkan
kunci. RPC `save_binance_api_key` menyemak semula syarat yang sama di DB, jadi
memanggil RPC terus dengan `service_role` juga tidak boleh memintas gate ini.

Worker akan:
1. semak langganan aktif (status RPC melalui JWT pengguna),
2. semak format 16–128 aksara alfanumerik,
3. panggil `GET /sapi/v1/account/apiRestrictions` Binance,
4. **tolak** jika `enableWithdrawals` bukan `false`,
5. sulitkan `{apiKey, secret}` dengan AES-256-GCM (IV rawak 12 bait, tag 128-bit,
   AAD terikat kepada `user_id` + `key_version`),
6. simpan ciphertext + IV + fingerprint + hint sahaja. Tiada plaintext disimpan.

Respons (tiada rahsia, tiada ciphertext):

```json
{
  "ok": true,
  "key": {
    "connected": true,
    "hint": "Y5Z6",
    "fingerprint": "9f2c...",
    "permissions": {
      "read": true, "trade": true, "withdraw": false,
      "internalTransfer": false, "universalTransfer": false,
      "futures": false, "margin": false, "ipRestricted": false
    },
    "keyVersion": 1
  }
}
```

Ralat penting:

| HTTP | `error` | Maksud |
|---|---|---|
| 401 | `unauthorized` | Tiada/tamat JWT |
| 403 | `auto_trade_access_required` | Tiada langganan auto-trade aktif |
| 422 | `invalid_api_key_format` | Format salah |
| 422 | `api_key_invalid` | Binance menolak kunci |
| 422 | `api_key_read_required` | Tiada Read |
| 422 | `api_key_trade_required` | Tiada Spot Trading |
| 422 | `api_key_withdraw_forbidden` | Withdraw aktif — **ditolak** |
| 422 | `api_key_transfer_forbidden` | Internal/Universal Transfer aktif |
| 502 | `exchange_unreachable` | Binance tidak dapat dihubungi |

### `GET /keys`

```json
{
  "ok": true,
  "key": {
    "connected": true,
    "hint": "Y5Z6",
    "fingerprint": "9f2c...",
    "permissions": { "read": true, "trade": true, "withdraw": false }
  }
}
```

### `DELETE /keys`

```json
{ "ok": true, "revoked": true }
```

Ciphertext dan IV dikosongkan; `revoked_at` diisi. Rekod kekal untuk audit.

### `GET /status`

```json
{
  "ok": true,
  "status": {
    "hasAccess": true,
    "subscriptionExpiresAt": "2026-11-19T12:00:00Z",
    "keyConnected": true,
    "keyHint": "Y5Z6",
    "keyFingerprint": "9f2c...",
    "keyPermissions": { "read": true, "trade": true, "withdraw": false },
    "alphaVault": 95,
    "creditsPerSignal": 5,
    "openPositions": 1
  }
}
```

### `POST /positions/:id/close` — Stop pengguna

`Authorization: Bearer <Supabase access token>`

Body diabaikan (harga exit **tidak** diterima daripada klien). Worker:
1. baca posisi (mesti milik pengguna),
2. hantar `MARKET SELL` dengan kuantiti posisi,
3. guna harga purata fill Binance,
4. panggil `auto_trade_close_position(..., 'user_stop')`.

```json
{
  "ok": true,
  "positionId": "33333333-...",
  "order": { "id": "777", "side": "SELL", "avgPrice": "110000", "feeUsd": "0.05" },
  "settlement": {
    "grossPnlUsd": 5000,
    "netPnlUsd": 4999.95,
    "performanceFeeUsd": 1499.985,
    "traderShareUsd": 3499.965,
    "traderBalanceUsd": 3499.96,
    "platformBalanceUsd": 1499.985,
    "alreadyClosed": false
  }
}
```

### `POST /signal` — AI trigger (dalaman)

Header:
- `X-BV-Timestamp: <unix seconds>`
- `X-BV-Signature: HMAC-SHA256(secret, "<timestamp>.<raw body>")`

Body:

```json
{
  "signal_id": "radar-2026-10-20-BTCUSDT-01",
  "user_id": "11111111-1111-1111-1111-111111111111",
  "source": "radar",
  "action": "BUY",
  "symbol": "BTCUSDT",
  "quote_amount_usd": 100,
  "allocated_credits": 100,
  "reason": "breakout",
  "metadata": { "strategy": "momentum", "timeframe": "1h" }
}
```

- `BUY` membuka posisi baharu (`quoteOrderQty`).
- `SELL` menutup posisi spot sedia ada untuk simbol itu (`quantity`); spot tidak boleh short.
- `close_reason` pilihan: `risk_stop` (lalai `ai_take_profit`).
- `symbol` boleh jadi simbol platform (`BTCUSD`) atau Binance (`BTCUSDT`). Pemetaan
  spot (21 kripto): `BTCUSD→BTCUSDT`, `ETHUSD→ETHUSDT`, `SOLUSD→SOLUSDT`,
  `BNBUSD→BNBUSDT`, `XRPUSD→XRPUSDT`, `ADAUSD→ADAUSDT`, `DOGEUSD→DOGEUSDT`,
  `LINKUSD→LINKUSDT`, `AVAXUSD→AVAXUSDT`, `DOTUSD→DOTUSDT`, `TRXUSD→TRXUSDT`,
  `LTCUSD→LTCUSDT`, `BCHUSD→BCHUSDT`, `NEARUSD→NEARUSDT`, `APTUSD→APTUSDT`,
  `SUIUSD→SUIUSDT`, `ARBUSD→ARBUSDT`, `OPUSD→OPUSDT`, `ATOMUSD→ATOMUSDT`,
  `INJUSD→INJUSDT`, `PEPEUSD→PEPEUSDT`, dan `XAUUSD→PAXGUSDT`. **Simbol Binance
  kanonik** disimpan dalam DB, jadi `BTCUSD` dan `BTCUSDT` tidak boleh membuka
  dua posisi pada pasangan yang sama. Aset futures/TradFi (`XPTUSD`, `SPYUSD`,
  `USDBRLUSD`, dll.) ditolak dengan `unsupported_market` kerana engine ini spot
  sahaja.
- `signal_id` mesti unik. Jika sudah `executed`, worker pulangkan `409 duplicate_signal`
  dan **tidak** menghantar order kedua.

Aliran:
1. Semak kunci wujud (sebelum caj).
2. `auto_trade_charge_signal`: semak `has_auto_trade_access`, `subscription_expires_at > now()`,
   baki `alpha_vault >= 5`; potong 5; tulis ledger `adjustment` −5.
3. Hantar order dengan `newClientOrderId` deterministik daripada `signal_id`
   (Binance menolak duplicate).
4. Rekod posisi / tutup posisi.
5. Jika Binance menolak dengan pasti, refund 5 kredit dan tanda signal `failed`.

Response 200:

```json
{
  "ok": true,
  "signalId": "radar-2026-10-20-BTCUSDT-01",
  "status": "executed",
  "action": "BUY",
  "creditsCharged": 5,
  "alphaVaultAfter": 95,
  "order": {
    "id": "987654", "clientOrderId": "bv...", "symbol": "BTCUSDT",
    "side": "BUY", "executedQty": "0.001", "avgPrice": "100000",
    "feeUsd": "0.1", "feeIncomplete": false
  },
  "position": { "id": "33333333-...", "status": "open" },
  "settlement": null
}
```

Ralat:

| HTTP | `error` | Bila |
|---|---|---|
| 401 | `invalid_signature` / `stale_timestamp` | HMAC salah / > 5 minit |
| 402 | `insufficient_alpha_vault` | Baki < 5 |
| 403 | `auto_trade_access_required` | Tiada langganan aktif |
| 409 | `api_key_missing` | Kunci belum disambung |
| 409 | `duplicate_signal` | Signal sudah diproses |
| 409 | `position_already_open` | Sudah ada posisi simbol sama |
| 409 | `no_open_position` | SELL tanpa posisi |
| 422 | `exchange_rejected` / `exchange_insufficient_balance` | Binance menolak |
| 502 | `exchange_unreachable` | Rangkaian Binance gagal |

### `POST /subscription/activate` — pembayaran $19 (dalaman)

HMAC yang sama seperti `/signal`.

```json
{ "user_id": "...", "payment_id": "PAY-123", "days": 30, "amount_usd": 19 }
```

Respons:

```json
{
  "ok": true,
  "userId": "...",
  "paymentId": "PAY-123",
  "expiresAt": "2026-11-19T12:00:00Z",
  "activated": true,
  "amountUsd": 19
}
```

`payment_id` yang sama → `activated: false`, tarikh luput tidak berubah.
Bayaran kedua yang sah menyambung dari tarikh luput sedia ada (bukan dari `now()`).

---

## 5. Kiraan kredit & profit split 70/30

Founder menetapkan pembahagian keuntungan: **Trader 70%, BlackVant 30%**.

Contoh mudah:

| Langkah | Nilai |
|---|---|
| P&L kasar | 100.00 USD |
| Fee entry + exit Binance | 0 (contoh dipermudah) |
| P&L bersih | **100.00 USD** |
| Performance fee 30% | **30.00 USD** → receivable `auto_trade_fee_charges` (`unpaid`) |
| Trader share 70% | **70.00 USD** → `treasury.settlement_vault` pengguna |

Dalam amalan, P&L bersih = P&L kasar − fee entry/exit Binance. Fee 30% dikira
atas P&L **bersih positif** sahaja; jika rugi atau seri, fee = 0 dan tiada
trader share dikreditkan.

RPC `auto_trade_close_position` menyimpan:
- `performance_fee_usd` (30%)
- `trader_share_usd` (70%)
- baki platform (cash) dan baki `treasury.settlement_vault` pengguna

serta menulis:
- `auto_trade_fee_charges` — satu baris `unpaid` untuk fee 30% (receivable)
- `platform_ledger` jenis `performance_fee` (accrual, bukan cash)
- `ledger` pengguna jenis `auto_trade_profit` ke `settlement_vault`

**PENTING:** `platform_settlement_vault` **tidak** dinaikkan semasa posisi
ditutup. Duit masih di Binance (kunci NO WITHDRAW), jadi fee belum dikutip.
Vault hanya naik apabila user membayar melalui RPC `pay_auto_trade_fees()`,
yang mendebit `treasury.vant_reserve` (dompet USD yang platform pegang).

Selagi ada baris `auto_trade_fee_charges` berstatus `unpaid` untuk user itu,
`auto_trade_charge_signal()` menolak signal **BUY** dengan
`unpaid_auto_trade_fee` (worker memetakannya ke HTTP 402). Signal **SELL**
tidak disekat supaya posisi sedia ada sentiasa boleh ditutup.

Jika P&L bersih ≤ 0, fee = 0, trader share = 0, dan tiada baris ledger ditulis.
Double-close tidak mengira dua kali: `already_closed=true`, UNIQUE
`auto_trade_fee_charges.position_id`, dan UNIQUE index
`platform_ledger_one_fee_per_position` menjadi pertahanan terakhir.

Jika mana-mana komisen Binance tidak dapat ditukar kepada USD (aset komisen
eksotik), `fee_incomplete=true` disimpan. Dalam keadaan itu fee **0** dan trader
share **0** — sistem tidak menganggar. `feeIncomplete` dipulangkan untuk audit.

**Nota perakaunan penting:** profit sebenar kekal di akaun Binance pengguna
(kunci NO WITHDRAW). Kredit `treasury.settlement_vault` ialah rekod dalaman/
liabiliti platform dan **tidak** memindahkan USD dari Binance. Fee 30% ialah
receivable sehingga dibayar dari VANT Reserve; jangan anggap ia cash.

**Status UI:** UI Real Trading memaparkan profit share 70/30, jumlah
"Unpaid performance fee", baki VANT Reserve, dan butang **Pay from VANT Reserve**
yang memanggil `pay_auto_trade_fees()`. Jika baki tidak cukup, butang dimatikan
dan trading kekal pause.

---

## 6. Model keselamatan

- **Enkripsi:** AES-256-GCM, kunci 32 bait daripada `AUTOTRADE_ENCRYPTION_KEY`
  (base64). IV rawak 12 bait setiap simpanan. Tag 128-bit. AAD =
  `binance-key:<user_id>:<key_version>` — ciphertext yang disalin ke pengguna lain
  gagal dinyahsulit.
- **DB:** `binance_api_keys` tiada GRANT kepada `anon`/`authenticated`; hanya RPC
  `SECURITY DEFINER` yang di-grant kepada `service_role`. Tiada plaintext, tiada
  ciphertext dalam respons API.
- **Permission kunci:** Read + Spot Trading wajib; Withdraw, Internal Transfer,
  Universal Transfer wajib **tiada**. Semakan dibuat di Binance sebelum simpan.
- **Pemisahan peranan:** endpoint pengguna guna JWT + anon key; endpoint dalaman
  guna HMAC; operasi kewangan guna service role di server sahaja. Klien tidak
  boleh menghantar `user_id` untuk bertindak bagi pihak pengguna lain.
- **Tutup posisi bukan RPC awam:** `auto_trade_close_position` di-revoke daripada
  `authenticated`. Klien tidak boleh menghantar harga exit sendiri; worker
  menyemak pemilikan posisi, menghantar MARKET SELL, kemudian memanggil RPC
  dengan harga fill sebenar sebagai `service_role`.
- **Idempotency:** `signal_id UNIQUE`, `auto_trade_charges.signal_id UNIQUE`,
  `payment_id UNIQUE`, `newClientOrderId` deterministik, UNIQUE fee per posisi.
- **Log:** tiada kunci/secret/ciphertext. Ujian menangkap `console.log/warn/error`
  dan memastikan API key + secret tidak muncul. Ralat Binance direkod sebagai kod
  nombor sahaja.
- **Replay:** HMAC dalaman mesti dalam ±300 saat.
- **Rate limiting:** belum dilaksanakan dalam worker. Aktifkan Cloudflare Rate
  Limiting pada `/keys` dan `/signal` sebelum produksi.

---

## 7. Deploy

### 7.1 Migrasi

Backup dahulu. Kemudian pilih satu:

**SQL Editor:** tampal `supabase/migrations/20261020200000_auto_trade_engine.sql`
(peranan `postgres`), Run.

**Bundle:**

```bash
node supabase/tools/bundle.mjs --all
# tampal supabase/apply/20261019_full_bundle.sql dalam SQL Editor
```

Selepas apply, sahkan:

```sql
select has_auto_trade_access, subscription_expires_at from public.profiles limit 5;
select * from public.platform_settlement_vault;
select grantee, privilege_type from information_schema.role_table_grants
 where table_schema='public' and table_name in ('binance_api_keys','platform_settlement_vault');
-- grantee sepatutnya tiada anon/authenticated untuk kedua-dua jadual
```

### 7.2 Worker

```bash
cd worker-autotrade
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
openssl rand -base64 32          # → AUTOTRADE_ENCRYPTION_KEY
npx wrangler secret put AUTOTRADE_ENCRYPTION_KEY
openssl rand -hex 32             # → AUTOTRADE_INTERNAL_SECRET
npx wrangler secret put AUTOTRADE_INTERNAL_SECRET
npx wrangler deploy
```

Worker production: `https://blackvant-autotrade.blackvant.workers.dev`

`wrangler.toml` menetapkan `BINANCE_API_BASE=https://api-gcp.binance.com`.
Jangan tukar kembali kepada `api.binance.com`: dari egress Cloudflare Workers ia
memulangkan `403 text/html` (WAF Binance), lalu dipetakan sebagai `502 exchange_error`.
`api-gcp.binance.com` disahkan memulangkan JSON Binance biasa dari Worker (kunci palsu
→ `-2008`, dipetakan kepada `422 api_key_invalid`).

Jangan letak nilai secret dalam `wrangler.toml`.

### 7.3 Frontend & pembayaran

- Production frontend menggunakan lalai
  `https://blackvant-autotrade.blackvant.workers.dev` (boleh ditindih dengan
  `VITE_REAL_TRADING_API_URL` semasa build).
- `worker-payments` yang mengandungi pakej `premium` dan panggilan
  `activate_auto_trade_subscription` telah dideploy.
- `VITE_REAL_TRADING_CHECKOUT_URL` boleh dibiarkan kosong; frontend akan minta
  invoice `premium` daripada Worker pembayaran.

### 7.4 Smoke test

```bash
curl -sS https://blackvant-autotrade.<account>.workers.dev/health

# dengan JWT pengguna ujian
curl -sS -H "Authorization: Bearer $TOKEN" \
  https://blackvant-autotrade.<account>.workers.dev/status
```

Kemudian ujian kunci Binance sebenar dengan akaun kecil, dan satu signal ujian
dengan `quote_amount_usd: 11` (minimum Binance untuk BTCUSDT biasanya 5–10 USDT;
semak `minNotional` pasangan).

---

## 8. Ujian

```bash
npm run test:autotrade   # 29/29
npm run test:db          # termasuk phase13: 94/94
npm run test:backend     # semua suite backend
npm run build            # TypeScript + Vite
```

Keputusan sesi ini:

| Suite | Keputusan |
|---|---|
| `phase13_auto_trade_engine.test.mjs` | **94/94 lulus** |
| `tests/worker-autotrade/worker.test.mjs` | **29/29 lulus** |
| `npm run test:db` (13 suite) | **540/540 lulus** |
| `npm run test:payments` | **14/14 lulus** |
| `npm run test:api` | **53/53 lulus** |
| `npm run test:worker` | **17/17 lulus** (DeepSeek) |
| `npm run test:dodo` | **21/21 lulus** |
| `npm run build` | lulus |

Ujian phase13 merangkumi: langganan idempotent + sambungan tempoh, akses luput,
baki < 5, potongan tepat 5, ledger, refund berganda, posisi terbuka berganda,
P&L untung/rugi, fee 30% (trader 70%), double-close, NaN, RLS (pengguna lain tidak nampak),
GRANT kunci (klien ditolak), revoke, dan audit tanpa ciphertext.

---

## 9. Batasan & kerja susulan

1. **Fee 30% tidak boleh dikutip secara automatik** daripada Binance tanpa
   kebenaran Withdraw. Ia direkod sebagai receivable (`auto_trade_fee_charges`)
   dan hanya menjadi cash apabila user membayar dari VANT Reserve melalui
   `pay_auto_trade_fees()`. Selagi belum dibayar, signal BUY ditolak; SELL
   dibenarkan supaya posisi boleh ditutup. Trader share 70% dicatat ke
   `treasury.settlement_vault` sebagai rekod dalaman, bukan pemindahan USD.
2. **Spot sahaja.** Tiada short/futures. `SELL` hanya menutup posisi `BUY`.
3. **Satu posisi per simbol.** Signal BUY kedua untuk simbol sama ditolak dan
   5 kredit direfund.
4. **IP restriction Binance:** worker Cloudflare mempunyai IP egress dinamik.
   Kunci mesti tanpa IP restriction, atau guna proksi egress statik. Jika tidak,
   `getApiRestrictions`/order akan gagal dengan `-2015`.
5. **Konkurensi:** PGlite ialah satu sambungan; ujian tidak membuktikan
   `FOR UPDATE` di bawah dua request serentak. Jalankan satu ujian staging
   Postgres dengan dua panggilan `auto_trade_charge_signal` serentak.
6. **Pengeluar signal:** browser Radar tidak boleh memegang
   `AUTOTRADE_INTERNAL_SECRET`. Signal mesti dihantar oleh perkhidmatan
   server-side (AI backend / cron) yang memegang secret itu.
7. **Rate limiting** dan alerting (Cloudflare Logpush) belum disediakan.
8. **Admin UI** untuk `platform_settlement_vault` belum ada; buat masa ini
   semak melalui SQL:
   ```sql
   select * from public.platform_settlement_vault;
   select * from public.platform_ledger order by occurred_at desc limit 50;
   ```
9. **Pengeluaran profit:** butang "Stop & Withdraw Profits" menutup posisi dan
   menjual ke USDT di akaun Binance pengguna. Ia tidak membuat `withdraw` ke
   bank/dompet — itu di luar kebenaran kunci.
10. **Crash antara caj dan order:** jika worker mati selepas potongan 5 kredit
    tetapi sebelum Binance menerima order, signal kekal `charged`. Hantar semula
    `signal_id` yang sama (idempotent, tiada caj kedua) atau panggil
    `auto_trade_refund_signal`. Jika order sudah diterima Binance tetapi rekod DB
    gagal, `event: order_not_recorded` dilog dan rekonsiliasi manual diperlukan;
    `newClientOrderId` deterministik menghalang order pendua.
