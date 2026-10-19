-- ============================================================================
-- BlackVant · Inventori whitelist aset (READ-ONLY)
-- Tujuan: cari SEMUA tempat yang menyekat/menghardcode senarai aset, supaya
-- penambahan aset baharu (cth USDBRLUSD) tidak tersekat di luar jangkaan.
-- Jalankan di SQL Editor (peranan postgres).
-- ============================================================================

-- 1) Semua CHECK constraint yang menyebut simbol aset (bukan hanya active_bots)
select n.nspname as schema,
       c.relname as table_name,
       con.conname as constraint_name,
       pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class c on c.oid = con.conrelid
join pg_namespace n on n.oid = c.relnamespace
where con.contype = 'c'
  and n.nspname = 'public'
  and pg_get_constraintdef(con.oid) ~* '(BTCUSD|ETHUSD|XAUUSD|XAGUSD|USDBRL|COPPERUSD|NATGASUSD|WTIUSD)'
order by c.relname, con.conname;

-- 2) Kolum ENUM yang mengandungi simbol aset
select t.typname as enum_type,
       string_agg(e.enumlabel, ', ' order by e.enumsortorder) as labels
from pg_type t
join pg_enum e on e.enumtypid = t.oid
where e.enumlabel ~* '(USD|USDT)$'
group by t.typname
order by t.typname;

-- 3) Fungsi yang mengandungi senarai aset hardcoded (calon punca 'invalid_asset')
--    Ini menangkap RPC seperti bot_start() yang mungkin menyemak aset sendiri.
select n.nspname as schema,
       p.proname as function_name,
       case when p.prosecdef then 'SECURITY DEFINER' else 'invoker' end as security,
       p.proconfig as settings
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prokind = 'f'
  and pg_get_functiondef(p.oid) ~* '(BTCUSD|ETHUSD|USDBRL|XPTUSD|XPDUSD|COPPERUSD|WTIUSD|BRENTUSD|NATGASUSD)'
order by p.proname;

-- 4) Definisi penuh bot_start() — tampal hasil ini untuk semakan whitelist
-- select pg_get_functiondef(p.oid)
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname = 'bot_start';

-- 5) Semak constraint active_bots selepas migrasi
-- select conname, pg_get_constraintdef(oid)
--   from pg_constraint
--  where conrelid = 'public.active_bots'::regclass and contype = 'c';
