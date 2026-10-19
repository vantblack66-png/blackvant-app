# API Contract — Admin Panel (Backend)

**Status:** Siap & diuji. Migrasi `20261019120000_phase12_admin_foundation.sql` dan
`20261019150000_admin_users_api.sql` telah diapply ke projek Supabase production pada
20 Oktober 2026. Admin pertama telah di-bootstrap dan direkod dalam audit sebagai
`role.bootstrap`.
**Pemilik:** Backend · **Pengguna kontrak:** Ali (Frontend, UI Admin Panel)
**Kemaskini:** 20 Oktober 2026

Dokumen ini adalah sumber kebenaran untuk dua endpoint admin. Jika UI memerlukan
medan tambahan, kemas kini dokumen ini dahulu sebelum ubah kod.

---

## 1. Ringkasan

| Method | Laluan | Tujuan |
|---|---|---|
| `GET` | `/api/admin/users?email=<email>` | Cari satu pengguna mengikut e-mel; pulangkan profil + baki treasury |
| `POST` | `/api/admin/add-credits` | Tambah kredit ke `vant_reserve` sahaja |

Kedua-duanya **wajib** `Authorization: Bearer <Supabase access token>` milik akaun
dengan `profiles.role = 'admin'`.

**Base URL**

| Persekitaran | Nilai |
|---|---|
| Production | `https://blackvant.space/api` |
| Local (`wrangler pages dev`) | `http://localhost:8788/api` |

Untuk frontend, set:

```env
VITE_HERMES_API_URL=https://blackvant.space/api
```

`adminService.ts` menambah `/admin/...` pada nilai ini, jadi jangan masukkan
`/admin` dalam `VITE_HERMES_API_URL`.

---

## 2. Pengesahan & kebenaran

Setiap request melalui tiga lapis semakan di server:

1. **JWT disahkan** ke Supabase Auth (`/auth/v1/user`). Token tiada / tamat / rosak → `401`.
2. **Role dibaca dari DB** (`profiles.role`) menggunakan JWT pengguna, bukan daripada
   body atau header yang dihantar klien. Bukan `admin` → `403`.
3. **RPC database menyemak semula** `public.is_admin()` di dalam Postgres. Jadi
   walaupun seseorang memanggil RPC terus melalui PostgREST, bukan admin tetap ditolak.

Klien **tidak boleh** menghantar `role`, `wallet`, atau `userId` pengguna lain untuk
menaikkan hak. Tiada `service_role` key digunakan oleh endpoint ini.

| Keadaan | HTTP |
|---|---|
| Tiada / token tidak sah | `401 unauthorized` |
| Token sah, tetapi bukan admin | `403 forbidden` |
| Migration peranan belum diapply | `503 admin_check_failed` |

---

## 3. `GET /api/admin/users`

Cari **satu** pengguna mengikut e-mel. Padanan **tepat** dan **tidak sensitif huruf
besar**; ruang di hadapan/belakang dipotong. Tiada carian separa (partial) atau senarai
semua pengguna.

### Query parameter

| Nama | Jenis | Wajib | Nota |
|---|---|---|---|
| `email` | string | Ya | Maksimum 320 aksara |

### Contoh

```bash
curl -sS \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://blackvant.space/api/admin/users?email=zara%40blackvant.space"
```

### Respons `200 OK`

```json
{
  "user": {
    "id": "8f14e45f-ceea-467a-9f0b-7c1d2e3f4a5b",
    "email": "zara@blackvant.space",
    "displayName": "Zara Vance",
    "role": "admin",
    "createdAt": "2026-08-14T09:12:44.000Z",
    "balances": {
      "vant_reserve": 12400,
      "core_node": 860,
      "alpha_vault": 3200,
      "settlement_vault": 0
    }
  }
}
```

| Medan | Jenis | Nota |
|---|---|---|
| `user.id` | UUID string | `profiles.id` |
| `user.email` | string | E-mel akaun |
| `user.displayName` | string \| null | `profiles.display_name` |
| `user.role` | `"user"` \| `"admin"` | Peranan semasa |
| `user.createdAt` | ISO-8601 string | `profiles.created_at` |
| `user.balances.vant_reserve` | number | Kredit VANT Reserve |
| `user.balances.core_node` | number | Kredit Core Node |
| `user.balances.alpha_vault` | number | Kredit Alpha Vault |
| `user.balances.settlement_vault` | number | Baki settlement (tambahan kepada jenis UI sedia ada) |

