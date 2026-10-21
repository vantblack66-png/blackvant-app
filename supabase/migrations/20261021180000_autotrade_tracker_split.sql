-- ============================================================================
-- BlackVant · Auto-Trade — Pisahkan Tracker daripada Settlement Vault
-- Fail: supabase/migrations/20261021180000_autotrade_tracker_split.sql
--
-- Perubahan:
--   1. treasury.auto_trade_tracker_usd (USD, numeric 20,2) — tracker P&L
--      Auto-Trade sahaja. NON-WITHDRAWABLE.
--   2. treasury.settlement_vault kembali menjadi wallet komisen Affiliate
--      (tidak bercampur dengan P&L Auto-Trade).
--   3. auto_trade_close_position kemas kini tracker baru + ledger wallet
--      'auto_trade_tracker'.
--   4. get_position dan get_auto_trade_status pulangkan tracker baru.
--   5. ledger.wallet check dibuka untuk 'auto_trade_tracker'.
--
-- Nota: baki sejarah dalam settlement_vault (jika ada) TIDAK dipindahkan
-- secara automatik kerana ia bercampur dengan komisen Affiliate. Live ketika
-- migrasi ini: 0 posisi, 0 akaun, settlement_vault 0.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Kolum tracker baru
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.treasury
  add column if not exists auto_trade_tracker_usd numeric(20, 2) not null default 0;

comment on column public.treasury.auto_trade_tracker_usd is
  'Tracker P&L Auto-Trade (USD, non-withdrawable). Berasingan daripada settlement_vault (komisen Affiliate).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Benarkan wallet baru dalam ledger
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.ledger drop constraint if exists ledger_wallet_check;
alter table public.ledger
  add constraint ledger_wallet_check
  check (wallet in ('vant_reserve', 'core_node', 'alpha_vault', 'settlement_vault', 'auto_trade_tracker'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Tutup posisi: tulis ke tracker baru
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

  select t.auto_trade_tracker_usd into v_trader_balance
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
       set auto_trade_tracker_usd = t.auto_trade_tracker_usd + round(v_net, 2),
           updated_at = now()
     where t.user_id = p_user_id
     returning t.auto_trade_tracker_usd into v_trader_balance;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      p_user_id,
      'auto_trade_tracker',
      round(v_net, 2),
      case when v_net > 0 then 'auto_trade_profit' else 'adjustment' end,
      left(
        case when v_net > 0 then 'Auto-trade profit tracker · ' else 'Auto-trade loss tracker · ' end
        || v_pos.symbol || ' · ' || v_pos.signal_id, 300
      )
    );
  else
    select t.auto_trade_tracker_usd into v_trader_balance
    from public.treasury t
    where t.user_id = p_user_id;
  end if;

  return query
    select v_pos.id, 'closed', v_gross, v_net, v_fee, v_trader,
           coalesce(v_trader_balance, 0), coalesce(v_platform_balance, 0),
           false, v_closed_at, v_incomplete;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. get_position: pulangkan baki tracker baru
-- ─────────────────────────────────────────────────────────────────────────────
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
           coalesce(t.auto_trade_tracker_usd, 0), p.fee_incomplete
    from public.auto_trade_positions p
    left join public.treasury t on t.user_id = p.user_id
    where p.id = p_position_id;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Status UI: settlement_vault (affiliate) + auto_trade_tracker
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
  out_high_water_mark_usd    numeric,
  out_auto_trade_tracker_usd numeric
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
  v_settlement numeric := 0;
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

  select coalesce(t.alpha_vault, 0), coalesce(t.vant_reserve, 0),
         coalesce(t.settlement_vault, 0), coalesce(t.auto_trade_tracker_usd, 0)
    into v_alpha, v_vant, v_settlement, v_tracker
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
      coalesce(v_settlement, 0),
      coalesce(v_realized, 0),
      coalesce(v_hwm, 0),
      coalesce(v_tracker, 0);
end $$;

revoke all on function public.get_auto_trade_status() from public, anon;
grant execute on function public.get_auto_trade_status() to authenticated, service_role;

comment on function public.get_auto_trade_status() is
  'Status auto-trade: akses, kunci, alpha vault, tracker P&L, HWM, unpaid fee, can_open_trade.';

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select user_id, auto_trade_tracker_usd, settlement_vault from public.treasury;
-- select * from public.auto_trade_accounts;
