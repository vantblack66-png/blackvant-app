-- ============================================================================
-- BlackVant · BUNDLE — Fasa 12 §1 (peranan & audit) + aset baharu
-- Dijana oleh supabase/tools/bundle.mjs — JANGAN edit fail ini secara manual.
-- Dijana: 2026-10-20T19:46:02.637Z
-- Kandungan: admin §1 + aset
--
-- Semua migrasi idempotent. Jalankan sekali di SQL Editor (peranan postgres).
-- Backup dahulu. Jika mana-mana bahagian gagal, keseluruhan transaksi rollback.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261019120000_phase12_admin_foundation.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 12 — Asas Admin & Keselamatan (Financial Grade)
-- Fail: supabase/migrations/20261019120000_phase12_admin_foundation.sql
--
-- Skop (bahagian 1 yang tidak bergantung pada spesifikasi admin actions):
--   1. profiles.role + constraint + indeks
--   2. public.is_admin()  — satu-satunya sumber kebenaran "adakah admin"
--   3. Kunci privilege profiles: klien TIDAK boleh tulis role
--   4. Trigger guard: role hanya boleh berubah melalui fungsi admin
--   5. admin_audit_log — append-only + hash chain (tamper-evident)
--   6. RPC: admin_set_role(), admin_list_audit()
--
-- Prinsip:
--   • Tiada mutasi kredit / wang dalam fail ini (menunggu spesifikasi Fasa 12 §2).
--   • Semua fungsi SECURITY DEFINER: search_path dipin, EXECUTE di-revoke dari anon.
--   • Audit log tidak boleh dibaca/ditulis terus oleh klien.
--
-- Jalankan di Supabase SQL Editor (peranan postgres). Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Prasyarat
-- ─────────────────────────────────────────────────────────────────────────────
create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. profiles.role
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists role text not null default 'user';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user', 'admin'));
  end if;
end $$;

create index if not exists profiles_role_idx on public.profiles (role);

comment on column public.profiles.role is
  'Peranan akaun: user | admin. Hanya boleh diubah melalui public.admin_set_role().';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. is_admin() — sumber kebenaran tunggal
--    SECURITY DEFINER supaya polisi RLS tidak rekursif dan tidak bergantung
--    pada polisi baca profiles.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.is_admin(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_uid
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;

comment on function public.is_admin(uuid) is
  'True jika uid (lalai auth.uid()) ialah admin. Digunakan oleh RLS dan RPC admin.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Kunci privilege profiles
--    RLS mengawal BARIS; GRANT mengawal KOLUM. Kita perlukan kedua-duanya:
--    - authenticated: SELECT (ditapis RLS) + UPDATE hanya display_name
--    - anon: tiada akses langsung
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;

revoke all on table public.profiles from anon;
revoke insert, update, delete, truncate, references, trigger on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Trigger guard — halangan kedua untuk perubahan role
--    Walaupun GRANT di atas tersilap dibuka semula, role tetap tidak boleh
--    diubah tanpa bendera transaksi yang hanya admin_set_role() set.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(current_setting('app.role_change_allowed', true), 'off') <> 'on' then
      raise exception 'role_change_not_allowed'
        using errcode = '42501',
              hint = 'Gunakan public.admin_set_role() dari akaun admin.';
    end if;
  end if;
  return new;
end $$;

revoke all on function public.guard_profile_role_change() from public, anon, authenticated;

drop trigger if exists profiles_guard_role_change on public.profiles;
create trigger profiles_guard_role_change
  before update of role on public.profiles
  for each row
  execute function public.guard_profile_role_change();

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. admin_audit_log — append-only + hash chain
--    Tiada FK ke profiles: sejarah mesti kekal walaupun akaun dipadam.
--    Klien tidak mempunyai apa-apa GRANT; hanya fungsi definer boleh menulis.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.admin_audit_log (
  id           bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),
  actor_id     uuid,
  actor_email  text,
  action       text not null,
  target_type  text,
  target_id    text,
  amount       numeric(20, 8),
  currency     text,
  before       jsonb,
  after        jsonb,
  reason       text,
  request_id   uuid,
  ip           inet,
  user_agent   text,
  prev_hash    text not null default repeat('0', 64),
  row_hash     text not null default '',
  constraint admin_audit_log_action_len check (char_length(action) between 3 and 64),
  constraint admin_audit_log_reason_len check (reason is null or char_length(reason) <= 500)
);

create index if not exists admin_audit_log_occurred_idx on public.admin_audit_log (occurred_at desc);
create index if not exists admin_audit_log_actor_idx on public.admin_audit_log (actor_id, occurred_at desc);
create index if not exists admin_audit_log_target_idx on public.admin_audit_log (target_type, target_id, occurred_at desc);
create index if not exists admin_audit_log_action_idx on public.admin_audit_log (action, occurred_at desc);

alter table public.admin_audit_log enable row level security;
revoke all on table public.admin_audit_log from anon, authenticated;

comment on table public.admin_audit_log is
  'Jejak audit tindakan admin. Append-only (trigger menolak UPDATE/DELETE), dirantai hash SHA-256.';

-- 5a. Rantai hash — serialisasi dengan advisory lock supaya tiada dua baris
--     memperoleh prev_hash yang sama (race condition).
create or replace function public.admin_audit_chain()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_prev   text;
  v_payload text;
begin
  perform pg_advisory_xact_lock(hashtext('public.admin_audit_log'));

  select row_hash into v_prev
  from public.admin_audit_log
  order by id desc
  limit 1;

  new.prev_hash := coalesce(v_prev, repeat('0', 64));
  new.occurred_at := coalesce(new.occurred_at, now());

  -- Semua medan bermakna masuk ke dalam hash: mengubah before/after/reason
  -- pada baris lama akan memutuskan rantai.
  v_payload := concat_ws('|',
    new.prev_hash,
    coalesce(new.actor_id::text, ''),
    coalesce(new.actor_email, ''),
    new.action,
    coalesce(new.target_type, ''),
    coalesce(new.target_id, ''),
    coalesce(new.amount::text, ''),
    coalesce(new.currency, ''),
    coalesce(new.before::text, ''),
    coalesce(new.after::text, ''),
    coalesce(new.reason, ''),
    coalesce(new.request_id::text, ''),
    coalesce(new.ip::text, ''),
    coalesce(new.user_agent, ''),
    to_char(new.occurred_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  );

  new.row_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');
  return new;
end $$;

revoke all on function public.admin_audit_chain() from public, anon, authenticated;

drop trigger if exists admin_audit_log_chain on public.admin_audit_log;
create trigger admin_audit_log_chain
  before insert on public.admin_audit_log
  for each row
  execute function public.admin_audit_chain();

-- 5b. Append-only: tiada UPDATE/DELETE, termasuk oleh service_role.
create or replace function public.admin_audit_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log_append_only'
    using errcode = '42501',
          hint = 'Rekod audit tidak boleh diubah atau dipadam.';
end $$;

revoke all on function public.admin_audit_immutable() from public, anon, authenticated;

drop trigger if exists admin_audit_log_immutable on public.admin_audit_log;
create trigger admin_audit_log_immutable
  before update or delete on public.admin_audit_log
  for each row
  execute function public.admin_audit_immutable();

-- 5c. Penulis audit berpusat — semua RPC admin mesti guna ini.
--     Di-revoke dari klien: hanya fungsi definer lain boleh memanggilnya.
create or replace function public.admin_audit_write(
  p_action      text,
  p_target_type text,
  p_target_id   text,
  p_amount      numeric default null,
  p_currency    text default null,
  p_before      jsonb default null,
  p_after       jsonb default null,
  p_reason      text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
begin
  select email into v_email from public.profiles where id = v_actor;

  insert into public.admin_audit_log (
    actor_id, actor_email, action, target_type, target_id,
    amount, currency, before, after, reason
  ) values (
    v_actor, v_email, p_action, p_target_type, p_target_id,
    p_amount, p_currency, p_before, p_after, p_reason
  );
end $$;

revoke all on function public.admin_audit_write(text, text, text, numeric, text, jsonb, jsonb, text)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. RPC admin
-- ─────────────────────────────────────────────────────────────────────────────

-- 6a. Tukar role pengguna lain.
create or replace function public.admin_set_role(
  p_target uuid,
  p_role   text,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor       uuid := auth.uid();
  v_before      text;
  v_target_mail text;
  v_admin_count integer;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_role not in ('user', 'admin') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  if p_target = v_actor then
    raise exception 'cannot_change_own_role'
      using errcode = '22023',
            hint = 'Minta admin lain mengubah role anda.';
  end if;

  select role, email into v_before, v_target_mail
  from public.profiles
  where id = p_target
  for update;

  if v_before is null then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  if v_before = p_role then
    return; -- idempotent, tiada audit noise
  end if;

  if v_before = 'admin' and p_role = 'user' then
    select count(*) into v_admin_count from public.profiles where role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'last_admin'
        using errcode = '22023',
              hint = 'Tidak boleh membuang admin terakhir.';
    end if;
  end if;

  perform set_config('app.role_change_allowed', 'on', true);
  update public.profiles set role = p_role where id = p_target;
  perform set_config('app.role_change_allowed', 'off', true);

  perform public.admin_audit_write(
    p_action      => 'role.change',
    p_target_type => 'profile',
    p_target_id   => p_target::text,
    p_before      => jsonb_build_object('role', v_before, 'email', v_target_mail),
    p_after       => jsonb_build_object('role', p_role),
    p_reason      => p_reason
  );
end $$;

revoke all on function public.admin_set_role(uuid, text, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text, text) to authenticated;

-- 6b. Baca jejak audit (ditapis).
create or replace function public.admin_list_audit(
  p_limit  integer default 100,
  p_offset integer default 0,
  p_action text default null,
  p_target text default null
)
returns table (
  id          bigint,
  occurred_at timestamptz,
  actor_email text,
  action      text,
  target_type text,
  target_id   text,
  amount      numeric,
  reason      text,
  row_hash    text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select a.id, a.occurred_at, a.actor_email, a.action, a.target_type,
         a.target_id, a.amount, a.reason, a.row_hash
  from public.admin_audit_log a
  where (p_action is null or a.action = p_action)
    and (p_target is null or a.target_id = p_target)
  order by a.id desc
  limit least(coalesce(p_limit, 100), 500)
  offset greatest(coalesce(p_offset, 0), 0);
end $$;

revoke all on function public.admin_list_audit(integer, integer, text, text) from public, anon;
grant execute on function public.admin_list_audit(integer, integer, text, text) to authenticated;

commit;

-- ============================================================================
-- BOOTSTRAP ADMIN PERTAMA (jalankan SEKALI, di SQL Editor sebagai postgres)
-- Ganti e-mel dengan e-mel akaun anda.
-- ============================================================================
-- select set_config('app.role_change_allowed', 'on', false);
-- update public.profiles set role = 'admin' where email = 'zara@blackvant.space';
-- select set_config('app.role_change_allowed', 'off', false);
-- insert into public.admin_audit_log (actor_email, action, target_type, target_id, after, reason)
-- select email, 'role.bootstrap', 'profile', id::text, jsonb_build_object('role','admin'),
--        'Admin pertama diwujudkan melalui SQL Editor'
-- from public.profiles where email = 'zara@blackvant.space';

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- 1) Role & constraint
-- select role, count(*) from public.profiles group by role;
-- 2) Polisi & privilege
-- select policyname, cmd, roles from pg_policies where schemaname='public' and tablename='profiles';
-- select grantee, privilege_type, column_name
--   from information_schema.column_privileges
--  where table_schema='public' and table_name='profiles' and grantee in ('anon','authenticated');
-- 3) Rantai audit
-- select count(*) filter (where row_hash = '') as unc_hased from public.admin_audit_log;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261019150000_admin_users_api.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 12 §2 — Admin Users API
-- Fail: supabase/migrations/20261019150000_admin_users_api.sql
--
-- Skop:
--   1. admin_search_user(email)  — profil + baki treasury (admin sahaja)
--   2. admin_add_credits(...)    — tambah kredit ke vant_reserve (admin sahaja)
--
-- Prinsip keselamatan:
--   • Kedua-dua fungsi SECURITY DEFINER dengan search_path dipin.
--   • Semakan admin dibuat DI DALAM DB melalui public.is_admin() — bukan di API.
--     Jadi memanggil RPC terus melalui PostgREST juga ditolak untuk bukan admin.
--   • EXECUTE di-revoke daripada public/anon; hanya `authenticated` boleh cuba,
--     dan semakan is_admin() menapis lagi.
--   • Tiada parameter wallet: endpoint ini HANYA menambah ke vant_reserve.
--   • Setiap kredit menulis ledger + admin_audit_log dalam transaksi yang sama.
--
-- PRASYARAT: migration 20261019120000_phase12_admin_foundation.sql mesti sudah
-- diapply (profiles.role + public.is_admin() + admin_audit_log).
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Prasyarat — gagal awal dengan mesej jelas jika foundation belum apply.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
  ) then
    raise exception 'phase12_admin_foundation_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;

  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'is_admin_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Carian pengguna mengikut e-mel (padanan tepat, tidak sensitif huruf besar)
--    Memulangkan profil + SEMUA baki treasury. LEFT JOIN supaya akaun lama
--    tanpa baris treasury tetap dijumpai (baki 0).
-- ─────────────────────────────────────────────────────────────────────────────
create index if not exists profiles_email_lower_idx
  on public.profiles (lower(email));

create or replace function public.admin_search_user(p_email text)
returns table (
  id               uuid,
  email            text,
  display_name     text,
  role             text,
  created_at       timestamptz,
  vant_reserve     numeric,
  core_node        numeric,
  alpha_vault      numeric,
  settlement_vault numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_email = '' or char_length(v_email) > 320 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  return query
  select
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.created_at,
    coalesce(t.vant_reserve, 0)::numeric,
    coalesce(t.core_node, 0)::numeric,
    coalesce(t.alpha_vault, 0)::numeric,
    coalesce(t.settlement_vault, 0)::numeric
  from public.profiles p
  left join public.treasury t on t.user_id = p.id
  where lower(p.email) = v_email
  limit 1;
end $$;

revoke all on function public.admin_search_user(text) from public, anon;
grant execute on function public.admin_search_user(text) to authenticated;

comment on function public.admin_search_user(text) is
  'Carian admin: profil + baki treasury mengikut e-mel tepat. Admin sahaja.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Tambah kredit ke vant_reserve
--    • Kunci baris treasury (FOR UPDATE) supaya tiada lost update.
--    • Cipta baris treasury jika belum ada (akaun lama).
--    • Tulis ledger jenis 'adjustment' + audit 'credits.add' (atomik).
--    • Pulangkan baki sebelum/selepas untuk paparan UI.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.admin_add_credits(
  p_user_id uuid,
  p_amount  numeric,
  p_reason  text
)
returns table (
  ledger_id          uuid,
  ledger_created_at  timestamptz,
  target_user_id     uuid,
  profile_email      text,
  profile_display_name text,
  profile_role       text,
  profile_created_at timestamptz,
  balance_before     numeric,
  balance_after      numeric,
  out_vant_reserve   numeric,
  out_core_node      numeric,
  out_alpha_vault    numeric,
  out_settlement_vault numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reason             text := btrim(coalesce(p_reason, ''));
  v_before             numeric;
  v_after              numeric;
  v_treasury           public.treasury%rowtype;
  v_profile            public.profiles%rowtype;
  v_ledger_id          uuid;
  v_ledger_created_at  timestamptz;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  -- Kredit ialah integer positif. Had selaras dengan UI (1,000,000 / panggilan).
  if p_amount is null
     or p_amount <= 0
     or p_amount <> trunc(p_amount) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_amount > 1000000 then
    raise exception 'amount_too_large' using errcode = '22023';
  end if;

  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_user_id;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Akaun lama mungkin belum mempunyai baris treasury.
  insert into public.treasury (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury
  from public.treasury
  where user_id = p_user_id
  for update;

  v_before := v_treasury.vant_reserve;
  v_after  := v_before + p_amount;

  update public.treasury
     set vant_reserve = v_after,
         updated_at   = now()
   where user_id = p_user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_user_id, 'vant_reserve', p_amount, 'adjustment', v_reason)
  returning id, created_at into v_ledger_id, v_ledger_created_at;

  perform public.admin_audit_write(
    p_action      => 'credits.add',
    p_target_type => 'profile',
    p_target_id   => p_user_id::text,
    p_amount      => p_amount,
    p_currency    => 'credits',
    p_before      => jsonb_build_object('vant_reserve', v_before),
    p_after       => jsonb_build_object('vant_reserve', v_after, 'ledger_id', v_ledger_id),
    p_reason      => v_reason
  );

  return query
  select
    v_ledger_id,
    v_ledger_created_at,
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.created_at,
    v_before,
    v_after,
    t.vant_reserve::numeric,
    t.core_node::numeric,
    t.alpha_vault::numeric,
    t.settlement_vault::numeric
  from public.profiles p
  join public.treasury t on t.user_id = p.id
  where p.id = p_user_id;
end $$;

revoke all on function public.admin_add_credits(uuid, numeric, text) from public, anon;
grant execute on function public.admin_add_credits(uuid, numeric, text) to authenticated;

comment on function public.admin_add_credits(uuid, numeric, text) is
  'Admin sahaja: tambah kredit integer ke vant_reserve + ledger + audit (atomik).';

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- 1) Fungsi wujud & grant betul
-- select proname, proacl from pg_proc
--  where proname in ('admin_search_user','admin_add_credits');
-- 2) Ujian sebagai admin (ganti UUID):
-- select * from public.admin_search_user('zara@blackvant.space');
-- select * from public.admin_add_credits('<uuid>', 100, 'Ujian kredit');
-- 3) Jejak audit:
-- select occurred_at, actor_email, action, target_id, amount, reason
--   from public.admin_audit_log where action = 'credits.add' order by id desc;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020110000_deduct_ai_credit_hardening.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · AI Credit Enforcement (hardening)
-- Fail: supabase/migrations/20261020110000_deduct_ai_credit_hardening.sql
--
-- Fungsi ini adalah SATU-SATUNYA tempat kredit AI dipotong. Frontend/Worker
-- tidak boleh menolak baki sendiri. Ia:
--   1. memerlukan auth.uid() (JWT authenticated),
--   2. mengunci baris treasury (FOR UPDATE),
--   3. menolak baki <= 0 dengan 'insufficient_credits',
--   4. menolak tepat 1 kredit Core Node,
--   5. menulis ledger 'ai_chat' dalam transaksi yang sama.
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

create or replace function public.deduct_ai_credit()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select core_node into v_balance
  from public.treasury
  where user_id = v_user
  for update;

  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if v_balance <= 0 then
    raise exception 'insufficient_credits' using errcode = '22000';
  end if;

  update public.treasury
     set core_node = core_node - 1,
         updated_at = now()
   where user_id = v_user
   returning core_node into v_balance;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (v_user, 'core_node', -1, 'ai_chat', 'AI chat message');

  return v_balance;
end $$;

revoke all on function public.deduct_ai_credit() from public, anon;
grant execute on function public.deduct_ai_credit() to authenticated;

comment on function public.deduct_ai_credit() is
  'Potong 1 kredit Core Node untuk satu mesej AI. Atomik, authenticated sahaja.';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020120000_affiliate_bonus_100.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate bonus 500 → 100
-- Fail: supabase/migrations/20261020120000_affiliate_bonus_100.sql
--
-- Trigger handle_new_user():
--   • referral_earnings referrer += 100 (bukan 500)
--   • welcome bonus pendaftar baru kekal 50 kredit Core Node
--   • ledger welcome_bonus kekal 50
--
-- Hanya pendaftaran BAHARU terjejas. Sejarah referral_earnings sedia ada
-- tidak dikira semula.
-- ============================================================================

begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
begin
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;

  v_ref := nullif(trim(new.raw_user_meta_data->>'referral_code'), '');
  if v_ref is not null then
    select id into v_referrer from public.profiles where referral_code = upper(v_ref);
  end if;

  insert into public.profiles (id, email, referral_code, referred_by)
  values (new.id, new.email, v_code, v_referrer)
  on conflict (id) do nothing;

  if v_referrer is not null then
    update public.profiles
      set referral_earnings = referral_earnings + 100
      where id = v_referrer;
  end if;

  -- Treasury + bonus alu-aluan 50 kredit (Core Node) — KEKAL 50.
  insert into public.treasury (user_id, core_node)
  values (new.id, 50)
  on conflict (user_id) do nothing;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Cipta profil/treasury pengguna baru. Bonus affiliate referrer 100 kredit; welcome bonus pendaftar 50 kredit.';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020130000_affiliate_credit_to_treasury.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate credits → treasury.core_node
