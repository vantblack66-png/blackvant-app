-- ============================================================================
-- BlackVant · Auto-Trade — High-Water Mark, Fee Fix & Auto-Settlement
-- Fail: supabase/migrations/20261021150000_autotrade_hwm_fee_fix.sql
--
-- Perubahan:
--   1. auto_trade_accounts: realized_pnl_usd + high_water_mark_usd per user.
--   2. Fee 30% hanya atas kenaikan ekuiti MELEBIHI high-water mark.
--      Pulih dari kerugian / break-even tidak dicaj.
--   3. settlement_vault = TRACKER P&L bersih (100%), bukan wallet boleh keluar.
--      Credit 100% net P&L; fee 30% kekal sebagai receivable berasingan.
--   4. fee_incomplete tidak lagi mengunci fee kepada 0: komisen exchange
--      dianggarkan pada kadar entry (fallback 0.10% taker) dan ditanda
--      fee_estimated=true.
--   5. Trigger auto-settle: bila VANT Reserve naik (top-up), hutang fee
--      diselesaikan secara automatik (all-or-nothing) dan platform vault
--      dikreditkan.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('public.auto_trade_fee_charges') is null then
    raise exception 'fee_charges_missing';
  end if;
  if to_regclass('public.auto_trade_positions') is null then
    raise exception 'auto_trade_positions_missing';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Akaun auto-trade per user (equity + high-water mark)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_accounts (
  user_id             uuid primary key references public.profiles(id) on delete cascade,
  realized_pnl_usd    numeric(20, 8) not null default 0,
  high_water_mark_usd numeric(20, 8) not null default 0,
  updated_at          timestamptz not null default now()
);

alter table public.auto_trade_accounts enable row level security;
revoke all on table public.auto_trade_accounts from public, anon, authenticated;
grant all on table public.auto_trade_accounts to service_role;

comment on table public.auto_trade_accounts is
  'Equity tracker Auto-Trade: realized P&L kumulatif + high-water mark. Fee 30% hanya atas kenaikan melebihi HWM.';

-- Backfill untuk posisi yang sudah closed (jika ada).
with closed as (
  select user_id,
         coalesce(net_pnl_usd, 0) as pnl,
         sum(coalesce(net_pnl_usd, 0)) over (
           partition by user_id order by closed_at nulls last, id
         ) as cum
  from public.auto_trade_positions
  where status = 'closed'
)
insert into public.auto_trade_accounts (user_id, realized_pnl_usd, high_water_mark_usd)
select user_id,
       round(sum(pnl), 8),
       greatest(0::numeric, round(max(cum), 8))
from closed
group by user_id
on conflict (user_id) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Tanda estimate pada posisi
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.auto_trade_positions
  add column if not exists fee_estimated boolean not null default false;

