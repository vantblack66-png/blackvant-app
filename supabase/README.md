# Fasa 12 — Asas Admin & Keselamatan (Backend)

Status: **§1 & §2 (carian + kredit) siap, diuji, dan telah diapply ke production**;
credit AI & bonus affiliate 100 juga telah diapply (lihat [`../API_CONTRACT.md`](../API_CONTRACT.md)).
Migrasi **Affiliate Tiered Reward** (`20261020140000_affiliate_tiered_rewards.sql`) siap
dan diuji, menunggu apply ke production bersama redeploy worker `blackvant-payments`.
Tindakan admin lain masih menunggu spesifikasi.

Skop fail ini: database + RPC sahaja. **Tiada perubahan UI/frontend.**

---

## Fail

| Fail | Tujuan |
|---|---|
| `migrations/20261019120000_phase12_admin_foundation.sql` | Role, `is_admin()`, kunci privilege, trigger guard, audit log, RPC `admin_set_role` / `admin_list_audit` |
| `tests/phase12_admin_foundation.test.mjs` | 25 ujian keselamatan pada Postgres sebenar (PGlite) — `npm run test:db` |
| `migrations/20261019150000_admin_users_api.sql` | RPC `admin_search_user()` + `admin_add_credits()` untuk endpoint admin |
| `tests/phase12_admin_users_api.test.mjs` | 39 ujian: admin/user/anon, carian, kredit, ledger, audit, validasi |
| `migrations/20261020110000_deduct_ai_credit_hardening.sql` | Kunci RPC `deduct_ai_credit()`: auth, `FOR UPDATE`, baki > 0, ledger `ai_chat` |
| `migrations/20261020120000_affiliate_bonus_100.sql` | Bonus affiliate 500 → 100; welcome bonus kekal 50 |
| `migrations/20261020130000_affiliate_credit_to_treasury.sql` | 100 kredit affiliate masuk terus ke `treasury.core_node` + ledger `affiliate_bonus` |
| `migrations/20261020140000_affiliate_tiered_rewards.sql` | Tiered reward: +10 sign-up, +90 top-up pertama, $5 untuk top-up $50+; `referral_bonus_claimed` + `affiliate_reward_events` (idempotent) |
| `migrations/20261020150000_affiliate_commission_usd.sql` | Forward migration: komisen tunai Tier 3 dikemas kini kepada **USD 5.00** untuk environment yang sudah apply migrasi 140000 |
| `tests/phase12_ai_credit_affiliate.test.mjs` | 26 ujian: potong kredit AI, baki 0, ledger, referral +10 ke treasury, welcome 50 |
| `tests/phase12_affiliate_tiered_rewards.test.mjs` | 65 ujian: backfill akaun lama, +10/+90/$5, idempotency IPN berulang, profil sedia ada, preflight constraint, grant service_role |
| `migrations/20261019130000_active_bots_asset_usdbrl.sql` | Tambah aset Forex `USDBRLUSD` pada `active_bots` (CHECK atau ENUM) |
| `tests/phase12_asset_usdbrl.test.mjs` | 13 ujian: constraint + enum, idempotent, senarai lama kekal |
| `migrations/20261019140000_active_bots_asset_equities.sql` | Tambah `SPYUSD`, `QQQUSD`, `NVDAUSD` (+ pastikan `USDBRLUSD`) |
| `tests/phase12_asset_equities.test.mjs` | 22 ujian: 3 senario (constraint lama, constraint sudah ada USDBRL, enum) |
| `audit/security_inventory.sql` | 6 query read-only untuk sahkan RLS/GRANT/SECURITY DEFINER di production |
| `audit/affiliate_tiered_cohort.sql` | Kesan akaun kohort 120000 → 130000 yang menerima 100 dalam `referral_earnings` sahaja |
| `audit/asset_whitelist_inventory.sql` | Cari semua constraint/enum/fungsi yang menyekat senarai aset |

---

## Model keselamatan (3 lapis)

1. **GRANT (kolum)** — `authenticated` hanya boleh `SELECT` + `UPDATE (display_name)` pada `profiles`.
   `role` tiada privilege UPDATE, jadi PostgREST tidak boleh menulisnya walaupun polisi longgar.
2. **RLS (baris)** — baca: baris sendiri atau admin; tulis: baris sendiri sahaja.
3. **Trigger guard** — `profiles_guard_role_change` menolak sebarang perubahan `role` melainkan
   bendera transaksi `app.role_change_allowed='on'` diset oleh `admin_set_role()` (SECURITY DEFINER).