-- Fail: supabase/migrations/20261020130000_affiliate_credit_to_treasury.sql
--
-- Perubahan:
--   • Referrer masih dapat referral_earnings += 100 (statistik seumur hidup).
--   • 100 kredit itu kini DIMASUKKAN TERUS ke treasury.core_node supaya boleh
--     digunakan untuk AI / dipindahkan mengikut peraturan treasury.
--   • Ledger referrer: wallet core_node, amount +100, type affiliate_bonus.
--   • Welcome bonus pendaftar baru kekal 50 kredit Core Node.
--
-- Idempotent. Hanya pendaftaran baharu terjejas.
-- ============================================================================

begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
begin
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;

  v_ref := nullif(trim(new.raw_user_meta_data->>'referral_code'), '');
  if v_ref is not null then
    select id into v_referrer from public.profiles where referral_code = upper(v_ref);
  end if;

  insert into public.profiles (id, email, referral_code, referred_by)
  values (new.id, new.email, v_code, v_referrer)
  on conflict (id) do nothing;

  if v_referrer is not null then
    -- Pastikan baris treasury wujud (akaun lama mungkin belum ada).
    insert into public.treasury (user_id)
    values (v_referrer)
    on conflict (user_id) do nothing;

    -- Kredit sebenar yang boleh digunakan.
    update public.treasury
       set core_node = core_node + 100,
           updated_at = now()
     where user_id = v_referrer;

    -- Statistik seumur hidup untuk modal Affiliate.
    update public.profiles
       set referral_earnings = referral_earnings + 100
     where id = v_referrer;

    -- Jejak ledger untuk kredit affiliate.
    insert into public.ledger (user_id, wallet, amount, type, description)
    values (v_referrer, 'core_node', 100, 'affiliate_bonus', 'Affiliate referral bonus');
  end if;

  -- Treasury + bonus alu-aluan 50 kredit (Core Node) — KEKAL 50.
  insert into public.treasury (user_id, core_node)
  values (new.id, 50)
  on conflict (user_id) do nothing;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Pengguna baru: welcome 50 kredit. Referrer: +100 kredit ke treasury.core_node + ledger affiliate_bonus + referral_earnings.';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020140000_affiliate_tiered_rewards.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate Tiered Reward (Pilihan C)
-- Fail: supabase/migrations/20261020140000_affiliate_tiered_rewards.sql
--
-- Struktur ganjaran:
--   1. Sign-up  : referrer +10 kredit  → treasury.core_node  (affiliate_signup)
--   2. Top-up 1 : referrer +90 kredit  → treasury.core_node  (affiliate_topup_bonus)
--                 (10 + 90 = 100, hanya sekali untuk setiap pengguna dirujuk)
--   3. High roller: top-up >= $50      → +5.00 USD settlement_vault
--                 (affiliate_cash_commission, sekali bagi setiap payment_id)
--
-- Idempotency:
--   • profiles.referral_bonus_claimed + SELECT ... FOR UPDATE → dua IPN
--     serentak tidak boleh kedua-duanya nampak flag false.
--   • affiliate_reward_events UNIQUE (payment_id, kind) → Payment ID sama
--     tidak boleh membayar bonus yang sama dua kali.
--
-- Nota migrasi:
--   • Pengguna referred_by sedia ada dianggap SUDAH menerima 100 kredit di
--     bawah sistem lama, jadi flag mereka di-backfill kepada true pada kali
--     pertama kolum ditambah. Ini menghalang bayaran +90 berganda.
--   • Backfill hanya berlaku apabila kolum belum wujud; menjalankan semula
--     migrasi ini tidak akan menandakan pendaftaran baharu sebagai claimed.
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight — pastikan ledger.type membenarkan jenis baharu
--    Jika constraint wujud dan menyekat, hentikan migrasi SEKARANG supaya
--    pendaftaran/pembayaran tidak gagal pada runtime.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_conname text;
  v_def text;
begin
  select c.conname, pg_get_constraintdef(c.oid)
    into v_conname, v_def
  from pg_constraint c
  where c.conrelid = 'public.ledger'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ~* '"?type"?\s*(=\s*any|in\s*\()'
  limit 1;

  if v_conname is not null
     and (
       v_def not like '%affiliate_signup%'
       or v_def not like '%affiliate_topup_bonus%'
       or v_def not like '%affiliate_cash_commission%'
     ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_signup, affiliate_topup_bonus dan affiliate_cash_commission. Definisi semasa: %s',
        v_conname, v_def
      );
  end if;
end $$;

-- Jika ledger.type ialah ENUM (bukan text + CHECK), pastikan ketiga-tiga label wujud.
do $$
declare
  v_enum_oid oid;
  v_enum_name text;
begin
  select t.oid, t.typname
    into v_enum_oid, v_enum_name
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.ledger'::regclass
    and a.attname = 'type'
    and t.typtype = 'e';

  if v_enum_oid is not null and (
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_signup')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_topup_bonus')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_signup, affiliate_topup_bonus dan affiliate_cash_commission pada enum %s (luar transaksi), kemudian jalankan semula migrasi.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. profiles.referral_bonus_claimed
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_had_column boolean;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'referral_bonus_claimed'
  ) into v_had_column;

  if not v_had_column then
    alter table public.profiles
      add column referral_bonus_claimed boolean not null default false;

    -- Sistem lama sudah membayar 100 kredit pada pendaftaran. Tandakan akaun
    -- lama sebagai claimed supaya mereka tidak menerima +90 pada top-up seterusnya.
    update public.profiles
       set referral_bonus_claimed = true
     where referred_by is not null;
  end if;
end $$;

comment on column public.profiles.referral_bonus_claimed is
  'True selepas pengguna yang dirujuk membuat top-up pertama dan bonus +90 dibayar. Menghalang bonus berganda.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. affiliate_reward_events — idempotency + jejak setiap bonus
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.affiliate_reward_events (
  id             bigint generated always as identity primary key,
  payment_id     text not null,
  order_id       text,
  beneficiary_id uuid not null references public.profiles(id) on delete cascade,
  kind           text not null,
  amount         numeric(20, 2) not null,
  created_at     timestamptz not null default now(),
  constraint affiliate_reward_events_kind_check
    check (kind in ('affiliate_topup_bonus', 'affiliate_cash_commission')),
  constraint affiliate_reward_events_amount_check check (amount > 0)
);

create unique index if not exists affiliate_reward_events_payment_kind_idx
  on public.affiliate_reward_events (payment_id, kind);

create index if not exists affiliate_reward_events_beneficiary_idx
  on public.affiliate_reward_events (beneficiary_id, created_at desc);

alter table public.affiliate_reward_events enable row level security;
revoke all on table public.affiliate_reward_events from public, anon, authenticated;

comment on table public.affiliate_reward_events is
  'Jejak bonus affiliate yang telah dibayar. UNIQUE (payment_id, kind) menjamin idempotency webhook.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. handle_new_user — Tier 1: referrer +10 sahaja semasa pendaftaran
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
begin
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;

  v_ref := nullif(trim(new.raw_user_meta_data->>'referral_code'), '');
  if v_ref is not null then
    select id into v_referrer from public.profiles where referral_code = upper(v_ref);
  end if;

  insert into public.profiles (id, email, referral_code, referred_by, referral_bonus_claimed)
  values (new.id, new.email, v_code, v_referrer, false)
  on conflict (id) do nothing;

  -- Hanya bayar bonus jika baris profil benar-benar BARU. Jika profil sudah
  -- wujud (contoh: dicipta lebih awal oleh admin), trigger ini tidak boleh
  -- menambah kredit/ledger kali kedua.
  if found then
    if v_referrer is not null then
      -- Pastikan baris treasury wujud (akaun lama mungkin belum ada).
      insert into public.treasury (user_id)
      values (v_referrer)
      on conflict (user_id) do nothing;

      -- Tier 1: 10 kredit sahaja. Baki 90 dibayar pada top-up pertama.
      update public.treasury
         set core_node = core_node + 10,
             updated_at = now()
       where user_id = v_referrer;

      update public.profiles
         set referral_earnings = referral_earnings + 10
       where id = v_referrer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'core_node', 10, 'affiliate_signup', 'Affiliate sign-up reward');
    end if;

    -- Welcome bonus pendaftar baharu: kekal 50 kredit Core Node.
    insert into public.treasury (user_id, core_node)
    values (new.id, 50)
    on conflict (user_id) do nothing;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');
  end if;

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Pengguna baru: welcome 50 kredit. Referrer: +10 kredit (affiliate_signup); +90 lagi pada top-up pertama melalui apply_affiliate_rewards().';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. apply_affiliate_rewards — Tier 2 & 3, dipanggil oleh webhook NOWPayments
--    selepas credit_topup() berjaya. Service role sahaja.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.apply_affiliate_rewards(
  p_payment_id text,
  p_order_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payer uuid;
  v_amount_usd numeric;
  v_referrer uuid;
  v_claimed boolean;
  v_first_bonus boolean := false;
  v_cash_bonus boolean := false;
  v_credits_added integer := 0;
  v_cash_added numeric := 0;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  -- Jumlah yang diiktiraf ialah harga pakej yang direkodkan server-side
  -- semasa invoice dicipta — bukan nilai yang boleh dimanipulasi klien.
  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci baris pembayar: dua webhook serentak akan beratur di sini.
  select p.referred_by, p.referral_bonus_claimed
    into v_referrer, v_claimed
  from public.profiles p
  where p.id = v_payer
  for update;

  if v_referrer is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Pastikan dompet pembawa wujud.
  insert into public.treasury (user_id)
  values (v_referrer)
  on conflict (user_id) do nothing;

  -- ── Tier 2: bonus top-up pertama (+90) ────────────────────────────────────
  if not coalesce(v_claimed, false) then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_topup_bonus', 90)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set core_node = core_node + 90,
             updated_at = now()
       where user_id = v_referrer;

      -- Statistik seumur hidup pembawa.
      update public.profiles
         set referral_earnings = referral_earnings + 90
       where id = v_referrer;

      -- Flag pada akaun pengguna yang DIRUJUK: top-up pertama sudah dibayar.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'core_node', 90, 'affiliate_topup_bonus', 'Affiliate first top-up bonus');

      v_first_bonus := true;
      v_credits_added := v_credits_added + 90;
    else
      -- Event sudah wujud (IPN berulang). Jangan bayar lagi; tutup flag.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;
    end if;
  end if;

  -- ── Tier 3: komisen tunai USD 5.00 untuk top-up >= $50 ───────────────────
  -- Dikira sekali bagi setiap payment_id. payment_id baharu untuk order yang
  -- sama bermaksud pembayaran baharu (credit_topup juga idempotent pada
  -- payment_id), jadi komisen tambahan adalah konsisten dengan kredit top-up.
  if coalesce(v_amount_usd, 0) >= 50 then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_cash_commission', 5.00)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set settlement_vault = settlement_vault + 5.00,
             updated_at = now()
       where user_id = v_referrer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'settlement_vault', 5.00, 'affiliate_cash_commission', 'Affiliate $50+ top-up commission (USD 5.00)');

      v_cash_bonus := true;
      v_cash_added := 5.00;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'referrer_id', v_referrer,
    'first_topup_bonus', v_first_bonus,
    'cash_commission', v_cash_bonus,
    'credits_added', v_credits_added,
    'cash_added', v_cash_added
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text) from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar bonus affiliate Tier 2 (+90 kredit top-up pertama) dan Tier 3 (USD 5.00 untuk top-up $50+). Idempotent melalui flag + affiliate_reward_events.';

notify pgrst, 'reload schema';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020150000_affiliate_commission_usd.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate cash commission → USD 5.00 (forward migration)
-- Fail: supabase/migrations/20261020150000_affiliate_commission_usd.sql
--
-- Tujuan: platform telah distandardkan kepada USD. Komisen tunai Tier 3
-- (top-up >= $50) kini 5.00 USD, bukan nilai lama 20.00.
--
-- Migrasi ini menggantikan fungsi apply_affiliate_rewards() untuk environment
-- yang sudah apply 20261020140000_affiliate_tiered_rewards.sql. Ia tidak
-- mengubah sejarah ledger/event sedia ada; hanya transaksi baharu guna USD 5.00.
--
-- Idempotency dikekalkan: UNIQUE (payment_id, kind) + flag
-- profiles.referral_bonus_claimed. Selamat dijalankan berulang.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null then
    raise exception 'affiliate_tiered_rewards_missing'
      using hint = 'Apply 20261020140000_affiliate_tiered_rewards.sql dahulu.';
  end if;
end $$;

create or replace function public.apply_affiliate_rewards(
  p_payment_id text,
  p_order_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payer uuid;
  v_amount_usd numeric;
  v_referrer uuid;
  v_claimed boolean;
  v_first_bonus boolean := false;
  v_cash_bonus boolean := false;
  v_credits_added integer := 0;
  v_cash_added numeric := 0;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  -- Jumlah yang diiktiraf ialah harga pakej yang direkodkan server-side
  -- semasa invoice dicipta — bukan nilai yang boleh dimanipulasi klien.
  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci baris pembayar: dua webhook serentak akan beratur di sini.
  select p.referred_by, p.referral_bonus_claimed
    into v_referrer, v_claimed
  from public.profiles p
  where p.id = v_payer
  for update;

  if v_referrer is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Pastikan dompet pembawa wujud.
  insert into public.treasury (user_id)
  values (v_referrer)
  on conflict (user_id) do nothing;

  -- ── Tier 2: bonus top-up pertama (+90) ────────────────────────────────────
  if not coalesce(v_claimed, false) then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_topup_bonus', 90)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set core_node = core_node + 90,
             updated_at = now()
       where user_id = v_referrer;

      -- Statistik seumur hidup pembawa.
      update public.profiles
         set referral_earnings = referral_earnings + 90
       where id = v_referrer;

      -- Flag pada akaun pengguna yang DIRUJUK: top-up pertama sudah dibayar.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'core_node', 90, 'affiliate_topup_bonus', 'Affiliate first top-up bonus');

      v_first_bonus := true;
      v_credits_added := v_credits_added + 90;
    else
      -- Event sudah wujud (IPN berulang). Jangan bayar lagi; tutup flag.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;
    end if;
  end if;

  -- ── Tier 3: komisen tunai USD 5.00 untuk top-up >= $50 ───────────────────
  -- Dikira sekali bagi setiap payment_id. payment_id baharu untuk order yang
  -- sama bermaksud pembayaran baharu (credit_topup juga idempotent pada
  -- payment_id), jadi komisen tambahan adalah konsisten dengan kredit top-up.
  if coalesce(v_amount_usd, 0) >= 50 then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_cash_commission', 5.00)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set settlement_vault = settlement_vault + 5.00,
             updated_at = now()
       where user_id = v_referrer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'settlement_vault', 5.00, 'affiliate_cash_commission', 'Affiliate $50+ top-up commission (USD 5.00)');

      v_cash_bonus := true;
      v_cash_added := 5.00;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'referrer_id', v_referrer,
    'first_topup_bonus', v_first_bonus,
    'cash_commission', v_cash_bonus,
    'credits_added', v_credits_added,
    'cash_added', v_cash_added
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text) from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar bonus affiliate Tier 2 (+90 kredit top-up pertama) dan Tier 3 (USD 5.00 untuk top-up $50+). Idempotent melalui flag + affiliate_reward_events.';

notify pgrst, 'reload schema';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020160000_founding_affiliate_badge.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Founding Affiliate Badge
-- Fail: supabase/migrations/20261020160000_founding_affiliate_badge.sql
--
-- Ciri:
--   • profiles.successful_referral_topups — bilangan rakan yang telah top-up
--     (setiap +90 affiliate_topup_bonus dikira sekali).
--   • profiles.is_founding_affiliate — true untuk 100 pembawa pertama yang
--     mencapai 10 rakan top-up.
--   • system_stats.total_founding_affiliates_claimed — kounter global 0..100.
--   • Trigger pada ledger: setiap affiliate_topup_bonus menaikkan kounter
--     pembawa dan, jika mencapai 10, memberi badge kepada 100 orang pertama.
--   • get_affiliate_stats() memulangkan dua medan baru untuk UI.
--
-- Idempotency / race:
--   • UPDATE profiles ... RETURNING mengunci baris pembawa.
--   • SELECT ... FOR UPDATE pada system_stats menyusun semua pemberian badge;
--     hanya 100 yang pertama boleh lulus.
--   • Badge hanya diberi sekali (is_founding_affiliate guard).
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.admin_audit_log') is null then
    raise exception 'admin_audit_log_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Kolum profil
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists successful_referral_topups integer not null default 0;

alter table public.profiles
  add column if not exists is_founding_affiliate boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_successful_referral_topups_check'
  ) then
    alter table public.profiles
      add constraint profiles_successful_referral_topups_check
      check (successful_referral_topups >= 0);
  end if;
end $$;

comment on column public.profiles.successful_referral_topups is
  'Bilangan rakan yang telah membuat top-up pertama (satu +90 affiliate_topup_bonus setiap rakan).';
comment on column public.profiles.is_founding_affiliate is
  'True jika pembawa adalah antara 100 Founding Affiliate pertama (>=10 rakan top-up).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. system_stats — singleton kounter global
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.system_stats (
  id boolean primary key default true,
  total_founding_affiliates_claimed integer not null default 0,
  founding_backfill_done boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint system_stats_singleton check (id),
  constraint system_stats_total_range
    check (total_founding_affiliates_claimed between 0 and 100)
);

alter table public.system_stats
  add column if not exists founding_backfill_done boolean not null default false;

insert into public.system_stats (id, total_founding_affiliates_claimed)
values (true, 0)
on conflict (id) do nothing;

alter table public.system_stats enable row level security;
revoke all on table public.system_stats from public, anon, authenticated;

comment on table public.system_stats is
  'Statistik global platform. Satu baris (id=true); kounter Founding Affiliate dihadkan 0..100.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Backfill kiraan rakan top-up daripada ledger tiered
--    Setiap +90 affiliate_topup_bonus = satu rakan berjaya top-up.
-- ─────────────────────────────────────────────────────────────────────────────
update public.profiles p
set successful_referral_topups = coalesce((
  select count(*)::integer
  from public.ledger l
  where l.user_id = p.id
    and l.type = 'affiliate_topup_bonus'
), 0);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Trigger: kira top-up + beri badge 100 pertama
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.on_affiliate_topup_bonus()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_topups integer;
  v_founding boolean;
  v_claimed integer;
begin
  if new.type <> 'affiliate_topup_bonus' then
    return new;
  end if;

  -- Kunci baris pembawa dan naikkan kounter secara atomik.
  update public.profiles
     set successful_referral_topups = successful_referral_topups + 1
   where id = new.user_id
  returning successful_referral_topups, is_founding_affiliate
    into v_topups, v_founding;

  if not found then
    return new;
  end if;

  if v_topups < 10 or coalesce(v_founding, false) then
    return new;
  end if;

  -- Pastikan singleton wujud, kemudian kunci untuk menyusun perebutan slot.
  insert into public.system_stats (id, total_founding_affiliates_claimed)
  values (true, 0)
  on conflict (id) do nothing;

  select total_founding_affiliates_claimed
    into v_claimed
  from public.system_stats
  where id = true
  for update;

  if coalesce(v_claimed, 0) >= 100 then
    return new;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = total_founding_affiliates_claimed + 1,
         updated_at = now()
   where id = true;

  update public.profiles
     set is_founding_affiliate = true
   where id = new.user_id;

  insert into public.admin_audit_log
    (actor_id, action, target_type, target_id, after, reason)
  values
    (null,
     'founding_affiliate_awarded',
     'profile',
     new.user_id::text,
     jsonb_build_object(
       'successful_referral_topups', v_topups,
       'is_founding_affiliate', true
     ),
     'Founding Affiliate badge — top 100');

  return new;
end;
$$;

revoke all on function public.on_affiliate_topup_bonus() from public, anon, authenticated;

drop trigger if exists ledger_affiliate_topup_bonus on public.ledger;
create trigger ledger_affiliate_topup_bonus
  after insert on public.ledger
  for each row
  when (new.type = 'affiliate_topup_bonus')
  execute function public.on_affiliate_topup_bonus();

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Backfill badge untuk pembawa sedia ada yang sudah >=10
--    Susun mengikut masa bonus ke-10; had 100. Hanya sekali.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_done boolean;
  v_claimed integer;
  v_awarded integer := 0;
  v_remaining integer;
  r record;