Jika akaun lama tiada baris `treasury`, semua baki dipulangkan sebagai `0`.

### Ralat

| HTTP | `error` | Bila |
|---|---|---|
| `400` | `missing_email` | Parameter `email` tiada atau kosong |
| `401` | `unauthorized` | Tiada / token tidak sah |
| `403` | `forbidden` | Bukan admin |
| `404` | `user_not_found` | Tiada akaun dengan e-mel tepat itu |
| `422` | `invalid_email` | E-mel melebihi 320 aksara |
| `500` | `internal_error` | Ralat tidak dijangka |
| `503` | `admin_check_failed` | Semakan role gagal (migration belum apply?) |

---

## 4. `POST /api/admin/add-credits`

Menambah kredit **integer positif** ke dompet **`vant_reserve`** sahaja. Tiada parameter
dompet: endpoint ini sengaja tidak membenarkan kredit masuk ke `core_node` atau
`alpha_vault`.

### Body (`application/json`)

| Medan | Jenis | Wajib | Peraturan |
|---|---|---|---|
| `userId` | UUID string | Ya | Mesti UUID sah |
| `amount` | number | Ya | Integer, `1`–`1,000,000` |
| `reason` | string | Ya | 3–500 aksara selepas `trim` |
| `wallet` | string | Tidak | Jika dihantar, mesti `"vant_reserve"`; nilai lain → `422 unsupported_wallet` |

### Contoh

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"8f14e45f-ceea-467a-9f0b-7c1d2e3f4a5b","amount":500,"reason":"Private round allocation"}' \
  "https://blackvant.space/api/admin/add-credits"
```

### Respons `200 OK`

```json
{
  "user": {
    "id": "8f14e45f-ceea-467a-9f0b-7c1d2e3f4a5b",
    "email": "zara@blackvant.space",
    "displayName": "Zara Vance",
    "role": "admin",
    "createdAt": "2026-08-14T09:12:44.000Z",
    "balances": {
      "vant_reserve": 12900,
      "core_node": 860,
      "alpha_vault": 3200,
      "settlement_vault": 0
    }
  },
  "transaction": {
    "id": "0d6f2c1a-7b3e-4c8d-9e2f-1a3b5c7d9e0f",
    "userId": "8f14e45f-ceea-467a-9f0b-7c1d2e3f4a5b",
    "wallet": "vant_reserve",
    "amount": 500,
    "type": "adjustment",
    "reason": "Private round allocation",
    "status": "completed",
    "createdAt": "2026-10-20T04:15:22.000Z"
  }
}
```

`transaction.id` ialah ID baris `public.ledger`. `reason` yang dipulangkan sudah
di-`trim`. Kredit dan ledger ditulis dalam transaksi DB yang sama; jika salah satu
gagal, tiada perubahan kekal.

### Kesan sampingan (dalam DB)

| Jadual | Perubahan |
|---|---|
| `public.treasury` | `vant_reserve += amount`, `updated_at = now()` (baris dikunci `FOR UPDATE`) |
| `public.ledger` | Baris baharu: `wallet='vant_reserve'`, `type='adjustment'`, `description=reason` |
| `public.admin_audit_log` | `action='credits.add'`, `amount`, `currency='credits'`, `before/after` baki, `reason` |

Jika akaun belum mempunyai baris `treasury`, baris dicipta secara automatik dengan
baki `0` sebelum kredit ditambah.

### Ralat

| HTTP | `error` | Bila |
|---|---|---|
| `400` | `invalid_json` | Body bukan JSON sah |
| `400` | `invalid_body` | Body bukan objek JSON |
| `400` | `invalid_user_id` | `userId` tiada / bukan UUID |
| `401` | `unauthorized` | Tiada / token tidak sah |
| `403` | `forbidden` | Bukan admin |
| `404` | `user_not_found` | `userId` tidak wujud |
| `422` | `invalid_amount` | Bukan integer, `<= 0`, atau bukan nombor |
| `422` | `amount_too_large` | Melebihi `1,000,000` |
| `422` | `invalid_reason` | Kurang 3 atau lebih 500 aksara |
| `422` | `unsupported_wallet` | `wallet` dihantar tetapi bukan `vant_reserve` |
| `500` | `internal_error` | Ralat tidak dijangka |
| `503` | `admin_check_failed` | Semakan role gagal |

> **Penting:** endpoint ini **tidak idempotent**. Setiap panggilan yang berjaya
> menambah kredit. UI mesti nyahdayakan butang semasa request dan tidak auto-retry
> selepas timeout tanpa pengesahan pengguna. Idempotency-Key belum disokong.

---

## 5. Format ralat standard

Semua ralat menggunakan bentuk yang sama:

```json
{
  "error": "invalid_amount",
  "message": "amount mesti integer positif."
}
```

`error` ialah kod stabil untuk logik UI; `message` untuk paparan manusia dan boleh
berubah. Jangan paparkan teks SQL/PostgREST mentah — server tidak memulangkannya.

Ralat infrastruktur yang boleh muncul pada mana-mana endpoint:

| HTTP | `error` | Bila |
|---|---|---|
| `405` | `method_not_allowed` | Method tidak sepadan (`Allow` header disertakan) |
| `500` | `server_misconfigured` | `SUPABASE_URL` / `SUPABASE_ANON_KEY` tiada pada Pages |
| `500` | `internal_error` | Ralat tidak dijangka |
| `503` | `auth_unavailable` | Supabase Auth tidak dapat dihubungi |
| `503` | `admin_check_failed` | Semakan role gagal / migrasi belum apply |

Semua respons `200`/ralat mempunyai:

- `Cache-Control: no-store`
- `X-Content-Type-Options: nosniff`
- CORS hanya untuk `https://blackvant.space`, `https://www.blackvant.space`,
  `http://localhost:5173`, `http://127.0.0.1:5173`.