Admin ditentukan **hanya** oleh `public.is_admin()` → `profiles.role='admin'` untuk `auth.uid()`.
Tiada senarai e-mel hardcoded, tiada JWT claim yang boleh dipalsukan klien.

### Audit trail
`admin_audit_log` adalah **append-only**:
- trigger `admin_audit_immutable` menolak `UPDATE`/`DELETE` (termasuk `service_role`);
- setiap baris dirantai hash SHA-256 (`prev_hash` → `row_hash`) dengan advisory lock untuk elak race;
- klien tiada GRANT; hanya fungsi definer menulis melalui `admin_audit_write()`;
- tiada FK ke `profiles` supaya sejarah kekal walaupun akaun dipadam.

Rantau audit: `admin_list_audit(limit, offset, action, target)` (admin sahaja).

---

## Affiliate Tiered Reward (Pilihan C)

Fail: `migrations/20261020140000_affiliate_tiered_rewards.sql`

| Peringkat | Pencetus | Pembawa dapat | Ledger `type` |
|---|---|---|---|
| 1. Sign-up | Pendaftaran menggunakan kod referral | +10 kredit `core_node` | `affiliate_signup` |
| 2. Top-up pertama | IPN NOWPayments `finished` pertama pengguna dirujuk | +90 kredit `core_node` | `affiliate_topup_bonus` |
| 3. High roller | Setiap top-up >= $50 | +$5 `settlement_vault` | `affiliate_cash_commission` |

Jumlah Tier 1 + Tier 2 = 100 kredit, sama seperti ganjaran lama tetapi dibayar
berperingkat untuk mengurangkan risiko akaun palsu.

**Idempotency:** `profiles.referral_bonus_claimed` disimpan pada akaun **pengguna
yang dirujuk** dan dikunci `FOR UPDATE` semasa webhook. `affiliate_reward_events`
mempunyai UNIQUE `(payment_id, kind)`, jadi IPN yang sama tidak boleh membayar
bonus yang sama dua kali — walaupun NOWPayments menghantar semula webhook.

**Backfill:** apabila kolum `referral_bonus_claimed` ditambah kali pertama, semua
profil sedia ada yang mempunyai `referred_by` ditanda `true` kerana mereka sudah
menerima 100 kredit di bawah sistem lama. Pendaftaran selepas migrasi kekal
`false` walaupun migrasi dijalankan semula.

**Deploy:** apply migrasi ini dahulu, kemudian deploy semula worker
`blackvant-payments` (ia memanggil RPC `apply_affiliate_rewards` selepas
`credit_topup` berjaya).

**Preflight:** migrasi akan berhenti dengan ralat `ledger_type_constraint_mismatch`
jika `public.ledger.type` mempunyai CHECK constraint yang tidak membenarkan
`affiliate_signup`, `affiliate_topup_bonus` atau `affiliate_cash_commission`.
Tambah nilai tersebut pada constraint, kemudian jalankan semula migrasi. Ini
menghalang pendaftaran/pembayaran gagal pada runtime.

**Statistik affiliate:** `get_affiliate_stats()` hanya wujud di production (tiada
dalam repo). Pastikan ia mengira `signups` daripada `profiles.referred_by` dan
`topups` daripada `profiles.referral_bonus_claimed` (atau ledger
`affiliate_topup_bonus`), bukan lagi `affiliate_bonus` sahaja. Jika tidak, modal
Affiliate akan memaparkan 0 walaupun bonus dibayar.

**Kohort 120000 → 130000:** pengguna yang dirujuk dalam jurang antara dua migrasi
itu menerima 100 dalam `referral_earnings` sahaja, tanpa kredit `treasury`.
Backfill tiered menandakan mereka `claimed`, jadi mereka tidak akan menerima +90.
Jalankan `audit/affiliate_tiered_cohort.sql` sebelum apply; jika ada akaun
terjejas, putuskan sama ada mahu credit `treasury.core_node` 100 secara manual.
Migrasi tiered sengaja tidak auto-remediate kerana ledger lama tidak mengaitkan
setiap baris `affiliate_bonus` dengan pengguna yang dirujuk.

**Jangan tambah `referral_bonus_claimed` secara manual sebelum apply.** Backfill
hanya berjalan apabila migrasi ini yang menambah kolum. Jika operator menambah
kolum lebih awal, backfill akan terlepas dan akaun lama boleh menerima +90 lagi.