begin
  select founding_backfill_done, total_founding_affiliates_claimed
    into v_done, v_claimed
  from public.system_stats
  where id = true;

  if coalesce(v_done, false) then
    return;
  end if;

  v_claimed := coalesce(v_claimed, 0);
  v_remaining := greatest(0, 100 - v_claimed);

  if v_remaining > 0 then
    for r in
      with bonus_rank as (
        select user_id,
               created_at,
               id,
               row_number() over (
                 partition by user_id
                 order by created_at, id
               ) as rn
        from public.ledger
        where type = 'affiliate_topup_bonus'
      ),
      tenth as (
        select user_id, created_at as reached_at
        from bonus_rank
        where rn = 10
      )
      select p.id as user_id
      from public.profiles p
      join tenth t on t.user_id = p.id
      where p.successful_referral_topups >= 10
        and p.is_founding_affiliate = false
      order by t.reached_at, p.id
      limit v_remaining
    loop
      update public.profiles
         set is_founding_affiliate = true
       where id = r.user_id;

      insert into public.admin_audit_log
        (actor_id, action, target_type, target_id, after, reason)
      values
        (null,
         'founding_affiliate_awarded',
         'profile',
         r.user_id::text,
         jsonb_build_object(
           'successful_referral_topups', 10,
           'is_founding_affiliate', true,
           'source', 'backfill'
         ),
         'Founding Affiliate badge — top 100 (backfill)');

      v_awarded := v_awarded + 1;
    end loop;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = v_claimed + v_awarded,
         founding_backfill_done = true,
         updated_at = now()
   where id = true;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. get_affiliate_stats() — tambah medan Founding Affiliate
--    Fungsi lama hanya wujud di production; drop/recreate untuk tukar bentuk.
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.get_affiliate_stats();

create function public.get_affiliate_stats()
returns table (
  referral_code text,
  referral_earnings integer,
  signups bigint,
  topups integer,
  cash_commission numeric,
  successful_referral_topups integer,
  is_founding_affiliate boolean,
  total_founding_affiliates_claimed integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return query
  select
    p.referral_code::text,
    p.referral_earnings::integer,
    (select count(*) from public.profiles r where r.referred_by = p.id)::bigint,
    p.successful_referral_topups::integer,
    coalesce((
      select sum(l.amount)
      from public.ledger l
      where l.user_id = p.id
        and l.type = 'affiliate_cash_commission'
    ), 0)::numeric,
    p.successful_referral_topups::integer,
    p.is_founding_affiliate::boolean,
    coalesce((
      select s.total_founding_affiliates_claimed
      from public.system_stats s
      where s.id = true
    ), 0)::integer
  from public.profiles p
  where p.id = v_user;
end;
$$;

revoke all on function public.get_affiliate_stats() from public, anon;
grant execute on function public.get_affiliate_stats() to authenticated;

comment on function public.get_affiliate_stats() is
  'Statistik affiliate pengguna sendiri: kod, kredit, signups, topups, komisen tunai, dan status Founding Affiliate.';

notify pgrst, 'reload schema';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020170000_affiliate_4tier.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate 4-Tier (condition-based, top-up only)
-- Fail: supabase/migrations/20261020170000_affiliate_4tier.sql
--
-- Setiap top-up berjaya (selepas credit_topup) walk up 4 level melalui
-- profiles.referred_by:
--
--   Level 1 (Direct) : +90 kredit  — tiada syarat tambahan
--   Level 2 (Squad)  : +10 kredit  — upline >= 3 referral aktif top-up
--   Level 3 (Legion) : +5 kredit   — upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif
--   Level 4 (Empire) : +2 kredit   — upline ialah Founding Affiliate
--
-- Jika syarat gagal, bonus tier itu hangus; walk tetap naik ke level seterusnya.
-- Semua bonus direkod dalam ledger: affiliate_tier1..affiliate_tier4.
--
-- Idempotency: affiliate_reward_events UNIQUE (payment_id, kind). IPN berulang
-- tidak membayar tier yang sama dua kali.
--
-- Bonus signup affiliate +10 DIBUANG: semua ganjaran affiliate kini berasaskan
-- top-up sebenar. Welcome bonus pendaftar baru (50 kredit) kekal.
--
-- Komisen tunai $5 untuk top-up >= $50 dikekalkan sebagai bonus High Roller
-- berasingan kepada Level 1 (affiliate_cash_commission).
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null
     or to_regclass('public.system_stats') is null
     or to_regclass('public.admin_audit_log') is null then
    raise exception 'affiliate_4tier_prerequisites_missing'
      using hint = 'Apply 20261020140000, 20261020160000 dan 20261019120000 dahulu.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'successful_referral_topups'
  ) then
    raise exception 'founding_affiliate_badge_missing'
      using hint = 'Apply 20261020160000_founding_affiliate_badge.sql dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight: ledger.type mesti membenarkan affiliate_tier1..4
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_conname text;
  v_def text;
begin
  select c.conname, pg_get_constraintdef(c.oid)
    into v_conname, v_def
  from pg_constraint c
  where c.conrelid = 'public.ledger'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ~* '"?type"?\s*(=\s*any|in\s*\()'
  limit 1;

  if v_conname is not null and (
    v_def not like '%affiliate_tier1%'
    or v_def not like '%affiliate_tier2%'
    or v_def not like '%affiliate_tier3%'
    or v_def not like '%affiliate_tier4%'
    or v_def not like '%affiliate_cash_commission%'
  ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_tier1..affiliate_tier4 dan affiliate_cash_commission. Definisi: %s',
        v_conname, v_def
      );
  end if;
end $$;

do $$
declare
  v_enum_oid oid;
  v_enum_name text;
begin
  select t.oid, t.typname
    into v_enum_oid, v_enum_name
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.ledger'::regclass
    and a.attname = 'type'
    and t.typtype = 'e';

  if v_enum_oid is not null and (
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier4')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_tier1..affiliate_tier4 dan affiliate_cash_commission pada enum %s, kemudian jalankan semula.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Kolum aktiviti top-up + index rujukan
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists has_topped_up boolean not null default false;

create index if not exists profiles_referred_by_idx on public.profiles (referred_by);
create index if not exists profiles_has_topped_up_idx on public.profiles (has_topped_up) where has_topped_up;

comment on column public.profiles.has_topped_up is
  'True selepas pengguna membuat top-up berjaya pertama. Digunakan untuk kira referral aktif.';

-- Backfill: pengguna yang sudah menerima affiliate_topup_bonus di bawah sistem
-- tiered lama dianggap sudah top-up.
update public.profiles p
set has_topped_up = true
where exists (
  select 1
  from public.affiliate_reward_events e
  join public.payment_intents pi on pi.order_id = e.order_id
  where e.kind = 'affiliate_topup_bonus'
    and pi.user_id = p.id
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Benarkan jenis event tier baharu
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  r record;
begin
  -- Buang constraint kind lama (nama atau definisi yang menyebut jenis lama).
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.affiliate_reward_events'::regclass
      and contype = 'c'
      and (
        conname = 'affiliate_reward_events_kind_check'
        or pg_get_constraintdef(oid) ilike '%affiliate_topup_bonus%'
      )
  loop
    execute format('alter table public.affiliate_reward_events drop constraint %I', r.conname);
  end loop;

  alter table public.affiliate_reward_events
    add constraint affiliate_reward_events_kind_check
    check (kind in (
      'affiliate_topup_bonus',
      'affiliate_cash_commission',
      'affiliate_tier1',
      'affiliate_tier2',
      'affiliate_tier3',
      'affiliate_tier4'
    ));
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. handle_new_user — tiada bonus affiliate signup lagi
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
begin
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;

  v_ref := nullif(trim(new.raw_user_meta_data->>'referral_code'), '');
  if v_ref is not null then
    select id into v_referrer from public.profiles where referral_code = upper(v_ref);
  end if;

  insert into public.profiles (id, email, referral_code, referred_by, referral_bonus_claimed)
  values (new.id, new.email, v_code, v_referrer, false)
  on conflict (id) do nothing;

  if found then
    -- Tiada affiliate_signup: ganjaran affiliate hanya atas top-up.
    -- Welcome bonus pendaftar baru kekal 50 kredit Core Node.
    insert into public.treasury (user_id, core_node)
    values (new.id, 50)
    on conflict (user_id) do nothing;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');
  end if;

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Pengguna baru: welcome 50 kredit. Tiada bonus affiliate signup; bonus affiliate hanya melalui top-up (4-tier).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Helper: bayar satu tier dengan idempotency (payment_id, kind)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.pay_affiliate_tier(
  p_payment_id text,
  p_order_id text,
  p_beneficiary uuid,
  p_amount integer,
  p_kind text,
  p_description text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_beneficiary is null or coalesce(p_amount, 0) <= 0 then
    return false;
  end if;

  insert into public.affiliate_reward_events
    (payment_id, order_id, beneficiary_id, kind, amount)
  values
    (p_payment_id, p_order_id, p_beneficiary, p_kind, p_amount)
  on conflict (payment_id, kind) do nothing;

  if not found then
    return false;
  end if;

  insert into public.treasury (user_id)
  values (p_beneficiary)
  on conflict (user_id) do nothing;

  update public.treasury
     set core_node = core_node + p_amount,
         updated_at = now()
   where user_id = p_beneficiary;

  update public.profiles
     set referral_earnings = referral_earnings + p_amount
   where id = p_beneficiary;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_beneficiary, 'core_node', p_amount, p_kind, p_description);

  return true;
end;
$$;

revoke all on function public.pay_affiliate_tier(text, text, uuid, integer, text, text)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Helper: beri Founding Affiliate badge (lock 100 slot)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.award_founding_affiliate(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_topups integer;
  v_founding boolean;
  v_claimed integer;
begin
  if p_user_id is null then
    return false;
  end if;

  select successful_referral_topups, is_founding_affiliate
    into v_topups, v_founding
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    return false;
  end if;

  if coalesce(v_topups, 0) < 10 or coalesce(v_founding, false) then
    return false;
  end if;

  insert into public.system_stats (id, total_founding_affiliates_claimed)
  values (true, 0)
  on conflict (id) do nothing;

  select total_founding_affiliates_claimed
    into v_claimed
  from public.system_stats
  where id = true
  for update;

  if coalesce(v_claimed, 0) >= 100 then
    return false;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = total_founding_affiliates_claimed + 1,
         updated_at = now()
   where id = true;

  update public.profiles
     set is_founding_affiliate = true
   where id = p_user_id;

  insert into public.admin_audit_log
    (actor_id, action, target_type, target_id, after, reason)
  values
    (null,
     'founding_affiliate_awarded',
     'profile',
     p_user_id::text,
     jsonb_build_object(
       'successful_referral_topups', v_topups,
       'is_founding_affiliate', true
     ),
     'Founding Affiliate badge — top 100');

  return true;
end;
$$;

revoke all on function public.award_founding_affiliate(uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. apply_affiliate_rewards — walk up 4 tier
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.apply_affiliate_rewards(
  p_payment_id text,
  p_order_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payer uuid;
  v_amount_usd numeric;
  v_has_topped_up boolean;
  v_l1 uuid;
  v_l2 uuid;
  v_l3 uuid;
  v_l4 uuid;
  v_l1_topups integer;
  v_l2_topups integer;
  v_l3_topups integer;
  v_l3_tier2 integer;
  v_l4_founding boolean;
  v_tier1 boolean := false;
  v_tier2 boolean := false;
  v_tier3 boolean := false;
  v_tier4 boolean := false;
  v_cash boolean := false;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci pembayar; dapatkan direct referrer dan status top-up pertama.
  select p.referred_by, p.has_topped_up
    into v_l1, v_has_topped_up
  from public.profiles p
  where p.id = v_payer
  for update;

  -- Top-up pertama: tandakan aktif dan naikkan kounter referral langsung.
  if not coalesce(v_has_topped_up, false) then
    update public.profiles
       set has_topped_up = true
     where id = v_payer;

    if v_l1 is not null then
      update public.profiles
         set successful_referral_topups = successful_referral_topups + 1
       where id = v_l1
      returning successful_referral_topups into v_l1_topups;

      if coalesce(v_l1_topups, 0) >= 10 then
        perform public.award_founding_affiliate(v_l1);
      end if;
    end if;
  end if;

  if v_l1 is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Walk up dan kunci setiap upline mengikut urutan L1 → L2 → L3 → L4.
  select p.referred_by
    into v_l2
  from public.profiles p
  where p.id = v_l1
  for update;

  if v_l2 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l3, v_l2_topups
    from public.profiles p
    where p.id = v_l2
    for update;
  end if;

  if v_l3 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l4, v_l3_topups
    from public.profiles p
    where p.id = v_l3
    for update;
  end if;

  if v_l4 is not null then
    select p.is_founding_affiliate
      into v_l4_founding
    from public.profiles p
    where p.id = v_l4
    for update;
  end if;

  -- Level 1 (Direct): sentiasa +90.
  v_tier1 := public.pay_affiliate_tier(
    p_payment_id, p_order_id, v_l1, 90,
    'affiliate_tier1', 'Affiliate Tier 1 (Direct)'
  );

  -- Level 2 (Squad): upline >= 3 referral aktif top-up.
  if v_l2 is not null and coalesce(v_l2_topups, 0) >= 3 then
    v_tier2 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l2, 10,
      'affiliate_tier2', 'Affiliate Tier 2 (Squad)'
    );
  end if;

  -- Level 3 (Legion): upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif.
  if v_l3 is not null and coalesce(v_l3_topups, 0) >= 10 then
    select count(*)::integer
      into v_l3_tier2
    from public.profiles t1
    join public.profiles t2 on t2.referred_by = t1.id
    where t1.referred_by = v_l3
      and t2.has_topped_up = true;

    if coalesce(v_l3_tier2, 0) >= 5 then
      v_tier3 := public.pay_affiliate_tier(
        p_payment_id, p_order_id, v_l3, 5,
        'affiliate_tier3', 'Affiliate Tier 3 (Legion)'
      );
    end if;
  end if;

  -- Level 4 (Empire): upline mesti Founding Affiliate.
  if v_l4 is not null and coalesce(v_l4_founding, false) then
    v_tier4 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l4, 2,
      'affiliate_tier4', 'Affiliate Tier 4 (Empire)'
    );
  end if;

  -- Bonus High Roller berasingan: $5.00 USD untuk top-up >= $50 ke Level 1.
  if coalesce(v_amount_usd, 0) >= 50 then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_l1, 'affiliate_cash_commission', 5.00)
    on conflict (payment_id, kind) do nothing;

    if found then
      insert into public.treasury (user_id)
      values (v_l1)
      on conflict (user_id) do nothing;

      update public.treasury
         set settlement_vault = settlement_vault + 5.00,
             updated_at = now()
       where user_id = v_l1;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_l1, 'settlement_vault', 5.00, 'affiliate_cash_commission',
              'Affiliate $50+ top-up commission (USD 5.00)');

      v_cash := true;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'payer_id', v_payer,
    'tier1', v_tier1,
    'tier2', v_tier2,
    'tier3', v_tier3,
    'tier4', v_tier4,
    'cash_commission', v_cash
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text)
  from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar affiliate 4-tier berasaskan top-up: L1 +90, L2 +10 (>=3 aktif), L3 +5 (>=10 T1 & >=5 T2), L4 +2 (Founding). Idempotent per (payment_id, kind).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Buang trigger lama yang mengira affiliate_topup_bonus
--    Kounter kini dikendalikan oleh apply_affiliate_rewards() di atas.
-- ─────────────────────────────────────────────────────────────────────────────
drop trigger if exists ledger_affiliate_topup_bonus on public.ledger;
drop function if exists public.on_affiliate_topup_bonus();

notify pgrst, 'reload schema';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020180000_affiliate_cash_tiers.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Affiliate 4-Tier: Credits + Cash Commission
-- Fail: supabase/migrations/20261020180000_affiliate_cash_tiers.sql
--
-- Struktur disahkan Founder (kedua-dua ganjaran):
--   Tier 1 (Direct) : +90 kredit  DAN 10% komisen tunai nilai top-up
--   Tier 2 (Squad)  : +10 kredit  DAN  3% komisen tunai
--   Tier 3 (Legion) :  +5 kredit  DAN  2% komisen tunai
--   Tier 4 (Empire) :  +2 kredit  DAN  1% komisen tunai
--
-- Kredit masuk treasury.core_node (ledger affiliate_tier1..4).
-- Komisen tunai masuk treasury.settlement_vault (ledger affiliate_cash_tier1..4).
--
-- Syarat unlock tier kekal:
--   L2: upline >= 3 referral aktif top-up
--   L3: upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif
--   L4: upline ialah Founding Affiliate
--
-- Jika syarat gagal, kedua-dua ganjaran tier itu hangus; walk tetap ke level
-- seterusnya. Idempotency: affiliate_reward_events UNIQUE (payment_id, kind) —
-- kredit dan tunai menggunakan kind berasingan, jadi IPN berulang tidak
-- menggandakan mana-mana ganjaran. Setiap update settlement_vault mengambil
-- FOR UPDATE pada baris treasury.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null
     or to_regclass('public.system_stats') is null
     or to_regclass('public.admin_audit_log') is null
     or to_regprocedure('public.pay_affiliate_tier(text,text,uuid,integer,text,text)') is null
     or to_regprocedure('public.award_founding_affiliate(uuid)') is null
     or not exists (
       select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'profiles'
         and column_name = 'has_topped_up'
     ) then
    raise exception 'affiliate_4tier_missing'
      using hint = 'Apply 20261020160000 dan 20261020170000 dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight: ledger.type mesti membenarkan jenis komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_conname text;
  v_def text;
begin
  select c.conname, pg_get_constraintdef(c.oid)
    into v_conname, v_def
  from pg_constraint c
  where c.conrelid = 'public.ledger'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ~* '"?type"?\s*(=\s*any|in\s*\()'
  limit 1;

  if v_conname is not null and (
    v_def not like '%affiliate_cash_tier1%'
    or v_def not like '%affiliate_cash_tier2%'
    or v_def not like '%affiliate_cash_tier3%'
    or v_def not like '%affiliate_cash_tier4%'
    or v_def not like '%affiliate_cash_commission%'
    or v_def not like '%affiliate_tier1%'
    or v_def not like '%affiliate_tier2%'
    or v_def not like '%affiliate_tier3%'
    or v_def not like '%affiliate_tier4%'
  ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_cash_tier1..4, affiliate_tier1..4 dan affiliate_cash_commission. Definisi: %s',
        v_conname, v_def
      );
  end if;
end $$;

do $$
declare
  v_enum_oid oid;
  v_enum_name text;
begin
  select t.oid, t.typname
    into v_enum_oid, v_enum_name
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.ledger'::regclass
    and a.attname = 'type'
    and t.typtype = 'e';

  if v_enum_oid is not null and (
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier4')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier4')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_cash_tier1..4, affiliate_tier1..4 dan affiliate_cash_commission pada enum %s, kemudian jalankan semula.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Benarkan jenis event komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.affiliate_reward_events'::regclass
      and contype = 'c'
      and (
        conname = 'affiliate_reward_events_kind_check'
        or pg_get_constraintdef(oid) ilike '%affiliate_topup_bonus%'
      )
  loop
    execute format('alter table public.affiliate_reward_events drop constraint %I', r.conname);
  end loop;

  alter table public.affiliate_reward_events
    add constraint affiliate_reward_events_kind_check
    check (kind in (
      'affiliate_topup_bonus',
      'affiliate_cash_commission',
      'affiliate_tier1',
      'affiliate_tier2',
      'affiliate_tier3',
      'affiliate_tier4',
      'affiliate_cash_tier1',
      'affiliate_cash_tier2',
      'affiliate_cash_tier3',
      'affiliate_cash_tier4'
    ));
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Helper: bayar komisen tunai satu tier (settlement_vault)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.pay_affiliate_cash_tier(
  p_payment_id text,
  p_order_id text,
  p_beneficiary uuid,
  p_amount numeric,
  p_kind text,
  p_description text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_amount numeric := round(coalesce(p_amount, 0), 2);
begin
  if p_beneficiary is null or v_amount <= 0 then
    return false;
  end if;

  -- Idempotency: satu payment + satu tier hanya sekali.
  insert into public.affiliate_reward_events
    (payment_id, order_id, beneficiary_id, kind, amount)
  values
    (p_payment_id, p_order_id, p_beneficiary, p_kind, v_amount)
  on conflict (payment_id, kind) do nothing;

  if not found then
    return false;
  end if;

  insert into public.treasury (user_id)
  values (p_beneficiary)
  on conflict (user_id) do nothing;

  -- FOR UPDATE pada baris treasury sebelum menambah settlement_vault.
  perform settlement_vault
  from public.treasury
  where user_id = p_beneficiary
  for update;

  update public.treasury
     set settlement_vault = settlement_vault + v_amount,
         updated_at = now()
   where user_id = p_beneficiary;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_beneficiary, 'settlement_vault', v_amount, p_kind, p_description);

  return true;
