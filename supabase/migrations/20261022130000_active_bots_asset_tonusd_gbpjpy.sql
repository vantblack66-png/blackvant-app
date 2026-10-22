-- ============================================================================
-- BlackVant · TONUSD & GBPJPY pada active_bots.asset (42 pasaran)
-- Fail: supabase/migrations/20261022130000_active_bots_asset_tonusd_gbpjpy.sql
--
-- Menambah 2 simbol terakhir TANPA mengecilkan senarai sedia ada:
--   TONUSD (kripto, Binance Spot: TONUSDT)
--   GBPJPY (Forex major, Twelve Data: GBP/JPY)
--
-- TONUSD boleh didagangkan di Binance Spot (Real Trading), manakala GBPJPY
-- hanya untuk bot SIMULASI (Alpha Vault) — worker auto-trade menolak Forex
-- dengan `422 forex_not_tradeable` sebelum sebarang order atau caj kredit.
--
-- Jumlah pasaran platform selepas migrasi: 42
--   (40 sedia ada + 2 terakhir)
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
    -- Forex (Binance Futures)
    'USDBRLUSD',
    -- Forex major (Twelve Data) — 7 sedia ada + GBPJPY
    'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY',
    -- Indeks & saham
    'SPYUSD', 'QQQUSD', 'NVDAUSD',
    -- Kripto asal (8)
    'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
    -- Kripto (12)
    'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
    'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD',
    -- Kripto (21) + TONUSD
    'PEPEUSD', 'TONUSD'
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

  -- ── 3. Tiada constraint: bina satu dengan senarai penuh 42 aset ─────────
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
--   values (auth.uid(), 'safe_haven', 1, 4.5, 'TONUSD', 0) returning id, asset;
-- rollback;