---

## 6. Nota keselamatan

- **Tiada `service_role` key** dalam Pages Function. Endpoint menggunakan JWT pengguna
  dan RPC `SECURITY DEFINER`; hak admin disemak di dalam DB.
- **Tiada SQL string building** — semua argumen melalui RPC PostgREST berparameter.
- **Dompet dikunci** kepada `vant_reserve`; tiada medan bebas untuk memilih dompet.
- **Audit trail** `admin_audit_log` adalah append-only dan dirantai SHA-256. Setiap
  kredit merekod pelaku, sasaran, jumlah, baki sebelum/selepas, dan sebab.
- **Fail tertutup:** jika semakan role gagal (cth migration belum apply), endpoint
  memulangkan ralat — bukan akses.
- **Belum ada rate limiting / MFA enforcement** di peringkat endpoint. Untuk production,
  letakkan Cloudflare WAF rate limit pada `/api/admin/*` dan wajibkan MFA (TOTP) untuk
  akaun admin. Ini keperluan operasi, bukan ciri kod semasa.
- **Carian tepat** mengelakkan enumerasi e-mel secara pukal. Tiada endpoint "senarai
  semua pengguna".

---

## 7. Deployment

### 7.1 Apply migrasi DB (wajib, ikut urutan)

```sql
-- 1) Asas peranan + audit (jika belum)
--    supabase/migrations/20261019120000_phase12_admin_foundation.sql

-- 2) Endpoint RPC baharu
--    supabase/migrations/20261019150000_admin_users_api.sql
```

Atau jana satu bundle dan tampal dalam SQL Editor:

```bash
node supabase/tools/bundle.mjs --all
# → supabase/apply/20261019_full_bundle.sql
```

Bundle mesti mengandungi **kedua-dua** migrasi admin mengikut urutan. Migrasi kedua
sengaja gagal dengan `phase12_admin_foundation_missing` jika yang pertama belum apply.

Bootstrap admin pertama (sekali sahaja, ganti e-mel):