end;
$$;

revoke all on function public.pay_affiliate_cash_tier(text, text, uuid, numeric, text, text)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. apply_affiliate_rewards — 4-tier cash percentages
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.apply_affiliate_rewards(
  p_payment_id text,
  p_order_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payer uuid;
  v_amount_usd numeric;
  v_has_topped_up boolean;
  v_l1 uuid;
  v_l2 uuid;
  v_l3 uuid;
  v_l4 uuid;
  v_l1_topups integer;
  v_l2_topups integer;
  v_l3_topups integer;
  v_l3_tier2 integer;
  v_l4_founding boolean;
  v_l1_amount numeric;
  v_l2_amount numeric;
  v_l3_amount numeric;
  v_l4_amount numeric;
  v_tier1 boolean := false;
  v_tier2 boolean := false;
  v_tier3 boolean := false;
  v_tier4 boolean := false;
  v_cash_tier1 boolean := false;
  v_cash_tier2 boolean := false;
  v_cash_tier3 boolean := false;
  v_cash_tier4 boolean := false;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci pembayar; dapatkan direct referrer dan status top-up pertama.
  select p.referred_by, p.has_topped_up
    into v_l1, v_has_topped_up
  from public.profiles p
  where p.id = v_payer
  for update;

  -- Top-up pertama: tandakan aktif dan naikkan kounter referral langsung.
  if not coalesce(v_has_topped_up, false) then
    update public.profiles
       set has_topped_up = true
     where id = v_payer;

    if v_l1 is not null then
      update public.profiles
         set successful_referral_topups = successful_referral_topups + 1
       where id = v_l1
      returning successful_referral_topups into v_l1_topups;

      if coalesce(v_l1_topups, 0) >= 10 then
        perform public.award_founding_affiliate(v_l1);
      end if;
    end if;
  end if;

  if v_l1 is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Walk up dan kunci setiap upline mengikut urutan L1 → L2 → L3 → L4.
  select p.referred_by
    into v_l2
  from public.profiles p
  where p.id = v_l1
  for update;

  if v_l2 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l3, v_l2_topups
    from public.profiles p
    where p.id = v_l2
    for update;
  end if;

  if v_l3 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l4, v_l3_topups
    from public.profiles p
    where p.id = v_l3
    for update;
  end if;

  if v_l4 is not null then
    select p.is_founding_affiliate
      into v_l4_founding
    from public.profiles p
    where p.id = v_l4
    for update;
  end if;

  v_l1_amount := round(coalesce(v_amount_usd, 0) * 0.10, 2);
  v_l2_amount := round(coalesce(v_amount_usd, 0) * 0.03, 2);
  v_l3_amount := round(coalesce(v_amount_usd, 0) * 0.02, 2);
  v_l4_amount := round(coalesce(v_amount_usd, 0) * 0.01, 2);

  -- Tier 1 (Direct): +90 kredit DAN 10% tunai.
  v_tier1 := public.pay_affiliate_tier(
    p_payment_id, p_order_id, v_l1, 90,
    'affiliate_tier1', 'Affiliate Tier 1 (Direct)'
  );
  v_cash_tier1 := public.pay_affiliate_cash_tier(
    p_payment_id, p_order_id, v_l1, v_l1_amount,
    'affiliate_cash_tier1', 'Affiliate cash Tier 1 (10%)'
  );

  -- Tier 2 (Squad): +10 kredit DAN 3%, upline >= 3 referral aktif top-up.
  if v_l2 is not null and coalesce(v_l2_topups, 0) >= 3 then
    v_tier2 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l2, 10,
      'affiliate_tier2', 'Affiliate Tier 2 (Squad)'
    );
    v_cash_tier2 := public.pay_affiliate_cash_tier(
      p_payment_id, p_order_id, v_l2, v_l2_amount,
      'affiliate_cash_tier2', 'Affiliate cash Tier 2 (3%)'
    );
  end if;

  -- Tier 3 (Legion): +5 kredit DAN 2%, >= 10 Tier 1 aktif + >= 5 Tier 2 aktif.
  if v_l3 is not null and coalesce(v_l3_topups, 0) >= 10 then
    select count(*)::integer
      into v_l3_tier2
    from public.profiles t1
    join public.profiles t2 on t2.referred_by = t1.id
    where t1.referred_by = v_l3
      and t2.has_topped_up = true;

    if coalesce(v_l3_tier2, 0) >= 5 then
      v_tier3 := public.pay_affiliate_tier(
        p_payment_id, p_order_id, v_l3, 5,
        'affiliate_tier3', 'Affiliate Tier 3 (Legion)'
      );
      v_cash_tier3 := public.pay_affiliate_cash_tier(
        p_payment_id, p_order_id, v_l3, v_l3_amount,
        'affiliate_cash_tier3', 'Affiliate cash Tier 3 (2%)'
      );
    end if;
  end if;

  -- Tier 4 (Empire): +2 kredit DAN 1%, upline mesti Founding Affiliate.
  if v_l4 is not null and coalesce(v_l4_founding, false) then
    v_tier4 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l4, 2,
      'affiliate_tier4', 'Affiliate Tier 4 (Empire)'
    );
    v_cash_tier4 := public.pay_affiliate_cash_tier(
      p_payment_id, p_order_id, v_l4, v_l4_amount,
      'affiliate_cash_tier4', 'Affiliate cash Tier 4 (1%)'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'payer_id', v_payer,
    'tier1', v_tier1,
    'tier2', v_tier2,
    'tier3', v_tier3,
    'tier4', v_tier4,
    'cash_tier1', v_cash_tier1,
    'cash_tier2', v_cash_tier2,
    'cash_tier3', v_cash_tier3,
    'cash_tier4', v_cash_tier4,
    'cash_amounts', jsonb_build_object(
      'tier1', v_l1_amount,
      'tier2', v_l2_amount,
      'tier3', v_l3_amount,
      'tier4', v_l4_amount
    )
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text)
  from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar affiliate 4-tier: kredit (90/10/5/2) ke core_node dan komisen tunai (10/3/2/1%) ke settlement_vault. Idempotent per (payment_id, kind).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. get_affiliate_stats — jumlahkan semua jenis komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.get_affiliate_stats();

create function public.get_affiliate_stats()
returns table (
  referral_code text,
  referral_earnings integer,
  signups bigint,
  topups integer,
  cash_commission numeric,
  successful_referral_topups integer,
  is_founding_affiliate boolean,
  total_founding_affiliates_claimed integer,
  active_directs integer,
  squad_active integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return query
  select
    p.referral_code::text,
    p.referral_earnings::integer,
    (select count(*) from public.profiles r where r.referred_by = p.id)::bigint,
    p.successful_referral_topups::integer,
    coalesce((
      select sum(l.amount)
      from public.ledger l
      where l.user_id = p.id
        and l.type in (
          'affiliate_cash_commission',
          'affiliate_cash_tier1',
          'affiliate_cash_tier2',
          'affiliate_cash_tier3',
          'affiliate_cash_tier4'
        )
    ), 0)::numeric,
    p.successful_referral_topups::integer,
    p.is_founding_affiliate::boolean,
    coalesce((
      select s.total_founding_affiliates_claimed
      from public.system_stats s
      where s.id = true
    ), 0)::integer,
    p.successful_referral_topups::integer,
    (
      select count(*)::integer
      from public.profiles t1
      join public.profiles t2 on t2.referred_by = t1.id
      where t1.referred_by = p.id
        and t2.has_topped_up = true
    )
  from public.profiles p
  where p.id = v_user;
end;
$$;

revoke all on function public.get_affiliate_stats() from public, anon;
grant execute on function public.get_affiliate_stats() to authenticated;

comment on function public.get_affiliate_stats() is
  'Statistik affiliate pengguna sendiri: kod, kredit, signups, topups, komisen tunai (semua tier), dan status Founding Affiliate.';

notify pgrst, 'reload schema';

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020200000_auto_trade_engine.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 13 — Real Auto-Trade Engine (Binance Spot)
-- Fail: supabase/migrations/20261020200000_auto_trade_engine.sql
--
-- Skop:
--   1. profiles.has_auto_trade_access + subscription_expires_at
--   2. auto_trade_subscriptions        — langganan $19/bulan, idempotent per payment_id
--   3. binance_api_keys                — ciphertext AES-256-GCM sahaja (tiada plaintext)
--   4. auto_trade_security_log         — jejak simpan/revoke kunci (fingerprint sahaja)
--   5. auto_trade_signals / charges    — idempotency + potongan 5 kredit
--   6. auto_trade_positions            — posisi spot, P&L, performance fee 10%
--   7. platform_settlement_vault       — Settlement Vault BlackVant (USD)
--   8. platform_ledger                 — ledger hasil platform (fee 10%)
--   9. RPC untuk worker + status pengguna
--
-- Prinsip keselamatan:
--   • binance_api_keys & platform_* tiada GRANT kepada anon/authenticated.
--     Hanya fungsi SECURITY DEFINER yang di-grant kepada service_role boleh baca/tulis.
--   • Kunci disulitkan di worker (WebCrypto AES-256-GCM). DB tidak pernah melihat
--     API key atau secret dalam bentuk plaintext.
--   • Semua RPC kewangan: lock baris (FOR UPDATE), validasi, ledger, audit.
--   • Potongan kredit 5 setiap signal adalah idempotent melalui UNIQUE signal_id.
--   • Performance fee 10% hanya dikenakan pada P&L bersih > 0 dan direkod sekali
--     sahaja melalui UNIQUE index (position_id, performance_fee).
--
-- Nota operasi:
--   • Reuse ledger.type = 'adjustment' (sudah dibenarkan) untuk potongan/refund
--     kredit. Ini mengelak CHECK constraint ledger.type yang tidak diketahui
--     menyebabkan kegagalan runtime.
--   • platform_settlement_vault adalah BERASINGAN daripada treasury.settlement_vault
--     (yang merupakan dompet tunai pengguna untuk komisen affiliate).
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Prasyarat
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'profiles_missing';
  end if;
  if to_regclass('public.treasury') is null then
    raise exception 'treasury_missing';
  end if;
  if to_regclass('public.ledger') is null then
    raise exception 'ledger_missing';
  end if;
  if to_regprocedure('auth.uid()') is null then
    raise exception 'auth_uid_missing'
      using hint = 'Jalankan migrasi ini pada projek Supabase (auth.uid() diperlukan).';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. profiles — akses auto-trade & tarikh luput langganan
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists has_auto_trade_access boolean not null default false;

alter table public.profiles
  add column if not exists subscription_expires_at timestamptz;

create index if not exists profiles_auto_trade_access_idx
  on public.profiles (has_auto_trade_access, subscription_expires_at);

comment on column public.profiles.has_auto_trade_access is
  'True jika pengguna pernah membeli langganan auto-trade. Semakan runtime mesti juga menyemak subscription_expires_at > now().';
comment on column public.profiles.subscription_expires_at is
  'Tarikh luput langganan auto-trade. NULL = tiada langganan.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Helper: peranan JWT (serasi PostgREST lama & baharu)
--    Tidak di-grant kepada klien; hanya dipanggil dalam fungsi definer.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.request_role()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'role', '')
  );
$$;

revoke all on function public.request_role() from public, anon, authenticated;

comment on function public.request_role() is
  'Peranan JWT semasa (service_role/authenticated/anon) atau NULL dalam SQL Editor.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. auto_trade_subscriptions — sejarah langganan $19/bulan
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  payment_id   text not null unique,
  amount_usd   numeric(12, 2) not null default 19.00,
  period_days  integer not null default 30,
  starts_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  constraint auto_trade_subscriptions_payment_len
    check (char_length(payment_id) between 3 and 160),
  constraint auto_trade_subscriptions_period
    check (period_days between 1 and 366),
  constraint auto_trade_subscriptions_amount
    check (amount_usd >= 0 and amount_usd <= 100000),
  constraint auto_trade_subscriptions_window
    check (expires_at > starts_at)
);

create index if not exists auto_trade_subscriptions_user_idx
  on public.auto_trade_subscriptions (user_id, expires_at desc);

comment on table public.auto_trade_subscriptions is
  'Langganan auto-trade $19/bulan. payment_id UNIQUE menjadikan webhook berulang idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. binance_api_keys — ciphertext sahaja
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.binance_api_keys (
  user_id              uuid primary key references public.profiles(id) on delete cascade,
  ciphertext           text,
  iv                   text,
  key_version          integer not null default 1,
  key_hint             text not null,
  api_key_fingerprint  text not null,
  permissions          jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  last_used_at         timestamptz,
  revoked_at           timestamptz,
  constraint binance_api_keys_version check (key_version between 1 and 999),
  constraint binance_api_keys_hint check (char_length(key_hint) between 2 and 8),
  constraint binance_api_keys_fp check (api_key_fingerprint ~ '^[a-f0-9]{16,64}$'),
  constraint binance_api_keys_ciphertext_len
    check (ciphertext is null or char_length(ciphertext) between 16 and 16384),
  constraint binance_api_keys_iv_len
    check (iv is null or char_length(iv) between 8 and 64),
  constraint binance_api_keys_payload_present
    check (revoked_at is not null or (ciphertext is not null and iv is not null))
);

comment on table public.binance_api_keys is
  'Kunci Binance disulitkan AES-256-GCM di worker. ciphertext = base64(iv || ciphertext || tag) output WebCrypto. Tiada plaintext.';
comment on column public.binance_api_keys.api_key_fingerprint is
  'SHA-256(apiKey) hex, 16–64 aksara. Untuk audit; tidak boleh digunakan untuk memulihkan kunci.';

create table if not exists public.auto_trade_security_log (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,
  fingerprint text,
  metadata    jsonb not null default '{}'::jsonb,
  constraint auto_trade_security_log_action
    check (action in ('key_saved', 'key_revoked', 'key_used', 'key_rejected')),
  constraint auto_trade_security_log_action_len
    check (char_length(action) between 3 and 64)
);

create index if not exists auto_trade_security_log_user_idx
  on public.auto_trade_security_log (user_id, occurred_at desc);

comment on table public.auto_trade_security_log is
  'Jejak keselamatan kunci Binance. Hanya fingerprint; tiada kunci/secret.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. auto_trade_signals + auto_trade_charges — idempotency signal & kredit
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_signals (
  id              uuid primary key default gen_random_uuid(),
  signal_id       text not null unique,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  source          text not null,
  action          text not null,
  symbol          text not null,
  status          text not null default 'received',
  credits_charged integer not null default 0,
  error_code      text,
  payload         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint auto_trade_signals_id_len
    check (char_length(signal_id) between 8 and 128),
  constraint auto_trade_signals_source
    check (source in ('radar', 'alpha_vault')),
  constraint auto_trade_signals_action
    check (action in ('BUY', 'SELL')),
  constraint auto_trade_signals_symbol
    check (symbol ~ '^[A-Z0-9]{5,20}$'),
  constraint auto_trade_signals_status
    check (status in ('received', 'charged', 'executed', 'failed', 'refunded')),
  constraint auto_trade_signals_credits
    check (credits_charged >= 0),
  constraint auto_trade_signals_error_len
    check (error_code is null or char_length(error_code) <= 64)
);

create index if not exists auto_trade_signals_user_idx
  on public.auto_trade_signals (user_id, created_at desc);