**Komisen tunai:** $5 masuk `treasury.settlement_vault` dan **tidak** ditambah
pada `referral_earnings` (kolum itu mengira kredit). Modal Affiliate memaparkan
kredit; baki tunai dilihat di halaman Treasury.

---

## Cara apply terpantas — satu fail bundle

```bash
node supabase/tools/bundle.mjs        # aset sahaja
node supabase/tools/bundle.mjs --all  # + Fasa 12 §1 (peranan & audit)
```

Menghasilkan `supabase/apply/20261019_assets_bundle.sql` (atau `_full_bundle.sql`).
Tampal **satu fail itu** dalam SQL Editor → Run. Semua migrasi idempotent, jadi selamat
dijalankan semula.

### Tools SQL melalui Management API

`node supabase/tools/sql.mjs "select ..."` boleh jalankan SQL pada projek melalui API,
tetapi token dalam env (`SUPABASE_ACCESS_TOKEN`) **perlu skop `database:write`**.
Token semasa hanya boleh `GET /v1/projects`; semua endpoint projek memulangkan 404
(termasuk `database/query` dan `database/query/read-only`), jadi ia **tidak boleh** menulis DDL.
Guna SQL Editor, atau tukar kepada token dengan skop tersebut.

## Cara apply (production)

1. **Backup dahulu** — Supabase → Database → Backups (atau `pg_dump`).
2. Jalankan `audit/security_inventory.sql` dan simpan hasilnya.
   Perhatian pada query #1 (jadual tanpa RLS) dan #2 (polisi sedia ada pada `profiles`).
   Migrasi ini **tidak** memadam polisi yang tidak dikenali — semak sama ada ada polisi lama
   yang membenarkan baca semua `profiles`.
3. Jalankan `migrations/20261019120000_phase12_admin_foundation.sql` dalam **SQL Editor** (peranan `postgres`).
   Fail bermula dengan `begin;` dan berakhir `commit;` — jika ada ralat, semuanya rollback.
4. **Bootstrap admin pertama** (bahagian bawah fail migrasi, uncomment + ganti e-mel):

   ```sql
   select set_config('app.role_change_allowed', 'on', false);
   update public.profiles set role = 'admin' where email = 'zara@blackvant.space';
   select set_config('app.role_change_allowed', 'off', false);
   insert into public.admin_audit_log (actor_email, action, target_type, target_id, after, reason)
   select email, 'role.bootstrap', 'profile', id::text,
          jsonb_build_object('role','admin'), 'Admin pertama melalui SQL Editor'
   from public.profiles where email = 'zara@blackvant.space';
   ```

5. Sahkan:

   ```sql
   select role, count(*) from public.profiles group by role;
   select policyname, cmd, roles from pg_policies
    where schemaname='public' and tablename='profiles';
   ```

---

## Tambah aset Forex `USDBRLUSD` (Alpha Vault)

Fail: `migrations/20261019130000_active_bots_asset_usdbrl.sql`

**Cara ia bekerja (bukan hardcode):**

1. Kesan sama ada `active_bots.asset` (atau `symbol`) ialah **ENUM** → `ALTER TYPE ... ADD VALUE IF NOT EXISTS 'USDBRLUSD'`.
2. Jika **CHECK constraint**: baca senarai literal SEBENAR dari `pg_get_constraintdef`, tambah `USDBRLUSD`, kemudian
   `DROP` + `ADD ... NOT VALID` + `VALIDATE` (kurang lock, nama constraint asal dikekalkan).
3. Jika tiada constraint langsung: cipta satu dengan senarai lalai BotAsset + `USDBRLUSD` dan **RAISE NOTICE** untuk semakan.
4. Idempotent — run kedua tidak mengubah apa-apa. `lock_timeout = 5s` supaya DDL tidak menyekat production lama.

### Aset Indeks & Saham (SPYUSD, QQQUSD, NVDAUSD)

Fail: `migrations/20261019140000_active_bots_asset_equities.sql` — corak sama, tetapi menerima **senarai**
nilai baharu dan hanya menambah yang belum ada (idempotent, tiada duplikasi). Ia turut memastikan
`USDBRLUSD` ada, jadi satu migrasi ini membawa DB ke senarai akhir walaupun migrasi sebelumnya belum
diapply.