comment on column public.auto_trade_positions.fee_estimated is
  'True jika exit/entry fee exchange dianggarkan kerana komisen asal tidak dapat ditukar kepada USD.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Tutup posisi: HWM + tracker 100% + fee receivable
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_close_position(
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
  v_entry_fee       numeric(20, 8);
  v_exit_fee        numeric(20, 8);
  v_fee_estimated   boolean := false;
  v_entry_notional  numeric(20, 8);
  v_exchange_rate   numeric(20, 12);
  v_prev_pnl        numeric(20, 8) := 0;
  v_hwm             numeric(20, 8) := 0;
  v_new_pnl         numeric(20, 8) := 0;
  v_feeable         numeric(20, 8) := 0;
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

  -- Fee exchange: jika komisen tidak dapat ditukar kepada USD, anggar pada
  -- kadar yang sama seperti entry (fallback 0.10% taker) dan tanda estimate.
  -- Ini membetulkan bug lama yang mengunci fee kepada 0 selama-lamanya.
  v_entry_fee := coalesce(v_pos.entry_fee_usd, 0);
  v_exit_fee  := coalesce(p_exit_fee_usd, 0);
  v_entry_notional := v_pos.entry_price * v_pos.quantity;

  if v_incomplete then
    v_exchange_rate := case
      when v_entry_notional > 0 and v_pos.entry_fee_usd > 0
        then v_pos.entry_fee_usd / v_entry_notional
      else 0.001
    end;

    if v_entry_fee = 0 and v_entry_notional > 0 then
      v_entry_fee := round(v_entry_notional * v_exchange_rate, 8);
      v_fee_estimated := true;
    end if;

    if v_exit_fee = 0 and p_exit_price * v_pos.quantity > 0 then
      v_exit_fee := round(p_exit_price * v_pos.quantity * v_exchange_rate, 8);
      v_fee_estimated := true;
    end if;
  end if;

  v_net := round(v_gross - v_entry_fee - v_exit_fee, 8);

  -- High-water mark: fee 30% hanya atas kenaikan ekuiti melebihi puncak lama.
  -- Pulih dari kerugian (break-even) tidak dicaj.
  insert into public.auto_trade_accounts (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select a.realized_pnl_usd, a.high_water_mark_usd
    into v_prev_pnl, v_hwm
  from public.auto_trade_accounts a
  where a.user_id = p_user_id
  for update;

  v_new_pnl := round(coalesce(v_prev_pnl, 0) + v_net, 8);
  v_feeable := greatest(0::numeric, v_new_pnl - greatest(coalesce(v_hwm, 0), 0::numeric));

  if v_feeable > 0 then
    v_fee := round(v_feeable * v_pos.fee_rate, 8);
    v_fee := least(v_fee, v_feeable);
    v_fee := round(v_fee, 2);
  else
    v_fee := 0;
  end if;

  v_trader := case when v_net > 0 then round(v_net - v_fee, 8) else 0 end;

  update public.auto_trade_accounts a
     set realized_pnl_usd = v_new_pnl,
         high_water_mark_usd = greatest(a.high_water_mark_usd, v_new_pnl),
         updated_at = now()
   where a.user_id = p_user_id;

  v_closed_at := now();

  update public.auto_trade_positions p
     set status = 'closed',
         exit_price = p_exit_price,
         exit_fee_usd = v_exit_fee,
         gross_pnl_usd = v_gross,
         net_pnl_usd = v_net,
         performance_fee_usd = v_fee,
         trader_share_usd = v_trader,
         fee_incomplete = v_incomplete,
         fee_estimated = v_fee_estimated,
         close_reason = p_close_reason,
         closed_at = v_closed_at,
         updated_at = now()
   where p.id = v_pos.id;

  -- 30% → receivable pengguna. Platform vault TIDAK dinaikkan di sini:
  -- duit masih di Binance (kunci tanpa withdraw), jadi fee belum dikutip.
  -- Vault hanya naik dalam pay_auto_trade_fees() selepas user bayar.
  if v_fee > 0 then
    insert into public.auto_trade_fee_charges (user_id, position_id, amount_usd)
    values (p_user_id, v_pos.id, v_fee)
    on conflict (position_id) do nothing;

    insert into public.platform_ledger (
      entry_type, user_id, position_id, amount_usd, description
    ) values (
      'performance_fee', p_user_id, v_pos.id, v_fee,
      left('Auto-trade performance fee 30% (accrued) · ' || v_pos.symbol || ' · ' || v_pos.signal_id, 300)
    );
  end if;

  select v.balance_usd into v_platform_balance
  from public.platform_settlement_vault v
  where v.id = 'blackvant';

  -- Tracker Auto-Trade (NON-WITHDRAWABLE): kredit 100% P&L bersih.
  -- Fee 30% TIDAK ditolak di sini; ia direkod sebagai receivable dan
  -- dibayar dari VANT Reserve. Tracker = prestasi sebenar di Binance.
  if round(v_net, 2) <> 0 then
    insert into public.treasury (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

    update public.treasury t
       set settlement_vault = t.settlement_vault + round(v_net, 2),
           updated_at = now()
     where t.user_id = p_user_id
     returning t.settlement_vault into v_trader_balance;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      p_user_id,
      'settlement_vault',
      round(v_net, 2),
      case when v_net > 0 then 'auto_trade_profit' else 'adjustment' end,
      left(
        case when v_net > 0 then 'Auto-trade profit tracker · ' else 'Auto-trade loss tracker · ' end
        || v_pos.symbol || ' · ' || v_pos.signal_id, 300
      )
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

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Status UI: tracker + HWM + unpaid fee
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.get_auto_trade_status();

create or replace function public.get_auto_trade_status()
returns table (
  out_has_access             boolean,
  out_subscription_expires_at timestamptz,
  out_key_connected          boolean,
  out_key_hint               text,
  out_key_fingerprint        text,
  out_key_permissions        jsonb,
  out_alpha_vault            numeric,
  out_credits_per_signal     integer,
  out_open_positions         integer,
  out_unpaid_fee_usd         numeric,
  out_vant_reserve           numeric,
  out_can_open_trade         boolean,
  out_settlement_vault       numeric,
  out_realized_pnl_usd       numeric,
  out_high_water_mark_usd    numeric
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
  v_vant numeric := 0;
  v_tracker numeric := 0;
  v_unpaid numeric := 0;
  v_realized numeric := 0;
  v_hwm numeric := 0;
  v_open integer := 0;
  v_active boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  select * into v_key from public.binance_api_keys k where k.user_id = v_uid;

  select coalesce(t.alpha_vault, 0), coalesce(t.vant_reserve, 0), coalesce(t.settlement_vault, 0)
    into v_alpha, v_vant, v_tracker
  from public.treasury t
  where t.user_id = v_uid;

  select coalesce(a.realized_pnl_usd, 0), coalesce(a.high_water_mark_usd, 0)
    into v_realized, v_hwm
  from public.auto_trade_accounts a
  where a.user_id = v_uid;

  select coalesce(sum(c.amount_usd), 0) into v_unpaid
  from public.auto_trade_fee_charges c
  where c.user_id = v_uid and c.status = 'unpaid';

  select count(*)::integer into v_open
  from public.auto_trade_positions p
  where p.user_id = v_uid and p.status = 'open';

  v_active := coalesce(v_profile.has_auto_trade_access, false)
              and v_profile.subscription_expires_at is not null
              and v_profile.subscription_expires_at > now();

  return query
    select
      v_active,
      v_profile.subscription_expires_at,
      v_key.user_id is not null and v_key.revoked_at is null,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.key_hint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.api_key_fingerprint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.permissions else null end,
      coalesce(v_alpha, 0),
      5,
      coalesce(v_open, 0),
      coalesce(v_unpaid, 0),
      coalesce(v_vant, 0),
      v_active and coalesce(v_unpaid, 0) = 0,
      coalesce(v_tracker, 0),
      coalesce(v_realized, 0),
      coalesce(v_hwm, 0);
end $$;

revoke all on function public.get_auto_trade_status() from public, anon;
grant execute on function public.get_auto_trade_status() to authenticated, service_role;

comment on function public.get_auto_trade_status() is
  'Status auto-trade: akses, kunci, alpha vault, tracker P&L, HWM, unpaid fee, can_open_trade.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Auto-settle hutang fee apabila VANT Reserve naik (top-up)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_settle_fees_on_topup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_due numeric(20, 2) := 0;
begin
  if new.vant_reserve is null or old.vant_reserve is null then
    return new;
  end if;

  -- Hanya bila baki naik (top-up/credit), bukan semasa transfer keluar.
  if new.vant_reserve <= old.vant_reserve then
    return new;
  end if;

  select coalesce(sum(c.amount_usd), 0)::numeric(20, 2) into v_due
  from public.auto_trade_fee_charges c
  where c.user_id = new.user_id
    and c.status = 'unpaid';

  -- All-or-nothing: jangan potong separuh dan tinggalkan baki yang mengelirukan.
  if v_due <= 0 or new.vant_reserve < v_due then
    return new;
  end if;

  new.vant_reserve := new.vant_reserve - v_due;

  update public.auto_trade_fee_charges c
     set status = 'settled',
         settled_at = now(),
         settled_by = 'vant_reserve_topup'
   where c.user_id = new.user_id
     and c.status = 'unpaid';

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    new.user_id, 'vant_reserve', -v_due, 'adjustment',
    left('Auto-trade performance fee settlement (auto top-up) · USD ' || v_due::text, 300)
  );

  insert into public.platform_settlement_vault (id, balance_usd)
  values ('blackvant', 0)
  on conflict (id) do nothing;

  update public.platform_settlement_vault v
     set balance_usd = v.balance_usd + v_due,
         updated_at = now()
   where v.id = 'blackvant';

  return new;
end $$;

drop trigger if exists treasury_auto_settle_fees on public.treasury;
create trigger treasury_auto_settle_fees
  before update of vant_reserve on public.treasury
  for each row
  execute function public.auto_trade_settle_fees_on_topup();

comment on function public.auto_trade_settle_fees_on_topup() is
  'Top-up VANT Reserve -> auto settle semua performance fee unpaid (all-or-nothing).';

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select * from public.auto_trade_accounts;
-- select status, count(*), sum(amount_usd) from public.auto_trade_fee_charges group by status;
-- select user_id, settlement_vault from public.treasury where settlement_vault <> 0;