create table if not exists public.auto_trade_charges (
  id              uuid primary key default gen_random_uuid(),
  signal_id       text not null unique references public.auto_trade_signals(signal_id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  credits         integer not null default 5,
  balance_before  numeric(20, 8) not null,
  balance_after   numeric(20, 8) not null,
  refunded_at     timestamptz,
  refund_reason   text,
  created_at      timestamptz not null default now(),
  constraint auto_trade_charges_credits check (credits > 0),
  constraint auto_trade_charges_reason_len
    check (refund_reason is null or char_length(refund_reason) <= 160)
);

create index if not exists auto_trade_charges_user_idx
  on public.auto_trade_charges (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. auto_trade_positions — posisi spot sebenar
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_positions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  signal_id            text not null unique,
  symbol               text not null,
  side                 text not null default 'BUY',
  status               text not null default 'open',
  allocated_credits    integer not null default 0,
  entry_price          numeric(28, 12) not null,
  quantity             numeric(28, 12) not null,
  entry_fee_usd        numeric(20, 8) not null default 0,
  exit_price           numeric(28, 12),
  exit_fee_usd         numeric(20, 8) not null default 0,
  gross_pnl_usd        numeric(20, 8),
  net_pnl_usd          numeric(20, 8),
  performance_fee_usd  numeric(20, 8) not null default 0,
  fee_rate             numeric(6, 4) not null default 0.1000,
  fee_incomplete       boolean not null default false,
  exchange_order_id    text,
  exit_order_id        text,
  close_reason         text,
  opened_at            timestamptz not null default now(),
  closed_at            timestamptz,
  updated_at           timestamptz not null default now(),
  constraint auto_trade_positions_side check (side in ('BUY', 'SELL')),
  constraint auto_trade_positions_status check (status in ('open', 'closed')),
  constraint auto_trade_positions_symbol check (symbol ~ '^[A-Z0-9]{5,20}$'),
  constraint auto_trade_positions_allocated check (allocated_credits >= 0),
  constraint auto_trade_positions_entry check (entry_price > 0),
  constraint auto_trade_positions_qty check (quantity > 0),
  constraint auto_trade_positions_fees
    check (entry_fee_usd >= 0 and exit_fee_usd >= 0),
  constraint auto_trade_positions_fee_rate
    check (fee_rate >= 0 and fee_rate <= 1),
  constraint auto_trade_positions_fee
    check (performance_fee_usd >= 0),
  constraint auto_trade_positions_close_reason
    check (close_reason is null or close_reason in
      ('user_stop', 'ai_take_profit', 'ai_signal', 'risk_stop')),
  constraint auto_trade_positions_closed_fields
    check (status = 'open' or (exit_price is not null and closed_at is not null))
);

alter table public.auto_trade_positions
  add column if not exists fee_incomplete boolean not null default false;

create unique index if not exists auto_trade_positions_one_open_per_symbol
  on public.auto_trade_positions (user_id, symbol)
  where status = 'open';

create index if not exists auto_trade_positions_user_idx
  on public.auto_trade_positions (user_id, opened_at desc);

comment on table public.auto_trade_positions is
  'Posisi spot Binance. Satu posisi terbuka per (user_id, symbol). P&L dikira dalam USD.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Settlement Vault BlackVant + platform ledger
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.platform_settlement_vault (
  id          text primary key default 'blackvant',
  balance_usd numeric(20, 8) not null default 0,
  updated_at  timestamptz not null default now(),
  constraint platform_settlement_vault_id check (id = 'blackvant'),
  constraint platform_settlement_vault_balance check (balance_usd >= 0)
);

insert into public.platform_settlement_vault (id)
values ('blackvant')
on conflict (id) do nothing;

create table if not exists public.platform_ledger (
  id          uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  entry_type  text not null,
  user_id     uuid references public.profiles(id) on delete set null,
  position_id uuid references public.auto_trade_positions(id) on delete set null,
  amount_usd  numeric(20, 8) not null,
  description text,
  constraint platform_ledger_type
    check (entry_type in ('performance_fee', 'adjustment')),
  constraint platform_ledger_amount check (amount_usd > 0),
  constraint platform_ledger_description_len
    check (description is null or char_length(description) <= 300)
);

-- Satu performance fee SAHAJA setiap posisi — pertahanan terakhir terhadap double-charge.
create unique index if not exists platform_ledger_one_fee_per_position
  on public.platform_ledger (position_id)
  where entry_type = 'performance_fee' and position_id is not null;

comment on table public.platform_settlement_vault is
  'Settlement Vault BlackVant (hasil platform). BERASINGAN daripada treasury.settlement_vault pengguna.';
comment on table public.platform_ledger is
  'Ledger hasil platform. performance_fee 10% daripada P&L bersih positif.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. RLS & GRANT
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.auto_trade_subscriptions enable row level security;
alter table public.auto_trade_signals enable row level security;
alter table public.auto_trade_charges enable row level security;
alter table public.auto_trade_positions enable row level security;
alter table public.binance_api_keys enable row level security;
alter table public.auto_trade_security_log enable row level security;
alter table public.platform_settlement_vault enable row level security;
alter table public.platform_ledger enable row level security;

revoke all on table public.auto_trade_subscriptions from anon, authenticated;
revoke all on table public.auto_trade_signals from anon, authenticated;
revoke all on table public.auto_trade_charges from anon, authenticated;
revoke all on table public.auto_trade_positions from anon, authenticated;
revoke all on table public.binance_api_keys from anon, authenticated;
revoke all on table public.auto_trade_security_log from anon, authenticated;
revoke all on table public.platform_settlement_vault from anon, authenticated;
revoke all on table public.platform_ledger from anon, authenticated;

grant select on table public.auto_trade_subscriptions to authenticated;
grant select on table public.auto_trade_signals to authenticated;
grant select on table public.auto_trade_charges to authenticated;
grant select on table public.auto_trade_positions to authenticated;

drop policy if exists auto_trade_subscriptions_select_own on public.auto_trade_subscriptions;
create policy auto_trade_subscriptions_select_own
  on public.auto_trade_subscriptions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_signals_select_own on public.auto_trade_signals;
create policy auto_trade_signals_select_own
  on public.auto_trade_signals for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_charges_select_own on public.auto_trade_charges;
create policy auto_trade_charges_select_own
  on public.auto_trade_charges for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_positions_select_own on public.auto_trade_positions;
create policy auto_trade_positions_select_own
  on public.auto_trade_positions for select to authenticated
  using (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- 9a. RPC: aktifkan langganan (service_role / SQL Editor sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.activate_auto_trade_subscription(
  p_user_id   uuid,
  p_payment_id text,
  p_days      integer default 30,
  p_amount_usd numeric default 19.00,
  p_metadata  jsonb default '{}'::jsonb
)
returns table (
  out_user_id     uuid,
  out_payment_id  text,
  out_expires_at  timestamptz,
  out_activated   boolean,
  out_amount_usd  numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role      text := public.request_role();
  v_payment   text := btrim(coalesce(p_payment_id, ''));
  v_days      integer := coalesce(p_days, 30);
  v_amount    numeric := coalesce(p_amount_usd, 19.00);
  v_profile   public.profiles%rowtype;
  v_existing  public.auto_trade_subscriptions%rowtype;
  v_base      timestamptz;
  v_expires   timestamptz;
begin
  -- JWT pengguna biasa TIDAK boleh mengaktifkan langganan sendiri.
  if v_role is not null and v_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if char_length(v_payment) < 3 or char_length(v_payment) > 160 then
    raise exception 'invalid_payment_id' using errcode = '22023';
  end if;

  if v_days < 1 or v_days > 366 then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  if v_amount < 0 or v_amount > 100000 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  select * into v_existing
  from public.auto_trade_subscriptions s
  where s.payment_id = v_payment;

  if found then
    return query
      select v_existing.user_id, v_existing.payment_id, v_existing.expires_at,
             false, v_existing.amount_usd;
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Sambung dari tarikh luput sedia ada jika masih aktif; jika tidak, dari now().
  v_base := greatest(now(), coalesce(v_profile.subscription_expires_at, now()));
  v_expires := v_base + make_interval(days => v_days);

  update public.profiles p
     set has_auto_trade_access = true,
         subscription_expires_at = v_expires
   where p.id = p_user_id;

  insert into public.auto_trade_subscriptions (
    user_id, payment_id, amount_usd, period_days, starts_at, expires_at, metadata
  ) values (
    p_user_id, v_payment, v_amount, v_days, now(), v_expires, coalesce(p_metadata, '{}'::jsonb)
  );

  return query
    select p_user_id, v_payment, v_expires, true, v_amount;

exception
  when unique_violation then
    -- Dua webhook serentak untuk payment_id yang sama: pulangkan yang sedia ada.
    select * into v_existing
    from public.auto_trade_subscriptions s
    where s.payment_id = v_payment;

    if found then
      return query
        select v_existing.user_id, v_existing.payment_id, v_existing.expires_at,
               false, v_existing.amount_usd;
      return;
    end if;
    raise;
end $$;

revoke all on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb)
  to service_role;

comment on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb) is
  'Aktif/sambung langganan auto-trade. Idempotent per payment_id. service_role sahaja.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9b. RPC: potong 5 kredit Alpha Vault untuk satu signal (idempotent)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_charge_signal(
  p_user_id   uuid,
  p_signal_id text,
  p_source    text,
  p_action    text,
  p_symbol    text,
  p_payload   jsonb default '{}'::jsonb
)
returns table (
  out_signal_id        text,
  out_credits          integer,
  out_balance_before   numeric,
  out_balance_after    numeric,
  out_already_charged  boolean,
  out_status           text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_credits constant integer := 5;
  v_role      text := public.request_role();
  v_signal    text := btrim(coalesce(p_signal_id, ''));
  v_profile   public.profiles%rowtype;
  v_treasury  public.treasury%rowtype;
  v_charge    public.auto_trade_charges%rowtype;
  v_before    numeric;
  v_after     numeric;
  v_status    text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if v_signal !~ '^[A-Za-z0-9:_-]{8,128}$' then
    raise exception 'invalid_signal_id' using errcode = '22023';
  end if;

  if p_source is null or p_source not in ('radar', 'alpha_vault') then
    raise exception 'invalid_source' using errcode = '22023';
  end if;

  if p_action is null or p_action not in ('BUY', 'SELL') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;

  if p_symbol is null or p_symbol !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'invalid_symbol' using errcode = '22023';
  end if;

  -- Idempotency: signal yang sama tidak boleh dicaj dua kali.
  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = v_signal
  for update;

  if found then
    if v_charge.user_id <> p_user_id then
      raise exception 'signal_owner_mismatch'
        using errcode = '42501',
              hint = 'signal_id ini milik pengguna lain.';
    end if;

    if v_charge.refunded_at is not null then
      raise exception 'signal_already_refunded'
        using errcode = '22023',
              hint = 'Gunakan signal_id baharu untuk percubaan seterusnya.';
    end if;

    select s.status into v_status
    from public.auto_trade_signals s
    where s.signal_id = v_signal;

    -- Pulangkan baki SEMASA, bukan baki lama daripada caj asal.
    select t.alpha_vault into v_after
    from public.treasury t
    where t.user_id = p_user_id;

    return query
      select v_signal, v_charge.credits, v_charge.balance_before,
             coalesce(v_after, v_charge.balance_after), true, coalesce(v_status, 'charged');
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if not coalesce(v_profile.has_auto_trade_access, false)
     or v_profile.subscription_expires_at is null
     or v_profile.subscription_expires_at <= now() then
    raise exception 'auto_trade_access_required'
      using errcode = '42501',
            hint = 'Langganan auto-trade $19/bulan diperlukan.';
  end if;

  insert into public.treasury (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury
  from public.treasury t
  where t.user_id = p_user_id
  for update;

  v_before := v_treasury.alpha_vault;

  if v_before < c_credits then
    raise exception 'insufficient_alpha_vault'
      using errcode = 'P0001',
            hint = 'Baki Alpha Vault tidak mencukupi untuk kos API 5 kredit.';
  end if;

  v_after := v_before - c_credits;

  update public.treasury t
     set alpha_vault = v_after,
         updated_at = now()
   where t.user_id = p_user_id;

  insert into public.auto_trade_signals (
    signal_id, user_id, source, action, symbol, status, credits_charged, payload
  ) values (
    v_signal, p_user_id, p_source, p_action, p_symbol, 'charged', c_credits,
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (signal_id) do update
     set status = 'charged',
         credits_charged = excluded.credits_charged,
         error_code = null,
         payload = excluded.payload,
         updated_at = now();

  insert into public.auto_trade_charges (
    signal_id, user_id, credits, balance_before, balance_after
  ) values (
    v_signal, p_user_id, c_credits, v_before, v_after
  );

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    p_user_id, 'alpha_vault', -c_credits, 'adjustment',
    left('Auto-trade API fee · ' || v_signal, 300)
  );

  return query
    select v_signal, c_credits, v_before, v_after, false, 'charged';
end $$;

revoke all on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb)
  to service_role;

comment on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb) is
  'Potong tepat 5 kredit Alpha Vault untuk satu signal. service_role sahaja; idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9c. RPC: refund 5 kredit jika Binance menolak (idempotent)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_refund_signal(
  p_signal_id text,
  p_reason    text default 'exchange_rejected'
)
returns table (
  out_refunded      boolean,
  out_credits       integer,
  out_balance_after numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role     text := public.request_role();
  v_signal   text := btrim(coalesce(p_signal_id, ''));
  v_reason   text := left(btrim(coalesce(p_reason, 'exchange_rejected')), 160);
  v_charge   public.auto_trade_charges%rowtype;
  v_treasury public.treasury%rowtype;
  v_after    numeric;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = v_signal
  for update;

  if not found then
    return query select false, 0, null::numeric;
    return;
  end if;

  if v_charge.refunded_at is not null then
    select t.alpha_vault into v_after
    from public.treasury t
    where t.user_id = v_charge.user_id;

    return query select false, v_charge.credits, v_after;
    return;
  end if;

  -- Jangan refund jika posisi sudah dibuka (order mungkin sudah dihantar).
  if exists (
    select 1 from public.auto_trade_positions p where p.signal_id = v_signal
  ) then
    raise exception 'position_already_opened'
      using errcode = '22023',
            hint = 'Refund tidak dibenarkan selepas posisi dibuka.';
  end if;

  select * into v_treasury
  from public.treasury t
  where t.user_id = v_charge.user_id
  for update;

  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  v_after := v_treasury.alpha_vault + v_charge.credits;

  update public.treasury t
     set alpha_vault = v_after,
         updated_at = now()
   where t.user_id = v_charge.user_id;

  update public.auto_trade_charges c
     set refunded_at = now(),
         refund_reason = v_reason
   where c.id = v_charge.id;

  update public.auto_trade_signals s
     set status = 'refunded',
         error_code = left(v_reason, 64),
         updated_at = now()
   where s.signal_id = v_signal
     and s.status in ('received', 'charged', 'failed');

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_charge.user_id, 'alpha_vault', v_charge.credits, 'adjustment',
    left('Auto-trade API refund · ' || v_signal, 300)
  );

  return query select true, v_charge.credits, v_after;
end $$;

revoke all on function public.auto_trade_refund_signal(text, text)
  from public, anon, authenticated;
grant execute on function public.auto_trade_refund_signal(text, text)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9d. Helper: tolak NULL/NaN/<=0 untuk harga & kuantiti
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_invalid_positive(p_value numeric)
returns boolean
language sql
immutable
as $$
  select p_value is null
      or p_value = 'NaN'::numeric
      or p_value <= 0;
$$;

revoke all on function public.auto_trade_invalid_positive(numeric)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9e. RPC: rekod posisi dibuka (selepas Binance MARKET fill)
-- ─────────────────────────────────────────────────────────────────────────────
-- Drop signature lama jika migrasi dijalankan semula selepas argumen berubah.
drop function if exists public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text);

create or replace function public.auto_trade_open_position(
  p_user_id          uuid,
  p_signal_id        text,
  p_symbol           text,
  p_entry_price      numeric,
  p_quantity         numeric,
  p_allocated_credits integer default 0,
  p_entry_fee_usd    numeric default 0,
  p_exchange_order_id text default null,
  p_fee_incomplete   boolean default false
)
returns table (
  out_position_id uuid,
  out_status      text,
  out_already_open boolean,
  out_opened_at   timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role     text := public.request_role();
  v_charge   public.auto_trade_charges%rowtype;
  v_position public.auto_trade_positions%rowtype;
  v_id       uuid;
  v_opened   timestamptz;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if p_symbol is null or p_symbol !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'invalid_symbol' using errcode = '22023';
  end if;

  if auto_trade_invalid_positive(p_entry_price) or auto_trade_invalid_positive(p_quantity) then
    raise exception 'invalid_price_or_quantity' using errcode = '22023';
  end if;

  if p_entry_fee_usd is null or p_entry_fee_usd < 0 or p_entry_fee_usd = 'NaN'::numeric then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;

  if coalesce(p_allocated_credits, 0) < 0 then
    raise exception 'invalid_allocated_credits' using errcode = '22023';
  end if;

  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = p_signal_id
  for update;

  if not found then
    raise exception 'signal_not_charged' using errcode = '22023';
  end if;

  if v_charge.user_id <> p_user_id then
    raise exception 'signal_owner_mismatch'
      using errcode = '42501',
            hint = 'signal_id ini milik pengguna lain.';
  end if;

  if v_charge.refunded_at is not null then
    raise exception 'signal_already_refunded' using errcode = '22023';
  end if;

  select * into v_position
  from public.auto_trade_positions p
  where p.signal_id = p_signal_id;

  if found then
    return query select v_position.id, v_position.status, true, v_position.opened_at;
    return;
  end if;

  if exists (
    select 1 from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.symbol = p_symbol
      and p.status = 'open'
  ) then
    raise exception 'position_already_open'
      using errcode = '23505',
            hint = 'Tutup posisi sedia ada untuk simbol ini dahulu.';
  end if;

  insert into public.auto_trade_positions (
    user_id, signal_id, symbol, side, status, allocated_credits,
    entry_price, quantity, entry_fee_usd, exchange_order_id, fee_incomplete
  ) values (
    p_user_id, p_signal_id, p_symbol, 'BUY', 'open', coalesce(p_allocated_credits, 0),
    p_entry_price, p_quantity, p_entry_fee_usd, p_exchange_order_id, coalesce(p_fee_incomplete, false)
  )
  returning id, opened_at into v_id, v_opened;

  update public.auto_trade_signals s
     set status = 'executed',
         error_code = null,
         updated_at = now()
   where s.signal_id = p_signal_id;

  return query select v_id, 'open', false, v_opened;

exception
  when unique_violation then
    select * into v_position
    from public.auto_trade_positions p
    where p.signal_id = p_signal_id;

    if found then
      return query select v_position.id, v_position.status, true, v_position.opened_at;
      return;
    end if;
    raise;
end $$;

revoke all on function public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text, boolean)
  from public, anon, authenticated;
grant execute on function public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text, boolean)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9f. RPC: tutup posisi + kira P&L + performance fee 10%
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.auto_trade_close_position(uuid, uuid, numeric, text, numeric);

create or replace function public.auto_trade_close_position(
  p_user_id      uuid,
  p_position_id  uuid,
  p_exit_price   numeric,
  p_close_reason text,
  p_exit_fee_usd numeric default 0,
  p_exit_fee_incomplete boolean default false
)
returns table (
  out_position_id        uuid,
  out_status             text,
  out_gross_pnl_usd      numeric,
  out_net_pnl_usd        numeric,
  out_performance_fee_usd numeric,
  out_platform_balance_usd numeric,
  out_already_closed     boolean,
  out_closed_at          timestamptz,
  out_fee_incomplete     boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role      text := public.request_role();
  v_pos       public.auto_trade_positions%rowtype;
  v_gross     numeric(20, 8);
  v_net       numeric(20, 8);
  v_fee       numeric(20, 8);
  v_balance   numeric(20, 8);
  v_closed_at timestamptz;
  v_incomplete boolean;
begin
  -- HANYA worker (service_role) boleh menutup posisi. Klien tidak boleh
  -- menghantar harga exit sendiri; worker mendapat harga fill MARKET Binance
  -- dan menyemak pemilikan posisi sebelum memanggil RPC ini.
  if v_role is not null and v_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_close_reason is null or p_close_reason not in ('user_stop', 'ai_take_profit', 'ai_signal', 'risk_stop') then
    raise exception 'invalid_close_reason' using errcode = '22023';
  end if;

  if auto_trade_invalid_positive(p_exit_price) then
    raise exception 'invalid_exit_price' using errcode = '22023';
  end if;

  if p_exit_fee_usd is null or p_exit_fee_usd < 0 or p_exit_fee_usd = 'NaN'::numeric then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;

  select * into v_pos
  from public.auto_trade_positions p
  where p.id = p_position_id
    and p.user_id = p_user_id
  for update;

  if not found then
    raise exception 'position_not_found' using errcode = 'P0002';
  end if;

  select v.balance_usd into v_balance
  from public.platform_settlement_vault v
  where v.id = 'blackvant';

  if v_pos.status = 'closed' then
    return query
      select v_pos.id, v_pos.status, v_pos.gross_pnl_usd, v_pos.net_pnl_usd,
             v_pos.performance_fee_usd, coalesce(v_balance, 0),
             true, v_pos.closed_at, v_pos.fee_incomplete;
    return;
  end if;

  v_incomplete := coalesce(v_pos.fee_incomplete, false) or coalesce(p_exit_fee_incomplete, false);

  -- P&L kasar dalam USD.
  if v_pos.side = 'BUY' then
    v_gross := (p_exit_price - v_pos.entry_price) * v_pos.quantity;
  else
    v_gross := (v_pos.entry_price - p_exit_price) * v_pos.quantity;
  end if;

  v_gross := round(v_gross, 8);
  v_net   := round(v_gross - v_pos.entry_fee_usd - p_exit_fee_usd, 8);

  -- 10% hanya atas keuntungan BERSIH positif DAN fee lengkap.
  -- Jika ada komisen yang tidak dapat ditukar kepada USD, jangan anggar —
  -- fee = 0 dan posisi ditanda fee_incomplete untuk audit.
  if v_net > 0 and not v_incomplete then
    v_fee := round(v_net * v_pos.fee_rate, 8);
    v_fee := least(v_fee, v_net);
  else
    v_fee := 0;
  end if;

  v_closed_at := now();

  update public.auto_trade_positions p
     set status = 'closed',
         exit_price = p_exit_price,
         exit_fee_usd = p_exit_fee_usd,
         gross_pnl_usd = v_gross,
         net_pnl_usd = v_net,
         performance_fee_usd = v_fee,
         fee_incomplete = v_incomplete,
         close_reason = p_close_reason,
         closed_at = v_closed_at,
         updated_at = now()
   where p.id = v_pos.id;

  if v_fee > 0 then
    insert into public.platform_settlement_vault (id, balance_usd)
    values ('blackvant', 0)
    on conflict (id) do nothing;

    update public.platform_settlement_vault v
       set balance_usd = v.balance_usd + v_fee,
           updated_at = now()
     where v.id = 'blackvant'
     returning v.balance_usd into v_balance;

    insert into public.platform_ledger (
      entry_type, user_id, position_id, amount_usd, description
    ) values (
      'performance_fee', p_user_id, v_pos.id, v_fee,
      left('Auto-trade performance fee 10% · ' || v_pos.symbol || ' · ' || v_pos.signal_id, 300)
    );
  else
    select v.balance_usd into v_balance
    from public.platform_settlement_vault v
    where v.id = 'blackvant';
  end if;

  return query
    select v_pos.id, 'closed', v_gross, v_net, v_fee, coalesce(v_balance, 0),
           false, v_closed_at, v_incomplete;
end $$;

revoke all on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  from public, anon, authenticated;
grant execute on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  to service_role;

comment on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean) is
  'Worker sahaja: tutup posisi dengan harga fill Binance; P&L bersih = (exit-entry)*qty - fees; fee 10% jika untung ke platform_settlement_vault. Idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9f. RPC: tandakan signal gagal (tanpa mendedahkan teks Binance)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_fail_signal(
  p_signal_id text,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_code text := left(regexp_replace(coalesce(p_error_code, 'unknown'), '[^a-zA-Z0-9_:.-]', '', 'g'), 64);
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.auto_trade_signals s
     set status = 'failed',
         error_code = v_code,
         updated_at = now()
   where s.signal_id = p_signal_id
     and s.status in ('received', 'charged');

  return found;
end $$;

revoke all on function public.auto_trade_fail_signal(text, text)
  from public, anon, authenticated;
