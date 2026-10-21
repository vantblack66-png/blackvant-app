# Dodo Payments — VANT Reserve Top-Up

Dodo Payments memproses top-up kad / Apple Pay dalam **USD**. VANT Reserve ialah
dompet tunai USD; kredit hanya ditambah apabila pengguna memindahkan dana ke
Core Node atau Alpha Vault pada kadar **$1.00 = 50 kredit**.

## Endpoint production

| Endpoint | Kaedah | Tujuan |
|---|---|---|
| `https://blackvant.space/api/dodo/checkout` | `POST` | Cipta checkout session top-up (perlu Supabase JWT) |
| `https://blackvant.space/api/dodo/webhook` | `POST` | Terima `payment.succeeded` / `payment.failed` |
| `https://blackvant.space/api/subscription/checkout` | `POST` | Cipta checkout langganan Auto-Trade $19 (Dodo recurring atau NOWPayments) |

Kod: `functions/api/dodo/checkout.js`, `functions/api/dodo/webhook.js`,
`functions/api/dodo/_shared.js`, `functions/api/subscription/checkout.js`.

Kontrak penuh langganan: [`SUBSCRIPTION.md`](SUBSCRIPTION.md).

## Secrets (Cloudflare Pages)

| Nama | Nilai |
|---|---|
| `DODO_API_KEY` | API key Dodo (server sahaja) |
| `DODO_WEBHOOK_SECRET` | `whsec_...` dari endpoint webhook |
| `DODO_PRODUCT_ID` | `pdt_0Nq9oGdUowcDpP4XLBmDt` (PWYW, minimum $2) |
| `DODO_SUBSCRIPTION_PRODUCT_ID` | Produk recurring $19/bulan untuk Auto-Trade (pilihan; jika tiada, endpoint langganan guna NOWPayments) |
| `SUPABASE_URL` | `https://vsywpsnhxiqomtpywvtr.supabase.co` |
| `SUPABASE_ANON_KEY` | Untuk sahkan JWT pengguna |
| `SUPABASE_SERVICE_ROLE_KEY` | Untuk `dodo_topup()` dan `activate_auto_trade_subscription()` |

Jangan letak mana-mana nilai ini dalam frontend atau log.

## Checkout

```http
POST /api/dodo/checkout
Authorization: Bearer <supabase-access-token>
Content-Type: application/json

{ "amount": 2 }
```

Peraturan:
- `amount` dalam USD, minimum **2.00**, **tiada had maksimum bisnes** (contoh $10,000
  diterima). Maksimum 2 perpuluhan. Had teknikal hanyalah saiz integer sen yang selamat
  (~$90 trilion), bukan had produk.
- Produk PWYW membenarkan `product_cart[].amount` dalam **sen**; $2.00 → `200`,
  $10,000.00 → `1,000,000`. Ini override harga produk; `product_id` hanya bekas PWYW.
  Disahkan live: checkout $10,000 memaparkan subtotal $10,000.00 (GST ditambah
  berasingan), dan webhook mengkredit $10,000.00, bukan total.
- Metadata yang dihantar ke Dodo:
  ```json
  { "user_id": "<uuid>", "amount_usd": "2.00", "source": "blackvant" }
  ```
- Respons: `{ "checkout_url": "...", "session_id": "..." }`.

## Langganan Auto-Trade ($19 / 30 hari)

`POST /api/subscription/checkout` memilih penyedia secara automatik:

1. Jika `DODO_SUBSCRIPTION_PRODUCT_ID` diset, cipta checkout dengan produk
   recurring tersebut:

   ```json
   {
     "product_cart": [{ "product_id": "pdt_...", "quantity": 1 }],
     "customer": { "email": "user@example.com" },
     "billing_currency": "USD",
     "subscription_data": { "trial_period_days": 0 },
     "metadata": {
       "user_id": "<uuid>",
       "plan": "real_trading",
       "kind": "subscription",
       "amount_usd": "19.00",
       "days": "30"
     }
   }
   ```

   Jangan hantar `amount` dalam `product_cart` untuk produk recurring. Harga
   mesti ditetapkan pada produk Dodo ($19.00, setiap bulan). Pastikan
   `subscription_period` lebih panjang daripada `payment_frequency` supaya
   langganan renew, bukan luput selepas satu bayaran.

2. Jika produk subscription tiada, endpoint memanggil Worker NOWPayments dan
   memulangkan `checkout_url` invoice $19 (akses 30 hari, bayar semula selepas
   tamat).

Webhook Dodo:

- `payment.succeeded` dengan metadata `kind=subscription` → aktifkan 30 hari.
- `subscription.renewed` → aktifkan 30 hari menggunakan `data.payment_id`.
- Kedua-dua laluan idempotent per `payment_id`; bayaran < $19 ditolak.
- Top-up biasa masih melalui `dodo_topup()` dan tidak terjejas.

## Webhook

Dodo menghantar `POST` dengan header Standard Webhooks:

```
webhook-id: evt_...
webhook-timestamp: 1790000000
webhook-signature: v1,<base64 HMAC-SHA256>
```

Pengesahan:
1. Baca **raw body** sebelum `JSON.parse`.
2. Buang prefix `whsec_`, base64-decode secret.
3. Kira `HMAC-SHA256(secret, "<webhook-id>.<webhook-timestamp>.<raw-body>")`.
4. Bandingkan dengan constant-time; tolak timestamp lebih 300 saat.
5. Hanya `payment.succeeded` diproses; `payment.failed` dibalas `200 {ignored}`.

### Jumlah yang dikreditkan

