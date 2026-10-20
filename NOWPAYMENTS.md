# NOWPayments — Custom Amount Invoice

NOWPayments memproses top-up crypto ke VANT Reserve. Jumlah adalah **dinamik**
dalam USD; tiada had maksimum bisnes. VANT Reserve ialah dompet USD, dan
kredit hanya ditambah apabila pengguna memindahkan dana ke Core Node/Alpha Vault
pada kadar **$1.00 = 50 kredit**.

## Endpoint

| Endpoint | Kaedah | Tujuan |
|---|---|---|
| `https://blackvant.space/api/nowpayments/invoice` | `POST` | Proxy same-origin ke Worker (disyorkan untuk UI) |
| `https://blackvant-payments.blackvant.workers.dev/invoice` | `POST` | Cipta invoice NOWPayments |
| `https://blackvant-payments.blackvant.workers.dev/api/nowpayments/invoice` | `POST` | Alias Worker yang sama |
| `https://blackvant-payments.blackvant.workers.dev/webhook` | `POST` | IPN NOWPayments (HMAC-SHA512) |

Kod: `worker-payments/src/index.js` (logik invoice) dan
`functions/api/nowpayments/invoice.js` (proxy). Proxy hanya meneruskan JWT +
body; API key NOWPayments kekal sebagai secret Worker.

## Request

```http
POST /api/nowpayments/invoice
Authorization: Bearer <supabase-access-token>
Content-Type: application/json

{ "amount": 10000 }
```

Peraturan:
- `amount` dalam USD, minimum **2.00**, tiada had maksimum bisnes.
- Maksimum 2 perpuluhan. Had teknikal hanyalah `Number.isSafeInteger(cents)`.
- Pakej lama masih disokong: `{ "package": "p10" }`; jika `amount` dan `package`
  dihantar bersama, `amount` mengatasi `package` (kecuali `package: "premium"`).
- `premium` kekal sebagai langganan Real Trading $19/bulan.

## Apa yang worker hantar ke NOWPayments

```json
{
  "price_amount": 10000,
  "price_currency": "usd",
  "order_id": "bv_<uuid>",
  "order_description": "BlackVant — $10000.00 VANT Reserve top-up",
  "ipn_callback_url": "https://blackvant-payments.blackvant.workers.dev/webhook"
}
```

`price_amount` ialah jumlah dinamik dari request, bukan harga pakej tetap.

## Payment intent

Worker menyimpan baris `payment_intents`:

| Kolum | Nilai |
|---|---|
| `order_id` | `bv_<uuid>` |
| `user_id` | UUID pengguna |
| `amount_usd` | Jumlah dinamik (contoh `10000.00`) |
| `credits` | Nilai legacy untuk paparan/affiliate; VANT Reserve tidak menggunakan kredit ini |

`credit_topup()` (webhook) mengkreditkan **`amount_usd`** ke `vant_reserve`,
bukan `credits`. Contoh: bayar $10,000 → VANT Reserve +$10,000.00.

## Contoh curl

```bash
curl -X POST https://blackvant.space/api/nowpayments/invoice \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount":10000}'
```

Respons:

```json
{ "invoice_url": "https://nowpayments.io/payment/...", "order_id": "bv_..." }
```

## Ujian

```bash
npm run test:payments   # 14 ujian
```

Ujian meliputi:
- `$10,000` dihantar sebagai `price_amount: 10000`, `amount_usd: 10000`.
- Alias `/api/nowpayments/invoice`.
- `amount` mengatasi `package`.
- `$1.99` ditolak sebelum `payment_intents`/invoice dicipta.
- Pakej lama `p2` masih berfungsi.

## Deploy

```bash
cd worker-payments
npx wrangler deploy
```

Secrets worker: `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`,
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PUBLIC_URL`.

## Batasan

- Had maksimum NOWPayments sendiri (jika ada) terpakai di peringkat provider;
  kod kita tidak menetapkan had bisnes.
- Invoice yang tidak dibayar akan luput mengikut tetapan NOWPayments.
- Jangan letak `NOWPAYMENTS_API_KEY` di frontend; ia hanya secret Worker.