grant execute on function public.auto_trade_fail_signal(text, text)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9g. RPC: status auto-trade untuk UI (tiada rahsia)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.get_auto_trade_status()
returns table (
  out_has_access            boolean,
  out_subscription_expires_at timestamptz,
  out_key_connected         boolean,
  out_key_hint              text,
  out_key_fingerprint       text,
  out_key_permissions       jsonb,
  out_alpha_vault           numeric,
  out_credits_per_signal    integer,
  out_open_positions        integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_key public.binance_api_keys%rowtype;
  v_alpha numeric := 0;
  v_open integer := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  select * into v_key from public.binance_api_keys k where k.user_id = v_uid;

  select coalesce(t.alpha_vault, 0) into v_alpha
  from public.treasury t
  where t.user_id = v_uid;

  select count(*)::integer into v_open
  from public.auto_trade_positions p
  where p.user_id = v_uid and p.status = 'open';

  return query
    select
      coalesce(v_profile.has_auto_trade_access, false)
        and v_profile.subscription_expires_at is not null
        and v_profile.subscription_expires_at > now(),
      v_profile.subscription_expires_at,
      v_key.user_id is not null and v_key.revoked_at is null,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.key_hint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.api_key_fingerprint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.permissions else null end,
      coalesce(v_alpha, 0),
      5,
      coalesce(v_open, 0);
end $$;

revoke all on function public.get_auto_trade_status() from public, anon;
grant execute on function public.get_auto_trade_status() to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9h. RPC pengurusan kunci Binance (service_role sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.save_binance_api_key(
  p_user_id     uuid,
  p_ciphertext  text,
  p_iv          text,
  p_key_version integer,
  p_key_hint    text,
  p_fingerprint text,
  p_permissions jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  insert into public.binance_api_keys (
    user_id, ciphertext, iv, key_version, key_hint,
    api_key_fingerprint, permissions, created_at, updated_at, revoked_at
  ) values (
    p_user_id, p_ciphertext, p_iv, coalesce(p_key_version, 1), p_key_hint,
    p_fingerprint, coalesce(p_permissions, '{}'::jsonb), now(), now(), null
  )
  on conflict (user_id) do update
     set ciphertext = excluded.ciphertext,
         iv = excluded.iv,
         key_version = excluded.key_version,
         key_hint = excluded.key_hint,
         api_key_fingerprint = excluded.api_key_fingerprint,
         permissions = excluded.permissions,
         updated_at = now(),
         revoked_at = null;

  insert into public.auto_trade_security_log (user_id, action, fingerprint, metadata)
  values (p_user_id, 'key_saved', p_fingerprint, jsonb_build_object('key_version', coalesce(p_key_version, 1)));

  return true;
end $$;

revoke all on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  to service_role;

create or replace function public.revoke_binance_api_key(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_fp   text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.binance_api_keys k
     set ciphertext = null,
         iv = null,
         revoked_at = now(),
         updated_at = now()
   where k.user_id = p_user_id
     and k.revoked_at is null
  returning k.api_key_fingerprint into v_fp;

  if not found then
    return false;
  end if;

  insert into public.auto_trade_security_log (user_id, action, fingerprint)
  values (p_user_id, 'key_revoked', v_fp);

  return true;
end $$;

revoke all on function public.revoke_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.revoke_binance_api_key(uuid) to service_role;

create or replace function public.get_binance_api_key(p_user_id uuid)
returns table (
  out_ciphertext  text,
  out_iv          text,
  out_key_version integer,
  out_key_hint    text,
  out_fingerprint text,
  out_permissions jsonb,
  out_revoked_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select k.ciphertext, k.iv, k.key_version, k.key_hint,
           k.api_key_fingerprint, k.permissions, k.revoked_at
    from public.binance_api_keys k
    where k.user_id = p_user_id;
end $$;

revoke all on function public.get_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.get_binance_api_key(uuid) to service_role;

create or replace function public.touch_binance_api_key(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_fp   text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.binance_api_keys k
     set last_used_at = now()
   where k.user_id = p_user_id
     and k.revoked_at is null
  returning k.api_key_fingerprint into v_fp;

  if found then
    insert into public.auto_trade_security_log (user_id, action, fingerprint)
    values (p_user_id, 'key_used', v_fp);
  end if;
end $$;

revoke all on function public.touch_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.touch_binance_api_key(uuid) to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9i. RPC baca posisi (service_role sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.get_open_position(
  p_user_id uuid,
  p_symbol  text
)
returns table (
  out_id               uuid,
  out_user_id          uuid,
  out_signal_id        text,
  out_symbol           text,
  out_side             text,
  out_status           text,
  out_allocated_credits integer,
  out_entry_price      numeric,
  out_quantity         numeric,
  out_entry_fee_usd    numeric,
  out_opened_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.user_id, p.signal_id, p.symbol, p.side, p.status,
           p.allocated_credits, p.entry_price, p.quantity, p.entry_fee_usd, p.opened_at
    from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.symbol = p_symbol
      and p.status = 'open'
    limit 1;
end $$;

revoke all on function public.get_open_position(uuid, text) from public, anon, authenticated;
grant execute on function public.get_open_position(uuid, text) to service_role;

drop function if exists public.get_position(uuid);

create or replace function public.get_position(p_position_id uuid)
returns table (
  out_id               uuid,
  out_user_id          uuid,
  out_signal_id        text,
  out_symbol           text,
  out_side             text,
  out_status           text,
  out_allocated_credits integer,
  out_entry_price      numeric,
  out_quantity         numeric,
  out_entry_fee_usd    numeric,
  out_opened_at        timestamptz,
  out_closed_at        timestamptz,
  out_gross_pnl_usd    numeric,
  out_net_pnl_usd      numeric,
  out_performance_fee_usd numeric,
  out_fee_incomplete   boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.user_id, p.signal_id, p.symbol, p.side, p.status,
           p.allocated_credits, p.entry_price, p.quantity, p.entry_fee_usd,
           p.opened_at, p.closed_at, p.gross_pnl_usd, p.net_pnl_usd,
           p.performance_fee_usd, p.fee_incomplete
    from public.auto_trade_positions p
    where p.id = p_position_id;
end $$;

revoke all on function public.get_position(uuid) from public, anon, authenticated;
grant execute on function public.get_position(uuid) to service_role;

create or replace function public.list_open_positions(p_user_id uuid)
returns table (
  out_id           uuid,
  out_symbol       text,
  out_quantity     numeric,
  out_entry_price  numeric,
  out_opened_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.symbol, p.quantity, p.entry_price, p.opened_at
    from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.status = 'open'
    order by p.opened_at asc;
end $$;

revoke all on function public.list_open_positions(uuid) from public, anon, authenticated;
grant execute on function public.list_open_positions(uuid) to service_role;

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- 1) Kolum profil
-- select has_auto_trade_access, subscription_expires_at from public.profiles limit 5;
-- 2) Tiada plaintext kunci: ciphertext sepatutnya base64, bukan 64 aksara alnum.
-- select user_id, key_hint, api_key_fingerprint, length(ciphertext) from public.binance_api_keys;
-- 3) Settlement Vault
-- select * from public.platform_settlement_vault;
-- 4) Grant kunci (mesti tiada anon/authenticated)
-- select grantee, privilege_type from information_schema.role_table_grants
--  where table_schema='public' and table_name in ('binance_api_keys','platform_settlement_vault');


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020210000_vant_reserve_usd.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Phase 14 — VANT Reserve sebagai dompet USD + Dodo Payments reconciliation
--
-- Model akaun:
--   * vant_reserve  : USD (numeric 20,2). Ini dompet tunai pengguna.
--   * core_node     : kredit integer (tidak berubah).
--   * alpha_vault   : kredit integer (tidak berubah).
--   * settlement_vault: USD (tidak berubah).
--
-- Kadar tetap: $1.00 = 50 kredit.
--
-- Pindahan:
--   * vant_reserve -> core_node  : input USD, minimum $5.00 (250 kredit).
--   * vant_reserve -> alpha_vault: input USD, minimum $10.00 (500 kredit).
--   * alpha_vault -> vant_reserve: input kredit, ditukar pada 50 kredit = $1.00.
--
-- Top-up:
--   * NOWPayments: tambah amount_usd (harga pakej sebelum tax/fee) ke vant_reserve.
--   * Dodo: tambah subtotal sebelum tax/fee ke vant_reserve melalui dodo_topup().
--
-- Migration ini idempotent dan boleh dijalankan semula.

begin;

-- 1. VANT Reserve: integer credits -> USD numeric.
alter table public.treasury
  alter column vant_reserve type numeric(20,2)
  using vant_reserve::numeric(20,2);

alter table public.treasury
  alter column vant_reserve set default 0;

comment on column public.treasury.vant_reserve is
  'Dompet tunai VANT Reserve dalam USD. Kadar tukaran ke kredit: $1 = 50 kredit.';

-- 2. Jadual pembayaran Dodo (idempotency + jejak tax/fee).
create table if not exists public.dodo_payments (
  payment_id   text primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  amount_usd   numeric(20,2) not null check (amount_usd >= 2),
  total_usd    numeric(20,2) not null,
  tax_usd      numeric(20,2) not null default 0,
  currency     text not null default 'USD',
  status       text not null default 'succeeded',
  raw          jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists dodo_payments_user_created_idx
  on public.dodo_payments (user_id, created_at desc);

alter table public.dodo_payments enable row level security;

revoke all on public.dodo_payments from public, anon, authenticated;
grant all on public.dodo_payments to service_role;

-- 3. NOWPayments: kredit USD (bukan kredit) ke VANT Reserve.
create or replace function public.credit_topup(
  p_payment_id text,
  p_order_id text,
  p_status text,
  p_raw jsonb
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_intent public.payment_intents;
  v_count integer := 0;
begin
  if p_payment_id is null or p_payment_id = '' then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  select * into v_intent from public.payment_intents where order_id = p_order_id;
  if not found then
    raise exception 'unknown_order' using errcode = 'P0002';
  end if;

  if v_intent.amount_usd is null or v_intent.amount_usd < 2 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  insert into public.payments (payment_id, order_id, user_id, credits, amount_usd, status, raw)
  values (p_payment_id, p_order_id, v_intent.user_id, v_intent.credits, v_intent.amount_usd, p_status, p_raw)
  on conflict (payment_id) do nothing;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    return false; -- sudah diproses (idempotent)
  end if;

  insert into public.treasury (user_id) values (v_intent.user_id)
  on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + v_intent.amount_usd,
        updated_at = now()
    where user_id = v_intent.user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_intent.user_id,
    'vant_reserve',
    v_intent.amount_usd,
    'topup',
    'NOWPayments ' || p_payment_id || ' (USD ' || to_char(v_intent.amount_usd, 'FM999999990.00') || ')'
  );

  update public.payment_intents set status = 'paid' where order_id = p_order_id;

  return true;
end;
$function$;

revoke execute on function public.credit_topup(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.credit_topup(text, text, text, jsonb) to service_role;

-- 4. Admin credit: VANT Reserve boleh terima USD perpuluhan; kredit lain kekal integer.
create or replace function public.treasury_admin_credit(
  p_user uuid,
  p_wallet text,
  p_amount numeric,
  p_type text,
  p_description text default null
)
returns public.treasury
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_row public.treasury;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_wallet not in ('vant_reserve', 'core_node', 'alpha_vault', 'settlement_vault') then
    raise exception 'invalid_wallet' using errcode = '22023';
  end if;

  -- VANT Reserve dan Settlement Vault adalah USD (2 perpuluhan).
  -- Core Node dan Alpha Vault kekal kredit integer.
  if p_wallet in ('core_node', 'alpha_vault') and p_amount <> trunc(p_amount) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_wallet in ('vant_reserve', 'settlement_vault') and p_amount <> round(p_amount, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  insert into public.treasury (user_id) values (p_user) on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + case when p_wallet = 'vant_reserve' then p_amount else 0 end,
        core_node = core_node + case when p_wallet = 'core_node' then p_amount::integer else 0 end,
        alpha_vault = alpha_vault + case when p_wallet = 'alpha_vault' then p_amount::integer else 0 end,
        settlement_vault = settlement_vault + case when p_wallet = 'settlement_vault' then p_amount else 0 end,
        updated_at = now()
    where user_id = p_user
    returning * into v_row;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_user, p_wallet, p_amount, p_type, p_description);

  return v_row;
end;
$function$;

-- 5. Pindahan dengan unit yang jelas:
--    - sumber vant_reserve: p_amount dalam USD
--    - sumber alpha_vault : p_amount dalam kredit
create or replace function public.treasury_transfer(
  p_from text,
  p_to text,
  p_amount numeric
)
returns public.treasury
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_row public.treasury;
  v_usd numeric(20,2);
  v_credits integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  -- Whitelist ketat: kredit Core Node TIDAK boleh masuk Alpha Vault
  if not (
    (p_from = 'vant_reserve' and p_to = 'core_node') or
    (p_from = 'vant_reserve' and p_to = 'alpha_vault') or
    (p_from = 'alpha_vault' and p_to = 'vant_reserve')
  ) then
    raise exception 'transfer_not_allowed' using errcode = '42501';
  end if;

  if p_from = 'vant_reserve' then
    -- Input USD, maksimum 2 perpuluhan.
    if p_amount <> round(p_amount, 2) then
      raise exception 'invalid_amount: Amount must have at most 2 decimal places' using errcode = '22023';
    end if;

    if p_to = 'core_node' and p_amount < 5.00 then
      raise exception 'minimum_core_transfer: Minimum transfer to Core Node is 250 credits ($5.00)' using errcode = '22023';
    end if;

    if p_to = 'alpha_vault' and p_amount < 10.00 then
      raise exception 'minimum_vault_transfer: Minimum transfer to Alpha Vault is 500 credits ($10.00)' using errcode = '22023';
    end if;

    -- $1 = 50 kredit. Jumlah USD mesti menghasilkan kredit bulat.
    if (p_amount * 50) <> trunc(p_amount * 50) then
      raise exception 'invalid_amount: Amount must convert to whole credits (multiples of $0.02)' using errcode = '22023';
    end if;

    v_usd := p_amount;
    v_credits := (p_amount * 50)::integer;
  else
    -- Sumber alpha_vault: input kredit integer.
    if p_amount <> trunc(p_amount) then
      raise exception 'invalid_amount: Alpha Vault amount must be whole credits' using errcode = '22023';
    end if;

    v_credits := p_amount::integer;
    v_usd := round(p_amount::numeric / 50.0, 2);
  end if;

  select * into v_row from public.treasury where user_id = v_user for update;
  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if p_from = 'vant_reserve' and v_row.vant_reserve < v_usd then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  if p_from = 'alpha_vault' and v_row.alpha_vault < v_credits then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  update public.treasury
    set vant_reserve = vant_reserve
          + case when p_to = 'vant_reserve' then v_usd else 0 end
          - case when p_from = 'vant_reserve' then v_usd else 0 end,
        core_node = core_node
          + case when p_to = 'core_node' then v_credits else 0 end
          - case when p_from = 'core_node' then v_credits else 0 end,
        alpha_vault = alpha_vault
          + case when p_to = 'alpha_vault' then v_credits else 0 end
          - case when p_from = 'alpha_vault' then v_credits else 0 end,
        updated_at = now()
    where user_id = v_user
    returning * into v_row;

  if p_from = 'vant_reserve' then
    insert into public.ledger (user_id, wallet, amount, type, description)
    values
      (v_user, 'vant_reserve', -v_usd, 'transfer_out',
       'Transfer to ' || p_to || ' (' || v_credits || ' credits @ $1 = 50)'),
      (v_user, p_to, v_credits, 'transfer_in',
       'Transfer from vant_reserve (' || v_credits || ' credits)');
  else
    insert into public.ledger (user_id, wallet, amount, type, description)
    values
      (v_user, 'alpha_vault', -v_credits, 'transfer_out',
       'Transfer to vant_reserve (' || v_credits || ' credits)'),
      (v_user, 'vant_reserve', v_usd, 'transfer_in',
       'Transfer from alpha_vault (' || v_credits || ' credits @ $1 = 50)');
  end if;

  return v_row;
end;
$function$;

revoke execute on function public.treasury_transfer(text, text, numeric) from public, anon;
grant execute on function public.treasury_transfer(text, text, numeric) to authenticated, service_role;

-- 6. Wrapper RPC yang dinamakan (kontrak API untuk frontend).
create or replace function public.transfer_reserve_to_core(p_amount numeric)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('vant_reserve', 'core_node', p_amount);
$function$;

create or replace function public.transfer_reserve_to_vault(p_amount numeric)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('vant_reserve', 'alpha_vault', p_amount);
$function$;

create or replace function public.transfer_vault_to_reserve(p_amount integer)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('alpha_vault', 'vant_reserve', p_amount::numeric);
$function$;

revoke execute on function public.transfer_reserve_to_core(numeric) from public, anon;
revoke execute on function public.transfer_reserve_to_vault(numeric) from public, anon;
revoke execute on function public.transfer_vault_to_reserve(integer) from public, anon;
grant execute on function public.transfer_reserve_to_core(numeric) to authenticated, service_role;
grant execute on function public.transfer_reserve_to_vault(numeric) to authenticated, service_role;
grant execute on function public.transfer_vault_to_reserve(integer) to authenticated, service_role;

-- 7. Dodo top-up: idempotent, exactly the pre-tax subtotal in USD.
create or replace function public.dodo_topup(
  p_payment_id text,
  p_user_id uuid,
  p_amount_usd numeric,
  p_total_usd numeric,
  p_tax_usd numeric,
  p_currency text,
  p_raw jsonb
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_count integer := 0;
  v_tax numeric(20,2);
begin
  if p_payment_id is null or p_payment_id = '' then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user' using errcode = '22023';
  end if;

  if p_currency is null or upper(p_currency) <> 'USD' then
    raise exception 'unsupported_currency' using errcode = '22023';
  end if;

  if p_amount_usd is null or p_amount_usd < 2 then
    raise exception 'invalid_amount: Minimum top-up is $2.00' using errcode = '22023';
  end if;

  if p_amount_usd <> round(p_amount_usd, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_total_usd is null or p_total_usd < p_amount_usd then
    raise exception 'invalid_total' using errcode = '22023';
  end if;

  v_tax := coalesce(p_tax_usd, round(p_total_usd - p_amount_usd, 2));
  if v_tax < 0 then
    v_tax := 0;
  end if;

  insert into public.dodo_payments (
    payment_id, user_id, amount_usd, total_usd, tax_usd, currency, status, raw
  ) values (
    p_payment_id, p_user_id, p_amount_usd, p_total_usd, v_tax, upper(p_currency), 'succeeded', p_raw
  )
  on conflict (payment_id) do nothing;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    return false; -- sudah diproses (idempotent)
  end if;

  insert into public.treasury (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + p_amount_usd,
        updated_at = now()
    where user_id = p_user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    p_user_id,
    'vant_reserve',
    p_amount_usd,
    'topup_dodo_usd',
    'Dodo ' || p_payment_id
      || ' (subtotal $' || to_char(p_amount_usd, 'FM999999990.00')
      || ', tax $' || to_char(v_tax, 'FM999999990.00')
      || ', total $' || to_char(p_total_usd, 'FM999999990.00') || ')'
  );

  return true;
end;
$function$;

revoke execute on function public.dodo_topup(text, uuid, numeric, numeric, numeric, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.dodo_topup(text, uuid, numeric, numeric, numeric, text, jsonb)
  to service_role;

-- 8. Admin add credits: VANT Reserve dalam USD (2 perpuluhan).
--    Kolum lain tidak terjejas. Had $1,000,000 setiap panggilan.
create or replace function public.admin_add_credits(
  p_user_id uuid,
  p_amount numeric,
  p_reason text
)
returns table (
  ledger_id uuid,
  ledger_created_at timestamptz,
  target_user_id uuid,
  profile_email text,
  profile_display_name text,
  profile_role text,
  profile_created_at timestamptz,
  balance_before numeric,
  balance_after numeric,
  out_vant_reserve numeric,
  out_core_node numeric,
  out_alpha_vault numeric,
  out_settlement_vault numeric
)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_before numeric;
  v_after numeric;
  v_treasury public.treasury%rowtype;
  v_ledger_id uuid;
  v_ledger_created_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  -- VANT Reserve ialah USD: positif, maksimum 2 perpuluhan.
  if p_amount is null
     or p_amount <= 0
     or p_amount <> round(p_amount, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_amount > 1000000 then
    raise exception 'amount_too_large' using errcode = '22023';
  end if;

  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  insert into public.treasury (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury from public.treasury
  where user_id = p_user_id for update;

  v_before := v_treasury.vant_reserve;
  v_after := v_before + p_amount;

  update public.treasury
    set vant_reserve = v_after,
        updated_at = now()
    where user_id = p_user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_user_id, 'vant_reserve', p_amount, 'adjustment', v_reason)
  returning id, created_at into v_ledger_id, v_ledger_created_at;

  perform public.admin_audit_write(
    p_action => 'credits.add',
    p_target_type => 'profile',
    p_target_id => p_user_id::text,
    p_amount => p_amount,
    p_currency => 'USD',
    p_before => jsonb_build_object('vant_reserve', v_before),
    p_after => jsonb_build_object('vant_reserve', v_after, 'ledger_id', v_ledger_id),
    p_reason => v_reason
  );

  return query
  select
    v_ledger_id,
    v_ledger_created_at,
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.created_at,
    v_before,
    v_after,
    t.vant_reserve::numeric,
    t.core_node::numeric,
    t.alpha_vault::numeric,
    t.settlement_vault::numeric
  from public.profiles p
  join public.treasury t on t.user_id = p.id
  where p.id = p_user_id;
end;
$function$;

revoke execute on function public.admin_add_credits(uuid, numeric, text) from public, anon;
grant execute on function public.admin_add_credits(uuid, numeric, text) to authenticated, service_role;

commit;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020220000_admin_user_transactions.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 15 — Admin User Transactions API
-- Fail: supabase/migrations/20261020220000_admin_user_transactions.sql
--
-- Skop:
--   admin_user_transactions(p_user_id, p_limit) — 50 transaksi terkini bagi
--   seorang pengguna daripada public.ledger (created_at menurun).
--
-- Prinsip keselamatan:
--   • SECURITY DEFINER dengan search_path dipin.
--   • Semakan admin dibuat DI DALAM DB melalui public.is_admin() — memanggil
--     RPC terus melalui PostgREST juga ditolak untuk bukan admin.
--   • EXECUTE di-revoke daripada public/anon; hanya `authenticated` boleh cuba,
--     dan semakan is_admin() menapis lagi.
--   • Had 50 dikuatkuasakan di DB, bukan hanya di handler.
--
-- PRASYARAT: 20261019120000_phase12_admin_foundation.sql (profiles.role +
-- public.is_admin()) dan jadual public.ledger mesti sudah wujud.
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Prasyarat — gagal awal dengan mesej jelas.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
  ) then
    raise exception 'phase12_admin_foundation_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;

  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'is_admin_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;

  if to_regclass('public.ledger') is null then
    raise exception 'ledger_table_missing'
      using hint = 'Jadual public.ledger mesti wujud sebelum migrasi ini.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Indeks untuk senarai transaksi per pengguna (created_at menurun).
--    Production sudah mempunyai indeks ini; `if not exists` menjadikannya no-op.
-- ─────────────────────────────────────────────────────────────────────────────
create index if not exists ledger_user_created_idx
  on public.ledger (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Senarai transaksi terkini bagi satu pengguna.
--    • Hanya admin (is_admin()) boleh memanggil.
--    • p_limit lalai 50; nilai < 1 ditolak, nilai > 50 dihadkan kepada 50.
--    • Pengguna yang tidak wujud → user_not_found (bukan senarai kosong),
--      supaya UI boleh bezakan "tiada transaksi" daripada "ID salah".
--    • Kolum output diawali (ledger_*, target_user_id) untuk mengelakkan
--      pertembungan nama dengan kolum public.ledger dalam PL/pgSQL.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.admin_user_transactions(
  p_user_id uuid,
  p_limit   integer default 50
)
returns table (
  ledger_id         uuid,
  target_user_id    uuid,
  wallet            text,
  amount            numeric,
  ledger_type       text,
  description       text,
  ledger_created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit integer := coalesce(p_limit, 50);
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if v_limit < 1 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;

  -- Had keras: endpoint meminta 50, dan DB tidak membenarkan lebih.
  v_limit := least(v_limit, 50);

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  return query
  select
    l.id,
    l.user_id,
    l.wallet,
    l.amount,
    l.type,
    l.description,
    l.created_at
  from public.ledger l
  where l.user_id = p_user_id
  order by l.created_at desc, l.id desc
  limit v_limit;
end $$;

revoke all on function public.admin_user_transactions(uuid, integer) from public, anon;
grant execute on function public.admin_user_transactions(uuid, integer) to authenticated;

comment on function public.admin_user_transactions(uuid, integer) is
  'Admin sahaja: 50 transaksi ledger terkini bagi seorang pengguna (created_at menurun).';

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- 1) Fungsi wujud & grant betul
-- select proname, proacl from pg_proc
--  where proname = 'admin_user_transactions';
-- 2) Ujian sebagai admin (ganti UUID):
-- select * from public.admin_user_transactions('<uuid>', 50);
-- 3) Pastikan bukan admin ditolak:
-- select public.is_admin();


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020230000_autotrade_key_subscription_gate.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 13b — Gate langganan untuk simpan API Key Binance
-- Fail: supabase/migrations/20261020230000_autotrade_key_subscription_gate.sql
--
-- Perubahan:
--   save_binance_api_key(...) kini menolak pengguna yang tiada langganan
--   auto-trade aktif (has_auto_trade_access = true DAN
--   subscription_expires_at > now()).
--
-- Mengapa di DB, bukan hanya di Worker:
--   Worker sudah menyemak status sebelum memanggil Binance/encrypt, tetapi RPC
--   ini service_role sahaja dan boleh dipanggil terus. Semakan di DB memastikan
--   tiada key boleh disimpan untuk akaun yang langganannya luput, walaupun
--   worker mempunyai bug atau dipanggil dengan service role.
--
-- Nota:
--   • revoke_binance_api_key() TIDAK digate — pengguna yang langganannya luput
--     masih boleh memadam kunci mereka.
--   • get_binance_api_key() kekal service_role sahaja; charge signal sudah
--     menyemak langganan sebelum menggunakan kunci.
--   • Selamat dijalankan berulang (create or replace).
-- ============================================================================

begin;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'has_auto_trade_access'
  ) then
    raise exception 'auto_trade_engine_missing'
      using hint = 'Apply 20261020200000_auto_trade_engine.sql dahulu.';
  end if;
end $$;

create or replace function public.save_binance_api_key(
  p_user_id     uuid,
  p_ciphertext  text,
  p_iv          text,
  p_key_version integer,
  p_key_hint    text,
  p_fingerprint text,
  p_permissions jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role       text := public.request_role();
  v_has_access boolean;
  v_expires    timestamptz;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  select
    coalesce(p.has_auto_trade_access, false),
    p.subscription_expires_at
  into v_has_access, v_expires
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Langganan mesti aktif pada masa simpan, bukan hanya pernah membeli.
  if not v_has_access or v_expires is null or v_expires <= now() then
    raise exception 'auto_trade_access_required'
      using errcode = '42501',
            hint = 'Langganan auto-trade $19/bulan diperlukan untuk menyambung API Key.';
  end if;

  insert into public.binance_api_keys (
    user_id, ciphertext, iv, key_version, key_hint,
    api_key_fingerprint, permissions, created_at, updated_at, revoked_at
  ) values (
    p_user_id, p_ciphertext, p_iv, coalesce(p_key_version, 1), p_key_hint,
    p_fingerprint, coalesce(p_permissions, '{}'::jsonb), now(), now(), null
  )
  on conflict (user_id) do update
     set ciphertext = excluded.ciphertext,
         iv = excluded.iv,
         key_version = excluded.key_version,
         key_hint = excluded.key_hint,
         api_key_fingerprint = excluded.api_key_fingerprint,
         permissions = excluded.permissions,
         updated_at = now(),
         revoked_at = null;

  insert into public.auto_trade_security_log (user_id, action, fingerprint, metadata)
  values (p_user_id, 'key_saved', p_fingerprint, jsonb_build_object('key_version', coalesce(p_key_version, 1)));

  return true;
end $$;

revoke all on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  to service_role;

comment on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb) is
  'Service role sahaja: simpan ciphertext API Key Binance untuk pengguna dengan langganan aktif.';

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- select has_function_privilege('authenticated',
--   'public.save_binance_api_key(uuid,text,text,integer,text,text,jsonb)', 'execute');
-- -- mesti false
-- select has_function_privilege('service_role',
--   'public.save_binance_api_key(uuid,text,text,integer,text,text,jsonb)', 'execute');
-- -- mesti true


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020240000_active_bots_asset_crypto20.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Aset Kripto 20 (12 baharu) pada active_bots.asset
-- Fail: supabase/migrations/20261020240000_active_bots_asset_crypto20.sql
--
-- Menambah 12 simbol kripto baharu TANPA mengecilkan senarai sedia ada:
--   AVAXUSD, DOTUSD, TRXUSD, LTCUSD, BCHUSD, NEARUSD,
--   APTUSD, SUIUSD, ARBUSD, OPUSD, ATOMUSD, INJUSD
--
-- Live constraint mungkin belum mengandungi XAUUSD/XAGUSD/SOLUSD/BNBUSD/
-- XRPUSD/ADAUSD/DOGEUSD/LINKUSD. Migrasi ini menambah SEMUA aset platform
-- yang sah (32: 20 kripto + 12 logam/tenaga/forex/indeks) supaya bot simulasi
-- dan Alpha Vault tidak gagal pada aset yang sudah dipaparkan di UI.
--
-- Ciri:
--   • Baca senarai SEBENAR dari CHECK constraint / ENUM, bukan hardcode.
--   • Tambah hanya nilai yang belum ada (idempotent).
--   • Kekalkan nama constraint asal; NOT VALID + VALIDATE (kurang lock).
--   • lock_timeout 5s supaya DDL tidak menyekat production lama.
-- ============================================================================

begin;

set local lock_timeout = '5s';

do $$
declare
  v_targets text[] := array[
    -- Logam
    'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'COPPERUSD',
    -- Tenaga
    'WTIUSD', 'BRENTUSD', 'NATGASUSD',
    -- Forex
    'USDBRLUSD',
    -- Indeks & saham
    'SPYUSD', 'QQQUSD', 'NVDAUSD',
    -- Kripto asal (8)
    'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
    -- Kripto baharu (12)
    'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
    'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD'
  ];
  v_col      text;
  r          record;
  v_values   text[];
  v_missing  text[];
  v_newdef   text;
  v_list     text;
  v_found    boolean := false;
  v_name     text;
  v_val      text;
begin
  -- ── 0. Kolum sasaran ─────────────────────────────────────────────────────
  select a.attname
    into v_col
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'active_bots'
    and c.relkind = 'r'
    and a.attname in ('asset', 'symbol')
    and a.attnum > 0
    and not a.attisdropped
  order by (a.attname = 'asset') desc
  limit 1;

  if v_col is null then
    raise exception 'active_bots_missing_column'
      using hint = 'Jadual public.active_bots tiada kolum asset/symbol.';
  end if;

  -- ── 1. ENUM: tambah setiap nilai yang belum ada ──────────────────────────
  for r in
    select t.typname
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and a.attname = v_col
      and t.typtype = 'e'
  loop
    foreach v_val in array v_targets loop
      execute format('alter type %I add value if not exists %L', r.typname, v_val);
    end loop;

    raise notice 'ENUM %: nilai % dipastikan ada.', r.typname, array_to_string(v_targets, ', ');
    v_found := true;
  end loop;

  -- ── 2. CHECK constraint ──────────────────────────────────────────────────
  for r in
    select con.conname,
           pg_get_constraintdef(con.oid) as def
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~ ('(^|[^A-Za-z0-9_])' || v_col || '([^A-Za-z0-9_]|$)')
      and (
        pg_get_constraintdef(con.oid) ilike '%any (array[%'
        or pg_get_constraintdef(con.oid) ilike '%in (%'
      )
    order by con.conname
  loop
    v_values := array(
      select (regexp_matches(r.def, '''([A-Za-z0-9]{2,20})''', 'g'))[1]
    );

    if coalesce(array_length(v_values, 1), 0) = 0 then
      raise notice 'SKIP constraint % — tiada senarai literal.', r.conname;
      continue;
    end if;

    v_missing := array(
      select t from unnest(v_targets) as t
      where t <> all (v_values)
    );

    if coalesce(array_length(v_missing, 1), 0) = 0 then
      raise notice 'OK constraint % sudah menerima semua aset.', r.conname;
      v_found := true;
      continue;
    end if;

    v_values := v_values || v_missing;

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_values) with ordinality as t(val, ord);

    v_newdef := format('%I in (%s)', v_col, v_list);

    execute format('alter table public.active_bots drop constraint %I', r.conname);
    execute format('alter table public.active_bots add constraint %I check (%s) not valid',
                   r.conname, v_newdef);
    execute format('alter table public.active_bots validate constraint %I', r.conname);

    raise notice 'UPDATED %: % aset sah (+ %).', r.conname,
      array_length(v_values, 1), array_to_string(v_missing, ', ');
    v_found := true;
  end loop;

  -- ── 3. Tiada constraint: bina satu dengan senarai penuh 32 aset ─────────
  if not v_found then
    v_name := 'active_bots_' || v_col || '_check';
    if exists (
      select 1 from pg_constraint
      where conrelid = 'public.active_bots'::regclass and conname = v_name
    ) then
      v_name := v_name || '_' || to_char(now(), 'YYYYMMDDHH24MISS');
    end if;

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_targets) with ordinality as t(val, ord);

    execute format(
      'alter table public.active_bots add constraint %I check (%I in (%s)) not valid',
      v_name, v_col, v_list
    );
    execute format('alter table public.active_bots validate constraint %I', v_name);

    raise notice 'CREATED constraint % pada active_bots.% — % aset.', v_name, v_col,
      array_length(v_targets, 1);
  end if;
end $$;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select conname, pg_get_constraintdef(oid)
--   from pg_constraint
--  where conrelid = 'public.active_bots'::regclass and contype = 'c';
--
-- Ujian (jangan commit):
-- begin;
--   insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset, current_pnl)
--   values (auth.uid(), 'safe_haven', 1, 100.00, 'AVAXUSD', 0) returning id, asset;
-- rollback;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020250000_autotrade_profit_split_70_30.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Auto-Trade — Profit Split 70/30
-- Fail: supabase/migrations/20261020250000_autotrade_profit_split_70_30.sql
--
-- Perubahan:
--   1. Performance fee dinaikkan daripada 10% kepada 30% (Trader 70%).
--   2. Trader share direkod pada auto_trade_positions.trader_share_usd.
--   3. 30% fee dikreditkan ke platform_settlement_vault (akaun platform).
--   4. 70% trader share dikreditkan ke treasury.settlement_vault pengguna (USD)
--      + satu baris ledger jenis 'auto_trade_profit'.
--   5. Posisi terbuka sedia ada (jika ada) ditukar ke fee_rate 0.3000.
--      Posisi yang sudah closed dikekalkan pada kadar sejarahnya.
--
-- Nota perakaunan:
--   Profit sebenar kekal di akaun Binance pengguna (kunci NO WITHDRAW).
--   Kredit treasury.settlement_vault ialah rekod dalaman/liabiliti platform;
--   ia tidak memindahkan USD dari Binance. Rekonsiliasi diperlukan sebelum
--   pembayaran keluar. settlement_vault tidak boleh dipindahkan ke wallet lain
--   melalui UI semasa.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Default kadar fee 30% + kolum trader share
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.auto_trade_positions
  alter column fee_rate set default 0.3000;

alter table public.auto_trade_positions
  add column if not exists trader_share_usd numeric(20, 8) not null default 0;

comment on column public.auto_trade_positions.trader_share_usd is
  'Bahagian trader (70% daripada P&L bersih positif) pada masa posisi ditutup.';

-- Posisi yang masih terbuka ikut kadar baharu; posisi closed kekal sejarah.
update public.auto_trade_positions
   set fee_rate = 0.3000,
       updated_at = now()
 where status = 'open'
   and fee_rate <> 0.3000;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Ganti RPC close: tambah trader share + kredit treasury pengguna
--    Return type berubah, jadi DROP + CREATE (bukan CREATE OR REPLACE).
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean);

create function public.auto_trade_close_position(
  p_user_id      uuid,
  p_position_id  uuid,
  p_exit_price   numeric,
  p_close_reason text,
  p_exit_fee_usd numeric default 0,
  p_exit_fee_incomplete boolean default false
)
returns table (
  out_position_id         uuid,
  out_status              text,
  out_gross_pnl_usd       numeric,
  out_net_pnl_usd         numeric,
  out_performance_fee_usd numeric,
  out_trader_share_usd    numeric,
  out_trader_balance_usd  numeric,
  out_platform_balance_usd numeric,
  out_already_closed      boolean,
  out_closed_at           timestamptz,
  out_fee_incomplete      boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role            text := public.request_role();
  v_pos             public.auto_trade_positions%rowtype;
  v_gross           numeric(20, 8);
  v_net             numeric(20, 8);
  v_fee             numeric(20, 8);
  v_trader          numeric(20, 8);
  v_platform_balance numeric(20, 8);
  v_trader_balance  numeric(20, 8);
  v_closed_at       timestamptz;
  v_incomplete      boolean;
begin
  -- HANYA worker (service_role) boleh menutup posisi. Klien tidak boleh
  -- menghantar harga exit sendiri.
  if v_role is not null and v_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_close_reason is null or p_close_reason not in ('user_stop', 'ai_take_profit', 'ai_signal', 'risk_stop') then
    raise exception 'invalid_close_reason' using errcode = '22023';
  end if;

  if auto_trade_invalid_positive(p_exit_price) then
    raise exception 'invalid_exit_price' using errcode = '22023';
  end if;

  if p_exit_fee_usd is null or p_exit_fee_usd < 0 or p_exit_fee_usd = 'NaN'::numeric then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;

  select * into v_pos
  from public.auto_trade_positions p
  where p.id = p_position_id
    and p.user_id = p_user_id
  for update;

  if not found then
    raise exception 'position_not_found' using errcode = 'P0002';
  end if;

  select v.balance_usd into v_platform_balance
  from public.platform_settlement_vault v
  where v.id = 'blackvant';

  select t.settlement_vault into v_trader_balance
  from public.treasury t
  where t.user_id = p_user_id;

  if v_pos.status = 'closed' then
    return query
      select v_pos.id, v_pos.status, v_pos.gross_pnl_usd, v_pos.net_pnl_usd,
             v_pos.performance_fee_usd, v_pos.trader_share_usd,
             coalesce(v_trader_balance, 0), coalesce(v_platform_balance, 0),
             true, v_pos.closed_at, v_pos.fee_incomplete;
    return;
  end if;

  v_incomplete := coalesce(v_pos.fee_incomplete, false) or coalesce(p_exit_fee_incomplete, false);

  -- P&L kasar dalam USD.
  if v_pos.side = 'BUY' then
    v_gross := (p_exit_price - v_pos.entry_price) * v_pos.quantity;
  else
    v_gross := (v_pos.entry_price - p_exit_price) * v_pos.quantity;
  end if;

  v_gross := round(v_gross, 8);
  v_net   := round(v_gross - v_pos.entry_fee_usd - p_exit_fee_usd, 8);

  -- 30% hanya atas keuntungan BERSIH positif DAN fee lengkap.
  -- Jika komisen tidak dapat ditukar kepada USD, jangan anggar:
  -- fee = 0, trader share = 0, posisi ditanda fee_incomplete.
  if v_net > 0 and not v_incomplete then
    v_fee := round(v_net * v_pos.fee_rate, 8);
    v_fee := least(v_fee, v_net);
    v_trader := round(v_net - v_fee, 8);
  else
    v_fee := 0;
    v_trader := 0;
  end if;

  v_closed_at := now();

  update public.auto_trade_positions p
     set status = 'closed',
         exit_price = p_exit_price,
         exit_fee_usd = p_exit_fee_usd,
         gross_pnl_usd = v_gross,
         net_pnl_usd = v_net,
         performance_fee_usd = v_fee,
         trader_share_usd = v_trader,
         fee_incomplete = v_incomplete,
         close_reason = p_close_reason,
         closed_at = v_closed_at,
         updated_at = now()
   where p.id = v_pos.id;

  -- 30% → akaun platform.
  if v_fee > 0 then
    insert into public.platform_settlement_vault (id, balance_usd)
    values ('blackvant', 0)
    on conflict (id) do nothing;

    update public.platform_settlement_vault v
       set balance_usd = v.balance_usd + v_fee,
           updated_at = now()
     where v.id = 'blackvant'
     returning v.balance_usd into v_platform_balance;

    insert into public.platform_ledger (
      entry_type, user_id, position_id, amount_usd, description
    ) values (
      'performance_fee', p_user_id, v_pos.id, v_fee,
      left('Auto-trade performance fee 30% · ' || v_pos.symbol || ' · ' || v_pos.signal_id, 300)
    );
  else
    select v.balance_usd into v_platform_balance
    from public.platform_settlement_vault v
    where v.id = 'blackvant';
  end if;

  -- 70% → treasury pengguna (settlement_vault, USD 2 perpuluhan).
  if v_trader > 0 then
    insert into public.treasury (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

    update public.treasury t
       set settlement_vault = t.settlement_vault + round(v_trader, 2),
           updated_at = now()
     where t.user_id = p_user_id
     returning t.settlement_vault into v_trader_balance;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      p_user_id,
      'settlement_vault',
      round(v_trader, 2),
      'auto_trade_profit',
      left('Auto-trade profit share 70% · ' || v_pos.symbol || ' · ' || v_pos.signal_id, 300)
    );
  else
    select t.settlement_vault into v_trader_balance
    from public.treasury t
    where t.user_id = p_user_id;
  end if;

  return query
    select v_pos.id, 'closed', v_gross, v_net, v_fee, v_trader,
           coalesce(v_trader_balance, 0), coalesce(v_platform_balance, 0),
           false, v_closed_at, v_incomplete;
end $$;

revoke all on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  from public, anon, authenticated;
grant execute on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  to service_role;

comment on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean) is
  'Worker sahaja: tutup posisi; fee 30% ke platform_settlement_vault, trader share 70% ke treasury.settlement_vault. Idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. get_position: pulangkan trader share + baki settlement vault pengguna
--    (return type berubah → DROP + CREATE)
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.get_position(uuid);

create function public.get_position(p_position_id uuid)
returns table (
  out_id               uuid,
  out_user_id          uuid,
  out_signal_id        text,
  out_symbol           text,
  out_side             text,
  out_status           text,
  out_allocated_credits integer,
  out_entry_price      numeric,
  out_quantity         numeric,
  out_entry_fee_usd    numeric,
  out_opened_at        timestamptz,
  out_closed_at        timestamptz,
  out_gross_pnl_usd    numeric,
  out_net_pnl_usd      numeric,
  out_performance_fee_usd numeric,
  out_trader_share_usd numeric,
  out_trader_balance_usd numeric,
  out_fee_incomplete   boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.user_id, p.signal_id, p.symbol, p.side, p.status,
           p.allocated_credits, p.entry_price, p.quantity, p.entry_fee_usd,
           p.opened_at, p.closed_at, p.gross_pnl_usd, p.net_pnl_usd,
           p.performance_fee_usd, p.trader_share_usd,
           coalesce(t.settlement_vault, 0), p.fee_incomplete
    from public.auto_trade_positions p
    left join public.treasury t on t.user_id = p.user_id
    where p.id = p_position_id;
end $$;

revoke all on function public.get_position(uuid) from public, anon, authenticated;
grant execute on function public.get_position(uuid) to service_role;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select column_default from information_schema.columns
--  where table_schema='public' and table_name='auto_trade_positions' and column_name='fee_rate';
-- -- mesti 0.3000
-- select * from public.platform_settlement_vault;
-- select user_id, settlement_vault from public.treasury where settlement_vault <> 0;
-- select ledger.type, ledger.wallet, ledger.amount, ledger.description
--   from public.ledger where type = 'auto_trade_profit' order by created_at desc limit 10;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261020260000_active_bots_asset_pepe.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Aset Kripto PEPEUSD (33 pasaran) pada active_bots.asset
-- Fail: supabase/migrations/20261020260000_active_bots_asset_pepe.sql
--
-- Menambah PEPEUSD TANPA mengecilkan senarai sedia ada:
--   PEPEUSD (kripto ke-21; jumlah pasaran platform 33)
--
-- Live constraint mungkin belum mengandungi XAUUSD/XAGUSD/SOLUSD/BNBUSD/
-- XRPUSD/ADAUSD/DOGEUSD/LINKUSD. Migrasi ini menambah SEMUA aset platform
-- yang sah (33: 21 kripto + 12 logam/tenaga/forex/indeks) supaya bot simulasi
-- dan Alpha Vault tidak gagal pada aset yang sudah dipaparkan di UI.
--
-- Ciri:
--   • Baca senarai SEBENAR dari CHECK constraint / ENUM, bukan hardcode.
--   • Tambah hanya nilai yang belum ada (idempotent).
--   • Kekalkan nama constraint asal; NOT VALID + VALIDATE (kurang lock).
--   • lock_timeout 5s supaya DDL tidak menyekat production lama.
-- ============================================================================

begin;

set local lock_timeout = '5s';

do $$
declare
  v_targets text[] := array[
    -- Logam
    'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'COPPERUSD',
    -- Tenaga
    'WTIUSD', 'BRENTUSD', 'NATGASUSD',
    -- Forex
    'USDBRLUSD',
    -- Indeks & saham
    'SPYUSD', 'QQQUSD', 'NVDAUSD',
    -- Kripto asal (8)
    'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
    -- Kripto baharu (12)
    'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
    'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD',
    -- Kripto terakhir (21)
    'PEPEUSD'
  ];
  v_col      text;
  r          record;
  v_values   text[];
  v_missing  text[];
  v_newdef   text;
  v_list     text;
  v_found    boolean := false;
  v_name     text;
  v_val      text;
begin
  -- ── 0. Kolum sasaran ─────────────────────────────────────────────────────
  select a.attname
    into v_col
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'active_bots'
    and c.relkind = 'r'
    and a.attname in ('asset', 'symbol')
    and a.attnum > 0
    and not a.attisdropped
  order by (a.attname = 'asset') desc
  limit 1;

  if v_col is null then
    raise exception 'active_bots_missing_column'
      using hint = 'Jadual public.active_bots tiada kolum asset/symbol.';
  end if;

  -- ── 1. ENUM: tambah setiap nilai yang belum ada ──────────────────────────
  for r in
    select t.typname
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and a.attname = v_col
      and t.typtype = 'e'
  loop
    foreach v_val in array v_targets loop
      execute format('alter type %I add value if not exists %L', r.typname, v_val);
    end loop;

    raise notice 'ENUM %: nilai % dipastikan ada.', r.typname, array_to_string(v_targets, ', ');
    v_found := true;
  end loop;

  -- ── 2. CHECK constraint ──────────────────────────────────────────────────
  for r in
    select con.conname,
           pg_get_constraintdef(con.oid) as def
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~ ('(^|[^A-Za-z0-9_])' || v_col || '([^A-Za-z0-9_]|$)')
      and (
        pg_get_constraintdef(con.oid) ilike '%any (array[%'
        or pg_get_constraintdef(con.oid) ilike '%in (%'
      )
    order by con.conname
  loop
    v_values := array(
      select (regexp_matches(r.def, '''([A-Za-z0-9]{2,20})''', 'g'))[1]
    );

    if coalesce(array_length(v_values, 1), 0) = 0 then
      raise notice 'SKIP constraint % — tiada senarai literal.', r.conname;
      continue;
    end if;

    v_missing := array(
      select t from unnest(v_targets) as t
      where t <> all (v_values)
    );

    if coalesce(array_length(v_missing, 1), 0) = 0 then
      raise notice 'OK constraint % sudah menerima semua aset.', r.conname;
      v_found := true;
      continue;
    end if;

    v_values := v_values || v_missing;

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_values) with ordinality as t(val, ord);

    v_newdef := format('%I in (%s)', v_col, v_list);

    execute format('alter table public.active_bots drop constraint %I', r.conname);
    execute format('alter table public.active_bots add constraint %I check (%s) not valid',
                   r.conname, v_newdef);
    execute format('alter table public.active_bots validate constraint %I', r.conname);

    raise notice 'UPDATED %: % aset sah (+ %).', r.conname,
      array_length(v_values, 1), array_to_string(v_missing, ', ');
    v_found := true;
  end loop;

  -- ── 3. Tiada constraint: bina satu dengan senarai penuh 32 aset ─────────
  if not v_found then
    v_name := 'active_bots_' || v_col || '_check';
    if exists (
      select 1 from pg_constraint
      where conrelid = 'public.active_bots'::regclass and conname = v_name
    ) then
      v_name := v_name || '_' || to_char(now(), 'YYYYMMDDHH24MISS');
    end if;

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_targets) with ordinality as t(val, ord);

    execute format(
      'alter table public.active_bots add constraint %I check (%I in (%s)) not valid',
      v_name, v_col, v_list
    );
    execute format('alter table public.active_bots validate constraint %I', v_name);

    raise notice 'CREATED constraint % pada active_bots.% — % aset.', v_name, v_col,
      array_length(v_targets, 1);
  end if;
end $$;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select conname, pg_get_constraintdef(oid)
--   from pg_constraint
--  where conrelid = 'public.active_bots'::regclass and contype = 'c';
--
-- Ujian (jangan commit):
-- begin;
--   insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset, current_pnl)
--   values (auth.uid(), 'safe_haven', 1, 100.00, 'AVAXUSD', 0) returning id, asset;
-- rollback;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261019130000_active_bots_asset_usdbrl.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Fasa 12 — Tambah aset Forex USDBRLUSD pada Alpha Vault
-- Fail: supabase/migrations/20261019130000_active_bots_asset_usdbrl.sql
--
-- Masalah: `active_bots.asset` (atau `symbol`) mempunyai CHECK constraint yang
-- menyenaraikan aset sah. Nilai baharu akan ditolak sehingga constraint dikemas.
--
-- Pendekatan (selamat, tanpa andaian):
--   • Baca senarai nilai SEBENAR dari definisi constraint sedia ada.
--   • Tambah 'USDBRLUSD' pada senarai itu — bukan menggantikan senarai.
--   • Kekalkan nama constraint asal; NOT VALID + VALIDATE (kurang lock).
--   • Jika kolum ialah ENUM, tambah nilai enum (bukan CHECK).
--   • Idempotent: jalankan berulang tidak mengubah apa-apa.
--
-- Jalankan di Supabase SQL Editor (peranan postgres). Backup dahulu.
-- ============================================================================

begin;

-- Jangan sekat trafik production lebih 5s semasa DDL.
set local lock_timeout = '5s';

do $$
declare
  r          record;
  v_col      text;
  v_values   text[];
  v_newdef   text;
  v_list     text;
  v_name     text;
  v_found    boolean := false;
  v_has_new  boolean;
begin
  -- ── 0. Pastikan kolum wujud & kenal pasti jenisnya ───────────────────────
  select a.attname
    into v_col
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'active_bots'
    and c.relkind = 'r'
    and a.attname in ('asset', 'symbol')
    and a.attnum > 0
    and not a.attisdropped
  order by (a.attname = 'asset') desc
  limit 1;

  if v_col is null then
    raise exception 'active_bots_missing_column'
      using hint = 'Jadual public.active_bots tiada kolum asset/symbol. Semak nama jadual.';
  end if;

  -- ── 1. Jika kolum ENUM: tambah nilai ────────────────────────────────────
  for r in
    select t.typname
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and a.attname = v_col
      and t.typtype = 'e'
  loop
    execute format('alter type %I add value if not exists %L', r.typname, 'USDBRLUSD');
    raise notice 'ENUM %.%: nilai USDBRLUSD ditambah (atau sudah ada).', r.typname, v_col;
    v_found := true;
  end loop;

  -- ── 2. CHECK constraint pada kolum itu ───────────────────────────────────
  -- Nota: CHECK constraint TIDAK mengisi conkey, jadi kita padankan pada teks
  -- definisi (sempadan perkataan) — bukan pada pg_attribute.
  for r in
    select con.conname,
           pg_get_constraintdef(con.oid) as def
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~ ('(^|[^A-Za-z0-9_])' || v_col || '([^A-Za-z0-9_]|$)')
      -- Postgres menormalisasi IN (...) menjadi = ANY (ARRAY[...]); terima kedua-dua bentuk.
      and (
        pg_get_constraintdef(con.oid) ilike '%any (array[%'
        or pg_get_constraintdef(con.oid) ilike '%in (%'
      )
    order by con.conname
  loop
    -- Senarai literal dalam definisi constraint sedia ada.
    v_values := array(
      select (regexp_matches(r.def, '''([A-Za-z0-9]{2,20})''', 'g'))[1]
    );

    if coalesce(array_length(v_values, 1), 0) = 0 then
      raise notice 'SKIP constraint % — tiada senarai literal (def: %)', r.conname, r.def;
      continue;
    end if;

    v_has_new := 'USDBRLUSD' = any (v_values);
    if v_has_new then
      raise notice 'OK constraint % sudah menerima USDBRLUSD.', r.conname;
      v_found := true;
      continue;
    end if;

    v_values := array_append(v_values, 'USDBRLUSD');

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_values) with ordinality as t(val, ord);

    v_newdef := format('%I in (%s)', v_col, v_list);

    execute format('alter table public.active_bots drop constraint %I', r.conname);
    execute format('alter table public.active_bots add constraint %I check (%s) not valid',
                   r.conname, v_newdef);
    execute format('alter table public.active_bots validate constraint %I', r.conname);

    raise notice 'UPDATED constraint %: % aset sah (termasuk USDBRLUSD).', r.conname,
      array_length(v_values, 1);
    v_found := true;
  end loop;

  -- ── 3. Tiada constraint langsung: bina dari senarai lalai BotAsset ───────
  if not v_found then
    -- Tiada constraint sedia ada: bina satu dengan nama unik.
    v_name := 'active_bots_' || v_col || '_check';
    if exists (
      select 1 from pg_constraint
      where conrelid = 'public.active_bots'::regclass and conname = v_name
    ) then
      v_name := v_name || '_' || to_char(now(), 'YYYYMMDDHH24MISS');
    end if;

    execute format(
      'alter table public.active_bots add constraint %I check (%I in (%s)) not valid',
      v_name, v_col,
      '''BTCUSD'', ''ETHUSD'', ''XPTUSD'', ''XPDUSD'', ''COPPERUSD'', ''WTIUSD'', ''BRENTUSD'', ''NATGASUSD'', ''USDBRLUSD'''
    );
    execute format('alter table public.active_bots validate constraint %I', v_name);

    raise notice 'CREATED constraint % pada %.% — SEMAK senarai lalai terhadap UI.',
      v_name, 'active_bots', v_col;
  end if;
end $$;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- 1) Definisi constraint terkini
-- select conname, pg_get_constraintdef(oid)
--   from pg_constraint
--  where conrelid = 'public.active_bots'::regclass and contype = 'c';
--
-- 2) Ujian sebenar (dalam transaksi, rollback):
-- begin;
--   insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset, current_pnl)
--   values (auth.uid(), 'safe_haven', 1, 5.42, 'USDBRLUSD', 0)
--   returning id, asset;
-- rollback;


