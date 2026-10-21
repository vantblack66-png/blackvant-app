# Langganan Auto-Trade — $19 / 30 hari

Kontrak backend untuk butang **Subscribe Now** pada tab Real Trading.
Frontend tidak perlu tahu penyedia pembayaran: semua respons menggunakan
`checkout_url`.

## Endpoint

| Endpoint | Kaedah | Tujuan |
|---|---|---|
| `https://blackvant.space/api/subscription/checkout` | `POST` | Cipta checkout langganan (same-origin, disyorkan) |
| `https://blackvant-payments.blackvant.workers.dev/api/subscription/checkout` | `POST` | Laluan Worker terus (NOWPayments) |

Kod:

- `functions/api/subscription/checkout.js` — pemilih penyedia (Dodo → NOWPayments)
- `worker-payments/src/index.js` — invoice NOWPayments $19/30 hari
- `functions/api/dodo/webhook.js` — webhook Dodo untuk langganan
- `worker-payments/src/index.js` (`handleWebhook`) — IPN NOWPayments untuk langganan
- `supabase/migrations/20261020200000_auto_trade_engine.sql` — RPC
  `activate_auto_trade_subscription`

## Request

```http
POST /api/subscription/checkout
Authorization: Bearer <supabase-access-token>
Content-Type: application/json

{}
```

Tiada body diperlukan. Jumlah **$19** dan tempoh **30 hari** ditetapkan di
pelayan; klien tidak boleh menukar harga atau menambah kredit.

## Respons `200`

### Dodo (langganan berulang)

Dihantar apabila `DODO_SUBSCRIPTION_PRODUCT_ID` dan `DODO_API_KEY` diset.

```json
{
  "checkout_url": "https://checkout.dodopayments.com/session/cks_...",
  "provider": "dodo",
  "mode": "recurring",
  "session_id": "cks_...",
  "amount_usd": 19,
  "days": 30
}
```

Pelanggan membenarkan kad sekali; Dodo mengebil $19 setiap bulan secara
automatik. Setiap bayaran berulang memanjangkan akses 30 hari.

### NOWPayments (invoice 30 hari)

Fallback yang berfungsi tanpa produk subscription Dodo. Ini ialah bayaran
sekali $19 untuk akses 30 hari; pelanggan perlu bayar semula selepas 30 hari.

```json
{
  "checkout_url": "https://nowpayments.io/payment/?iid=...",
  "invoice_url": "https://nowpayments.io/payment/?iid=...",
  "order_id": "bvsub_<32-hex>_<suffix>",
  "provider": "nowpayments",
  "mode": "one_time",
  "amount_usd": 19,
  "days": 30
}
```

## Ralat

| HTTP | `error` | Maksud |
|---|---|---|
| `401` | `unauthorized` | Tiada/expired Supabase JWT |
| `500` | `server_misconfigured` | `SUPABASE_URL`/kunci hilang di Pages |
| `502` | `payments_unavailable` | Worker pembayaran tidak dapat dihubungi |
| `502` | `checkout_failed` | Dodo dan NOWPayments kedua-duanya gagal |
| `502` | `invoice_failed` | NOWPayments menolak permintaan invoice |

Frontend harus memaparkan `checkout_unavailable` untuk mana-mana ralat di atas
dan membenarkan pengguna cuba lagi.

## Webhook

### Dodo — `POST /api/dodo/webhook`

Endpoint yang sama menerima top-up dan langganan. Perbezaan dibuat daripada
metadata yang ditetapkan pelayan semasa checkout:

```json
{
  "kind": "subscription",
  "plan": "real_trading",
  "amount_usd": "19.00",
  "days": "30",
  "user_id": "<uuid>"
}
```

- `payment.succeeded` + metadata langganan → panggil
  `activate_auto_trade_subscription`, **tidak** panggil `dodo_topup`.
- `subscription.renewed` → panggil RPC yang sama menggunakan `data.payment_id`.
  Jika Dodo juga menghantar `payment.succeeded` untuk bayaran yang sama, RPC
  idempotent per `payment_id` menghalang pemanjangan dua kali.
- Bayaran di bawah $19 ditolak (`422 invalid_subscription_amount`) dan tidak
  mengaktifkan akses.
- `subscription.active` sahaja **tidak** memberi akses; akses diberi selepas
  bayaran disahkan. Ini mengelak akses percuma semasa tempoh tangguh.
