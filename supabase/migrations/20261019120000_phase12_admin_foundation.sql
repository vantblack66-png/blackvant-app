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