-- ────────────────────────────────────────────────────────────────────────────
-- SUMBER: migrations/20261019140000_active_bots_asset_equities.sql
-- ────────────────────────────────────────────────────────────────────────────
-- ============================================================================
-- BlackVant · Aset Indeks & Saham (SPYUSD, QQQUSD, NVDAUSD)
-- Fail: supabase/migrations/20261019140000_active_bots_asset_equities.sql
--
-- Menambah 3 aset baharu pada `active_bots.asset` TANPA mengecilkan senarai
-- sedia ada. Turut memastikan USDBRLUSD ada (jika migrasi sebelumnya belum
-- diapply), jadi satu migrasi ini membawa DB ke senarai akhir.
--
-- Ciri:
--   • Baca senarai SEBENAR dari CHECK constraint / ENUM, bukan hardcode.
--   • Tambah hanya nilai yang belum ada (idempotent).
--   • Kekalkan nama constraint asal; NOT VALID + VALIDATE (kurang lock).
--   • lock_timeout 5s supaya DDL tidak menyekat production lama.
--
-- Jalankan di Supabase SQL Editor (peranan postgres). Backup dahulu.
-- ============================================================================

begin;

set local lock_timeout = '5s';

do $$
declare
  v_targets  text[] := array['USDBRLUSD', 'SPYUSD', 'QQQUSD', 'NVDAUSD'];
  v_col      text;
  r          record;
  v_values   text[];
  v_missing  text[];
  v_newdef   text;
  v_list     text;
  v_found    boolean := false;
  v_name     text;
  v_val      text;
