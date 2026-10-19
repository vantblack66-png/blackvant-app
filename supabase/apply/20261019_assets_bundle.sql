-- ============================================================================
-- BlackVant · BUNDLE — aset baharu pada active_bots (USDBRLUSD, SPY, QQQ, NVDA)
-- Dijana oleh supabase/tools/bundle.mjs — JANGAN edit fail ini secara manual.
-- Dijana: 2026-10-19T12:49:18.378Z
-- Kandungan: aset sahaja (guna --all untuk admin §1)
--
-- Semua migrasi idempotent. Jalankan sekali di SQL Editor (peranan postgres).
-- Backup dahulu. Jika mana-mana bahagian gagal, keseluruhan transaksi rollback.
-- ============================================================================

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