- `subscription.cancelled` / `subscription.expired` tidak memadam akses serta
  merta; akses tamat secara semula jadi apabila `subscription_expires_at` luput.

### NOWPayments — `POST /webhook`

IPN dengan `order_id` berprefix `bvsub_` dianggap langganan:

- Sahkan HMAC-SHA512 seperti biasa.
- Hanya `payment_status = finished`.
- `price_amount` mesti sekurang-kurangnya $19.
- Panggil `activate_auto_trade_subscription` (30 hari, idempotent per
  `payment_id`); tiada kredit VANT Reserve dan tiada bonus affiliate.

## Kesan database

RPC `public.activate_auto_trade_subscription`:

```sql
update public.profiles
   set has_auto_trade_access = true,
       subscription_expires_at = greatest(now(), subscription_expires_at) + interval '30 days'
 where id = p_user_id;
```

Ia juga menulis baris `public.auto_trade_subscriptions` dengan
`payment_id UNIQUE` untuk idempotency. Fungsi ini `service_role` sahaja;
`anon`/`authenticated` tidak boleh memanggilnya.

Semakan status runtime sentiasa menggunakan **kedua-dua** syarat:

```sql
has_auto_trade_access = true
and subscription_expires_at > now()
```

## Environment variables

### Cloudflare Pages (`blackvant`)

| Nama | Wajib | Tujuan |
|---|---|---|
| `SUPABASE_URL` | ya | URL projek Supabase |
| `SUPABASE_ANON_KEY` | ya | Sahkan JWT pengguna |
| `SUPABASE_SERVICE_ROLE_KEY` | ya | Panggil RPC langganan dari webhook |
| `DODO_API_KEY` | untuk Dodo | Cipta checkout Dodo |
| `DODO_WEBHOOK_SECRET` | untuk Dodo | Sahkan tandatangan Standard Webhooks |
| `DODO_SUBSCRIPTION_PRODUCT_ID` | untuk Dodo recurring | Produk subscription $19/bulan |
| `DODO_PRODUCT_ID` | untuk top-up | Produk PWYW sedia ada |
| `PAYMENTS_WORKER_URL` | tidak | Override URL Worker (lalai `https://blackvant-payments.blackvant.workers.dev`) |

`DODO_SUBSCRIPTION_PRODUCT_ID` mesti produk **recurring** di Dodo, bukan
produk PWYW top-up. Jika ia tidak diset, endpoint menggunakan NOWPayments.

### Worker `blackvant-payments`

| Nama | Tujuan |
|---|---|
| `NOWPAYMENTS_API_KEY` | Cipta invoice |
| `NOWPAYMENTS_IPN_SECRET` | Sahkan IPN |
| `SUPABASE_URL` | REST Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | RPC langganan/kredit |
| `PUBLIC_URL` | URL Worker untuk `ipn_callback_url` |

## Deploy

```bash
# Worker
cd worker-payments
npx wrangler deploy

# Pages (selepas npm run build)
npx wrangler pages deploy dist --project-name blackvant --branch main
```

Set produk subscription Dodo (jika menggunakan Dodo recurring):

```bash
npx wrangler pages secret put DODO_SUBSCRIPTION_PRODUCT_ID --project-name blackvant
```

## Ujian

```bash
npm run test:subscription   # 9 ujian endpoint + webhook
npm run test:payments       # 17 ujian Worker NOWPayments
npm run test:dodo           # 21 ujian tandatangan/extraction Dodo
```

## Integrasi frontend (Ali)

`src/services/paymentService.ts` sudah ada:

```ts
import { createSubscriptionCheckout } from '../services/paymentService';

const { checkout_url, error } = await createSubscriptionCheckout();
if (checkout_url) window.location.href = checkout_url;
```

Atau panggil terus endpoint dengan JWT Supabase. Jangan hantar `amount` atau
`package`; endpoint mengabaikannya.

Selepas pengguna kembali ke
`/alpha-vault?tab=real&premium=success`, UI harus memanggil
`fetchAutoTradeStatus()` (RPC `get_auto_trade_status`) untuk membaca
`hasAccess` dan `subscriptionExpiresAt`. Webhook mungkin tiba beberapa saat
selepas redirect; paparkan keadaan "menunggu pengesahan" jika akses belum
aktif.
