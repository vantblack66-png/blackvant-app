-- ============================================================================
-- BlackVant · bot_start() menerima kesemua 42 pasaran platform
-- Fail: supabase/migrations/20261022140000_bot_start_asset_whitelist_42.sql
--
-- Masalah: `public.bot_start()` di production menyimpan whitelist aset sendiri
-- yang hanya membenarkan 12 simbol. Constraint `active_bots_asset_check` sahaja
-- TIDAK cukup — RPC ini menolak TONUSD, GBPJPY dan 28 aset platform lain dengan
-- `invalid_asset` sebelum baris sempat dimasukkan.
--
-- Pembetulan: `create or replace` fungsi yang sama (signature, SECURITY DEFINER,
-- search_path dan grant sedia ada dikekalkan) dengan senarai 42 aset yang selaras
-- dengan constraint `active_bots_asset_check`.
--
-- Nota: TIADA perubahan pada logik kredit/treasury/ledger. Hanya whitelist aset.
-- ============================================================================

create or replace function public.bot_start(
  p_strategy text,
  p_allocated integer,
  p_asset text,
  p_entry_price numeric
)
returns public.active_bots
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_row public.active_bots;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_strategy not in ('safe_haven', 'momentum_scalper', 'degen_alpha') then
    raise exception 'invalid_strategy' using errcode = '22023';
  end if;

  -- 42 pasaran platform — selaras dengan active_bots_asset_check.
  if p_asset not in (
    -- Logam
    'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'COPPERUSD',
    -- Tenaga
    'WTIUSD', 'BRENTUSD', 'NATGASUSD',
    -- Forex (Binance Futures)
    'USDBRLUSD',
    -- Forex major (Twelve Data)
    'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY',
    -- Indeks & saham
    'SPYUSD', 'QQQUSD', 'NVDAUSD',
    -- Kripto
    'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
    'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
    'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD',
    'PEPEUSD', 'TONUSD'
  ) then
    raise exception 'invalid_asset' using errcode = '22023';
  end if;

  if p_allocated is null or p_allocated <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_entry_price is null or p_entry_price <= 0 then
    raise exception 'invalid_price' using errcode = '22023';
  end if;

  if exists (select 1 from public.active_bots where user_id = v_user) then
    raise exception 'bot_already_active' using errcode = '23505';
  end if;

  select alpha_vault into v_balance
  from public.treasury
  where user_id = v_user
  for update;

  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if v_balance < p_allocated then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  update public.treasury
    set alpha_vault = alpha_vault - p_allocated,
        updated_at = now()
    where user_id = v_user;

  insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
  values (v_user, p_strategy, p_allocated, p_entry_price, p_asset)
  returning * into v_row;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (v_user, 'alpha_vault', -p_allocated, 'bot_start',
          'Bot ' || p_strategy || ' @ ' || p_asset);

  return v_row;
end;
$function$;

-- Fungsi sedia ada sudah mempunyai grant; CREATE OR REPLACE mengekalkannya.
-- Ulang grant secara eksplisit supaya environment baharu juga betul.
revoke all on function public.bot_start(text, integer, text, numeric) from public, anon;
grant execute on function public.bot_start(text, integer, text, numeric) to authenticated;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select p.oid::regprocedure, p.prosecdef, p.proconfig
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname = 'bot_start';
--
-- Ujian (jangan commit):
-- begin;
--   select public.bot_start('safe_haven', 10, 'GBPJPY', 210.32);
-- rollback;