**Jangan guna `data.total_amount`.** Keutamaan:

1. `data.metadata.amount_usd` — harga pakej yang dipilih (ditetapkan server semasa checkout).
2. `data.product_cart[].amount × quantity` — harga unit sebelum tax.
3. `data.total_amount - data.tax` — aritmetik Dodo.

Jika metadata menunjukkan jumlah lebih besar daripada `total_amount`, nilai
`total_amount - tax` digunakan supaya pengguna tidak dikreditkan melebihi bayaran.

Cukai/fi direkod, bukan dikreditkan:

```
total_amount = 250   (USD 2.50)
tax         = 50    (USD 0.50)
amount_usd  = 2.00  (dikreditkan ke VANT Reserve)
```

Rekod disimpan dalam `public.dodo_payments`:

| Kolum | Contoh |
|---|---|
| `payment_id` | `pay_...` (primary key) |
| `amount_usd` | `2.00` |
| `total_usd` | `2.50` |
| `tax_usd` | `0.50` |
| `currency` | `USD` |
| `raw` | payload Dodo (untuk audit) |

### Idempotency

`dodo_topup()` memasukkan `dodo_payments.payment_id` dengan
`ON CONFLICT DO NOTHING`. Hanya insert yang berjaya mengkredit VANT Reserve.
Replay/retry Dodo memulangkan `credited: false, duplicate: true` tanpa
menggandakan baki.

### Respons

```json
{
  "ok": true,
  "payment_id": "pay_...",
  "amount_usd": 2,
  "tax_usd": 0.5,
  "total_usd": 2.5,
  "credited": true,
  "duplicate": false
}
```

- `401` — signature tidak sah / tiada header.
- `422` — jumlah/currency tidak sah (contoh bukan USD, < $2).
- `500` — RPC gagal; Dodo akan retry (idempotent).
- `200 {ignored:"unknown_user"}` — metadata/emel tidak memadankan profil; tidak
  retry. Semak `dodo_payments`/Dodo dashboard dan replay selepas mapping dibetulkan.

## RPC database

```sql
select public.dodo_topup(
  p_payment_id := 'pay_...',
  p_user_id := '<uuid>',
  p_amount_usd := 2.00,
  p_total_usd := 2.50,
  p_tax_usd := 0.50,
  p_currency := 'USD',
  p_raw := '{}'::jsonb
);
```

- `SECURITY DEFINER`, `search_path=public`.
- `EXECUTE` hanya untuk `service_role`; `anon`/`authenticated` ditolak.
- `amount_usd >= 2`, maksimum 2 perpuluhan, currency mesti `USD`.

## Pindahan VANT Reserve

| RPC | Input | Minimum | Kesan |
|---|---|---|---|
| `transfer_reserve_to_core(p_amount)` | USD | `$5.00` (250 kredit) | `vant_reserve -= USD`; `core_node += USD×50` |
| `transfer_reserve_to_vault(p_amount)` | USD | `$10.00` (500 kredit) | `vant_reserve -= USD`; `alpha_vault += USD×50` |
| `transfer_vault_to_reserve(p_amount)` | kredit | — | `alpha_vault -= kredit`; `vant_reserve += kredit/50` |

`treasury_transfer('vant_reserve','core_node', 5.00)` juga berfungsi untuk
keserasian. Input USD mesti menghasilkan kredit bulat (gandaan $0.02).

## Ujian

```bash
npm run test:dodo    # 21 ujian: signature, amount extraction, dynamic $10k, tiada rahsia dalam log
node supabase/tests/phase14_vant_reserve_usd.test.mjs   # 35 ujian DB
```

Live verification (production, test user dibersihkan selepas ujian):
- Dodo `total_amount=250`, `tax=50`, metadata `amount_usd=2.00` → VANT Reserve `+2.00`, tax `0.50`.
- Replay webhook yang sama → `duplicate:true`, baki tidak berubah.
- NOWPayments `credit_topup` $2.00 → VANT Reserve `+2.00` (bukan 100 kredit), replay `false`.

## Deploy

```bash
npm run build
npx wrangler pages deploy dist --project-name blackvant --branch main
```

Set secrets (production):

```bash
npx wrangler pages secret put DODO_API_KEY --project-name blackvant
npx wrangler pages secret put DODO_WEBHOOK_SECRET --project-name blackvant
npx wrangler pages secret put DODO_PRODUCT_ID --project-name blackvant
npx wrangler pages secret put DODO_SUBSCRIPTION_PRODUCT_ID --project-name blackvant
npx wrangler pages secret put SUPABASE_URL --project-name blackvant
npx wrangler pages secret put SUPABASE_ANON_KEY --project-name blackvant
npx wrangler pages secret put SUPABASE_SERVICE_ROLE_KEY --project-name blackvant
```

Selepas deploy, uji:

```bash
curl -i -X POST https://blackvant.space/api/dodo/webhook -H 'Content-Type: application/json' --data '{}'
# 401 invalid_signature (fungsi wujud; bukan 405)

curl -i -X POST https://blackvant.space/api/dodo/checkout \
  -H 'Content-Type: application/json' --data '{"amount":2}'
# 401 unauthorized (perlu JWT)
```

## Batasan

- Hanya **USD** diterima; currency lain ditolak.
- Webhook tidak memproses refund/chargeback; tambah handler berasingan jika perlu.
- Produk PWYW mesti dikekalkan aktif di Dodo; jika `DODO_PRODUCT_ID` hilang,
  checkout memulangkan `dodo_not_configured`.
- Jangan gunakan `total_amount` untuk kredit — ia termasuk tax/fee.