```sql
select set_config('app.role_change_allowed', 'on', false);
update public.profiles set role = 'admin' where email = 'zara@blackvant.space';
select set_config('app.role_change_allowed', 'off', false);
```

### 7.2 Set env Pages Function

Di Cloudflare Pages → Settings → Environment variables (Production **dan** Preview):

| Nama | Nilai |
|---|---|
| `SUPABASE_URL` | `https://vsywpsnhxiqomtpywvtr.supabase.co` |
| `SUPABASE_ANON_KEY` | anon/public key Supabase (bukan `service_role`) |

Kedua-duanya adalah nilai **server-side** untuk Functions. `VITE_SUPABASE_*` yang
dibakar semasa build tidak digunakan oleh endpoint ini.

### 7.3 Sahkan

```bash
# Tanpa token → 401
curl -i https://blackvant.space/api/admin/users?email=test@example.com

# Dengan token admin → 200
curl -sS -H "Authorization: Bearer $TOKEN" \
  "https://blackvant.space/api/admin/users?email=zara%40blackvant.space"
```

---

## 8. Integrasi Frontend (untuk Ali)

`src/services/adminService.ts` sekarang menghantar bentuk lama. Perubahan yang perlu:

| Fungsi | Sekarang | Tukar kepada |
|---|---|---|
| `searchUserByEmail` | `GET /admin/users?email=` | Kekal — sama, jika `VITE_HERMES_API_URL` berakhir dengan `/api` |
| `addCredits` | `POST /admin/users/:id/credits` body `{amount, wallet, reason}` | `POST /admin/add-credits` body `{userId, amount, reason}` |
| `listUserTransactions` | `GET /admin/users/:id/transactions` | **Belum disediakan** — endpoint ini tiada dalam kontrak; jangan panggil sehingga §3 |

> **Penting untuk UI:** `AdminPage` sekarang ada pemilih tiga dompet (VANT Reserve /
> Core Node / Alpha Vault). Endpoint `POST /api/admin/add-credits` **hanya** menambah
> ke `vant_reserve`. Jangan biarkan pengguna memilih Core Node atau Alpha Vault pada
> borang yang sama — sama ada sembunyikan pemilih itu, atau tunjuk ralat
> `unsupported_wallet`. Kredit ke dompet lain memerlukan endpoint/RPC berasingan
> (belum ada dalam kontrak ini).

Pemetaan respons:

```ts
// GET
const { user } = await res.json();          // AdminUser

// POST
const { user, transaction } = await res.json(); // AdminUser + AdminTransaction
```

Nota jenis:

- `user.balances` kini ada medan tambahan `settlement_vault`; tambah pada
  `AdminBalances` jika mahu dipaparkan.
- `transaction.type` ialah `'adjustment'`, bukan `'admin_credit'`. Jika UI memaparkan
  label jenis, tambah pemetaan `adjustment → 'Admin Credit'`.
- `transaction.status` sentiasa `'completed'` untuk respons 200.

Pengendalian ralat yang disyorkan:

| HTTP | Tindakan UI |
|---|---|
| `401` | Sesi tamat → arahkan ke `/login` |
| `403` | Papar "Admin access only" |
| `404` | Papar "No member found" |
| `422` | Papar `message` pada medan berkaitan |
| `5xx` | Papar ralat umum + butang cuba lagi |

---

## 9. Ujian

```bash
npm run test:backend
```

- `test:db` — 124 ujian SQL pada Postgres (PGlite), termasuk 39 ujian admin API dan
  25 ujian credit AI/affiliate: peranan, carian, kredit, ledger, audit, validasi, grant.
- `test:api` — 28 ujian HTTP admin: 401/403/404/405/422, CORS, validasi body, pemetaan
  ralat, bentuk respons, dan middleware laluan `/api`.
- `test:worker` — 15 ujian Worker Groq: 401, 402, 400, laluan lain, dan bukti Groq
  hanya dipanggil selepas RPC kredit berjaya.

Ujian HTTP menggunakan `fetch` stub; ia tidak memanggil Supabase sebenar. Ujian SQL
menggunakan skema stub yang sama dengan `phase12_admin_foundation.test.mjs`.
