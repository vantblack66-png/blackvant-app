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
