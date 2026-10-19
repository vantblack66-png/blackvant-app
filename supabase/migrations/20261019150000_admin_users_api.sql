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