Senarai akhir dalam `active_bots` = **18 aset**, bukan 20: `XAUUSD` dan `XAGUSD` sengaja tiada kerana
kedua-duanya bukan pasangan Binance dan tidak digunakan oleh bot Alpha Vault. Jumlah 20 aset platform =
16 aset asas + `USDBRLUSD` + 3 aset ekuiti.

**Nota data (bukan skop DB):** SPY/QQQ/NVDA ialah ekuiti AS — tiada suapan Binance, ada waktu pasaran,
dan tiada dalam `binanceService`. `bot_start()` menerima `p_entry_price` dari klien, jadi bot boleh
mula dengan harga yang dihantar UI, tetapi PnL langsung/penutupan memerlukan sumber harga ekuiti
(market-hours aware). Bincang dengan Ali sebelum bot ekuiti diaktifkan.

**Penting sebelum/semasa apply:**

- Jalankan `audit/asset_whitelist_inventory.sql` dahulu. Jika **`bot_start()`** mempunyai whitelist sendiri
  (kod frontend memetakan ralat `invalid_asset`), constraint jadual sahaja **tidak cukup** — fungsi itu juga
  mesti dikemas. Hantar output query #4 (`pg_get_functiondef('public.bot_start')`) untuk saya patch.
- `USDBRLUSD` dieja tepat seperti yang diarahkan. Nota: pasangan Forex konvensional ialah `USDBRL` (USD per BRL),
  bukan `USDBRLUSD` — jika ini silap taip, tukar sebelum UI/Ali mula menghantar nilai ini.
- Harga entry bot datang dari klien (`p_entry_price`); Binance tiada pasangan BRL. Sumber harga Forex perlu
  ditambah di lapisan data (bukan dalam migrasi ini).
- Data sedia ada tidak diubah: constraint baharu hanya **melonggarkan** senarai, tidak menolak baris lama.

---

## Ujian

```bash
npm run test:db
```

Menjalankan migrasi pada Postgres 16 (WASM) dengan stub `auth.uid()`, kemudian meniru
`anon` / `authenticated` / admin. 25/25 lulus:

- anon tidak boleh baca `profiles`;
- user hanya nampak baris sendiri, tidak boleh ubah `role`, tidak boleh panggil RPC admin;
- admin boleh promosi/demote, tetapi tidak boleh ubah role sendiri;
- promosi idempotent tidak menghasilkan audit berganda;
- audit: hash 32–64 hex (sha256 pada production, md5 dalam stub), genesis `0…0`, rantai bersambung;
- `UPDATE`/`DELETE` pada audit log ditolak;
- GRANT `role` kepada `authenticated` tiada.

Nota: stub menggantikan `pgcrypto` kerana PGlite tiada sambungan itu. Di production,
`extensions.digest(..., 'sha256')` menghasilkan 64 aksara hex. Jika instance anda meletakkan
`pgcrypto` di skema lain, `create function admin_audit_chain` akan gagal **dan seluruh transaksi rollback** —
pindahkan extension ke `extensions` dahulu.

---

## Yang belum dibuat (menunggu §2)

Bahagian mesej Zara terpotong selepas `ALTER TABLE ... CHECK (role IN ('user','admin'))`. Untuk
melengkapkan panel admin dengan selamat, saya perlukan:

1. **Tindakan admin lain** — bekukan akaun, refund, reset 2FA, padam akaun, lihat transaksi.
   Carian pengguna + tambah kredit `vant_reserve` sudah siap; lihat `../API_CONTRACT.md`.
2. **Peraturan kewangan untuk dompet lain** — kredit admin kini dikunci kepada `vant_reserve`
   (ledger `adjustment`, had 1,000,000/panggilan). Keputusan untuk `core_node` / `alpha_vault`
   dan dual-approval jumlah besar masih terbuka.
3. **Di mana logik berjalan** — semua mutasi melalui **SECURITY DEFINER RPC**; endpoint admin
   menggunakan JWT pengguna + semakan `is_admin()` di DB (tiada `service_role` dalam Function).
4. **MFA untuk admin** — Supabase menyokong TOTP; cadangan: wajib untuk role `admin` sebelum
   sebarang RPC kewangan dibenarkan.
5. **Retensi audit** — berapa lama? Cadangan: 7 tahun untuk rekod kewangan, eksport bulanan ke
   storan immutable.

Sila tampal semula §2 dan seterusnya.