begin
  -- ── 0. Kolum sasaran ─────────────────────────────────────────────────────
  select a.attname
    into v_col
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'active_bots'
    and c.relkind = 'r'
    and a.attname in ('asset', 'symbol')
    and a.attnum > 0
    and not a.attisdropped
  order by (a.attname = 'asset') desc
  limit 1;

  if v_col is null then
    raise exception 'active_bots_missing_column'
      using hint = 'Jadual public.active_bots tiada kolum asset/symbol.';
  end if;

  -- ── 1. ENUM: tambah setiap nilai yang belum ada ──────────────────────────
  for r in
    select t.typname
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and a.attname = v_col
      and t.typtype = 'e'
  loop
    foreach v_val in array v_targets loop
      execute format('alter type %I add value if not exists %L', r.typname, v_val);
    end loop;

    raise notice 'ENUM %: nilai % dipastikan ada.', r.typname, array_to_string(v_targets, ', ');
    v_found := true;
  end loop;

  -- ── 2. CHECK constraint ──────────────────────────────────────────────────
  for r in
    select con.conname,
           pg_get_constraintdef(con.oid) as def
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'active_bots'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~ ('(^|[^A-Za-z0-9_])' || v_col || '([^A-Za-z0-9_]|$)')
      and (
        pg_get_constraintdef(con.oid) ilike '%any (array[%'
        or pg_get_constraintdef(con.oid) ilike '%in (%'
      )
    order by con.conname
  loop
    v_values := array(
      select (regexp_matches(r.def, '''([A-Za-z0-9]{2,20})''', 'g'))[1]
    );

    if coalesce(array_length(v_values, 1), 0) = 0 then
      raise notice 'SKIP constraint % — tiada senarai literal.', r.conname;
      continue;
    end if;

    v_missing := array(
      select t from unnest(v_targets) as t
      where t <> all (v_values)
    );

    if coalesce(array_length(v_missing, 1), 0) = 0 then
      raise notice 'OK constraint % sudah menerima semua aset baharu.', r.conname;
      v_found := true;
      continue;
    end if;

    v_values := v_values || v_missing;

    select string_agg(quote_literal(val), ', ' order by ord)
      into v_list
    from unnest(v_values) with ordinality as t(val, ord);

    v_newdef := format('%I in (%s)', v_col, v_list);

    execute format('alter table public.active_bots drop constraint %I', r.conname);
    execute format('alter table public.active_bots add constraint %I check (%s) not valid',
                   r.conname, v_newdef);
    execute format('alter table public.active_bots validate constraint %I', r.conname);

    raise notice 'UPDATED %: % aset sah (+ %).', r.conname,
      array_length(v_values, 1), array_to_string(v_missing, ', ');
    v_found := true;
  end loop;

  -- ── 3. Tiada constraint: bina satu ──────────────────────────────────────
  if not v_found then
    v_name := 'active_bots_' || v_col || '_check';
    if exists (
      select 1 from pg_constraint
      where conrelid = 'public.active_bots'::regclass and conname = v_name
    ) then
      v_name := v_name || '_' || to_char(now(), 'YYYYMMDDHH24MISS');
    end if;

    execute format(
      'alter table public.active_bots add constraint %I check (%I in (%s)) not valid',
      v_name, v_col,
      '''BTCUSD'', ''ETHUSD'', ''SOLUSD'', ''BNBUSD'', ''XRPUSD'', ''ADAUSD'', ''DOGEUSD'', ''LINKUSD'', '
      || '''XPTUSD'', ''XPDUSD'', ''COPPERUSD'', ''WTIUSD'', ''BRENTUSD'', ''NATGASUSD'', '
      || '''USDBRLUSD'', ''SPYUSD'', ''QQQUSD'', ''NVDAUSD'''
    );
    execute format('alter table public.active_bots validate constraint %I', v_name);

    raise notice 'CREATED constraint % pada %.% — SEMAK senarai terhadap UI.',
      v_name, 'active_bots', v_col;
  end if;
end $$;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select conname, pg_get_constraintdef(oid)
--   from pg_constraint
--  where conrelid = 'public.active_bots'::regclass and contype = 'c';
--
-- Ujian (jangan commit):
-- begin;
--   insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset, current_pnl)
--   values (auth.uid(), 'safe_haven', 1, 590.00, 'SPYUSD', 0) returning id, asset;
-- rollback;

