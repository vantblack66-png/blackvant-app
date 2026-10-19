# Fasa 12 — Asas Admin & Keselamatan (Backend)

Status: **§1 siap & diuji** · §2 menunggu spesifikasi penuh (mesej terpotong pada `ALTER TABLE profiles ...`).

Skop fail ini: database + RPC sahaja. **Tiada perubahan UI/frontend.**

---

## Fail

| Fail | Tujuan |
|---|---|
| `migrations/20261019120000_phase12_admin_foundation.sql` | Role, `is_admin()`, kunci privilege, trigger guard, audit log, RPC `admin_set_role` / `admin_list_audit` |
| `tests/phase12_admin_foundation.test.mjs` | 25 ujian keselamatan pada Postgres sebenar (PGlite) — `npm run test:db` |
| `audit/security_inventory.sql` | 6 query read-only untuk sahkan RLS/GRANT/SECURITY DEFINER di production |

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

1. **Senarai tindakan admin** — contoh: laraskan kredit (wallet mana?), bekukan akaun, refund,
   reset 2FA, padam akaun, lihat transaksi. Setiap satu perlu RPC sendiri + audit + had.
2. **Peraturan kewangan** — adakah pelarasan kredit mesti melalui `ledger` (jenis `adjustment`)
   dan wallet mana (`vant_reserve` / `core_node`)? Adakah perlu dual-approval untuk jumlah besar?
3. **Di mana logik berjalan** — cadangan saya: semua mutasi melalui **SECURITY DEFINER RPC** (tiada
   service_role key dalam Worker/browser). Jika anda mahu Edge Function, ia mesti pegang
   `service_role` dan mengesahkan JWT admin di server.
4. **MFA untuk admin** — Supabase menyokong TOTP; cadangan: wajib untuk role `admin` sebelum
   sebarang RPC kewangan dibenarkan.
5. **Retensi audit** — berapa lama? Cadangan: 7 tahun untuk rekod kewangan, eksport bulanan ke
   storan immutable.

Sila tampal semula §2 dan seterusnya.
