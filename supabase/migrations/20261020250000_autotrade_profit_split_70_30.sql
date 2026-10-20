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
