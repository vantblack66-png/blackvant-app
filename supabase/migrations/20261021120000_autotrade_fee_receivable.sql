-- ============================================================================
-- BlackVant · Auto-Trade — Performance Fee Receivable + Trading Gate
-- Fail: supabase/migrations/20261021120000_autotrade_fee_receivable.sql
--
-- Model (dipilih Founder):
--   * 30% performance fee direkod sebagai RECEIVABLE (hutang pengguna), bukan
--     cash. Kunci Binance tanpa Withdraw tidak boleh memindahkan USD, jadi
--     platform_settlement_vault TIDAK dinaikkan semasa posisi ditutup.
--   * User bayar dari VANT Reserve (dompet USD yang platform pegang) melalui
--     RPC pay_auto_trade_fees(). Barulah cash masuk platform vault.
--   * Selagi ada fee 'unpaid', auto_trade_charge_signal() menolak signal BUY
--     (trade baharu). SELL dibenarkan supaya posisi boleh ditutup.
--   * get_auto_trade_status() dedah unpaid fee + can_open_trade untuk UI.
--
-- Idempotent: create table if not exists, create or replace, drop/create RPC
-- status (return type berubah).
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('public.auto_trade_positions') is null then
    raise exception 'auto_trade_engine_missing';
  end if;
  if to_regclass('public.treasury') is null then
    raise exception 'treasury_missing';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'treasury'
      and column_name = 'vant_reserve'
  ) then
    raise exception 'vant_reserve_missing';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Jadual receivable (satu baris per posisi)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_fee_charges (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  position_id uuid not null unique references public.auto_trade_positions(id) on delete cascade,
  amount_usd  numeric(20, 2) not null,
  status      text not null default 'unpaid',
  created_at  timestamptz not null default now(),
  settled_at  timestamptz,
  settled_by  text,
  constraint auto_trade_fee_charges_amount check (amount_usd > 0),
  constraint auto_trade_fee_charges_status check (status in ('unpaid', 'settled', 'waived')),
  constraint auto_trade_fee_charges_settled
    check ((status = 'unpaid' and settled_at is null)
        or (status <> 'unpaid' and settled_at is not null))
);

create index if not exists auto_trade_fee_charges_unpaid_idx
  on public.auto_trade_fee_charges (user_id)
  where status = 'unpaid';

alter table public.auto_trade_fee_charges enable row level security;

revoke all on table public.auto_trade_fee_charges from public, anon, authenticated;
grant select on table public.auto_trade_fee_charges to authenticated;
grant all on table public.auto_trade_fee_charges to service_role;

drop policy if exists auto_trade_fee_charges_select_own on public.auto_trade_fee_charges;
create policy auto_trade_fee_charges_select_own
  on public.auto_trade_fee_charges
  for select
  to authenticated
  using (user_id = auth.uid());

comment on table public.auto_trade_fee_charges is
  'Performance fee 30% yang belum dikutip (receivable per posisi). status=unpaid menghalang signal BUY baharu.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Tutup posisi: rekod receivable, jangan naikkan platform cash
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
    -- Bil USD dalam sen supaya jumlah receivable = jumlah yang direkod.
    v_fee := round(v_fee, 2);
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

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Caj signal: gate fee tertunggak (BUY sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_charge_signal(
  p_user_id   uuid,
  p_signal_id text,
  p_source    text,
  p_action    text,
  p_symbol    text,
  p_payload   jsonb default '{}'::jsonb
)
returns table (
  out_signal_id        text,
  out_credits          integer,
  out_balance_before   numeric,
  out_balance_after    numeric,
  out_already_charged  boolean,
  out_status           text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_credits constant integer := 5;
  v_role      text := public.request_role();
  v_signal    text := btrim(coalesce(p_signal_id, ''));
  v_profile   public.profiles%rowtype;
  v_treasury  public.treasury%rowtype;
  v_charge    public.auto_trade_charges%rowtype;
  v_before    numeric;
  v_after     numeric;
  v_status    text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if v_signal !~ '^[A-Za-z0-9:_-]{8,128}$' then
    raise exception 'invalid_signal_id' using errcode = '22023';
  end if;

  if p_source is null or p_source not in ('radar', 'alpha_vault') then
    raise exception 'invalid_source' using errcode = '22023';
  end if;

  if p_action is null or p_action not in ('BUY', 'SELL') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;

  if p_symbol is null or p_symbol !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'invalid_symbol' using errcode = '22023';
  end if;

  -- Blok buka posisi BAHARU jika performance fee tertunggak.
  -- SELL sentiasa dibenarkan supaya posisi sedia ada boleh ditutup.
  if p_action = 'BUY' and exists (
    select 1
    from public.auto_trade_fee_charges c
    where c.user_id = p_user_id
      and c.status = 'unpaid'
  ) then
    raise exception 'unpaid_auto_trade_fee'
      using errcode = 'P0001',
            hint = 'Selesaikan performance fee tertunggak sebelum membuka posisi baharu.';
  end if;

  -- Idempotency: signal yang sama tidak boleh dicaj dua kali.
  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = v_signal
  for update;

  if found then
    if v_charge.user_id <> p_user_id then
      raise exception 'signal_owner_mismatch'
        using errcode = '42501',
              hint = 'signal_id ini milik pengguna lain.';
    end if;

    if v_charge.refunded_at is not null then
      raise exception 'signal_already_refunded'
        using errcode = '22023',
              hint = 'Gunakan signal_id baharu untuk percubaan seterusnya.';
    end if;

    select s.status into v_status
    from public.auto_trade_signals s
    where s.signal_id = v_signal;

    -- Pulangkan baki SEMASA, bukan baki lama daripada caj asal.
    select t.alpha_vault into v_after
    from public.treasury t
    where t.user_id = p_user_id;

    return query
      select v_signal, v_charge.credits, v_charge.balance_before,
             coalesce(v_after, v_charge.balance_after), true, coalesce(v_status, 'charged');
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if not coalesce(v_profile.has_auto_trade_access, false)
     or v_profile.subscription_expires_at is null
     or v_profile.subscription_expires_at <= now() then
    raise exception 'auto_trade_access_required'
      using errcode = '42501',
            hint = 'Langganan auto-trade $19/bulan diperlukan.';
  end if;

  insert into public.treasury (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury
  from public.treasury t
  where t.user_id = p_user_id
  for update;

  v_before := v_treasury.alpha_vault;

  if v_before < c_credits then
    raise exception 'insufficient_alpha_vault'
      using errcode = 'P0001',
            hint = 'Baki Alpha Vault tidak mencukupi untuk kos API 5 kredit.';
  end if;

  v_after := v_before - c_credits;

  update public.treasury t
     set alpha_vault = v_after,
         updated_at = now()
   where t.user_id = p_user_id;

  insert into public.auto_trade_signals (
    signal_id, user_id, source, action, symbol, status, credits_charged, payload
  ) values (
    v_signal, p_user_id, p_source, p_action, p_symbol, 'charged', c_credits,
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (signal_id) do update
     set status = 'charged',
         credits_charged = excluded.credits_charged,
         error_code = null,
         payload = excluded.payload,
         updated_at = now();

  insert into public.auto_trade_charges (
    signal_id, user_id, credits, balance_before, balance_after
  ) values (
    v_signal, p_user_id, c_credits, v_before, v_after
  );

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    p_user_id, 'alpha_vault', -c_credits, 'adjustment',
    left('Auto-trade API fee · ' || v_signal, 300)
  );

  return query
    select v_signal, c_credits, v_before, v_after, false, 'charged';
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Status UI: unpaid fee + can_open_trade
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
  out_can_open_trade         boolean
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
  v_unpaid numeric := 0;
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

  select coalesce(t.alpha_vault, 0), coalesce(t.vant_reserve, 0)
    into v_alpha, v_vant
  from public.treasury t
  where t.user_id = v_uid;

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
      v_active and coalesce(v_unpaid, 0) = 0;
end $$;

revoke all on function public.get_auto_trade_status() from public, anon;
grant execute on function public.get_auto_trade_status() to authenticated, service_role;

comment on function public.get_auto_trade_status() is
  'Status auto-trade UI: akses, kunci, alpha vault, unpaid performance fee, VANT Reserve, can_open_trade.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Bayar fee tertunggak dari VANT Reserve
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.pay_auto_trade_fees()
returns table (
  out_paid_usd        numeric,
  out_vant_reserve    numeric,
  out_unpaid_fee_usd  numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_total  numeric(20, 2) := 0;
  v_vant   numeric(20, 2) := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Kunci baris treasury: semua settlement pengguna ini bersiri.
  insert into public.treasury (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select t.vant_reserve into v_vant
  from public.treasury t
  where t.user_id = v_uid
  for update;

  select coalesce(sum(c.amount_usd), 0)::numeric(20, 2) into v_total
  from public.auto_trade_fee_charges c
  where c.user_id = v_uid and c.status = 'unpaid';

  if v_total <= 0 then
    return query select 0::numeric, coalesce(v_vant, 0), 0::numeric;
    return;
  end if;

  if v_vant < v_total then
    raise exception 'insufficient_vant_reserve'
      using errcode = 'P0001',
            hint = 'Baki VANT Reserve tidak mencukupi untuk menjelaskan performance fee.';
  end if;

  update public.treasury t
     set vant_reserve = t.vant_reserve - v_total,
         updated_at = now()
   where t.user_id = v_uid
   returning t.vant_reserve into v_vant;

  update public.auto_trade_fee_charges c
     set status = 'settled',
         settled_at = now(),
         settled_by = 'vant_reserve'
   where c.user_id = v_uid
     and c.status = 'unpaid';

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_uid, 'vant_reserve', -v_total, 'adjustment',
    left('Auto-trade performance fee settlement · USD ' || v_total::text, 300)
  );

  insert into public.platform_settlement_vault (id, balance_usd)
  values ('blackvant', 0)
  on conflict (id) do nothing;

  update public.platform_settlement_vault v
     set balance_usd = v.balance_usd + v_total,
         updated_at = now()
   where v.id = 'blackvant';

  return query select v_total, coalesce(v_vant, 0), 0::numeric;
end $$;

revoke all on function public.pay_auto_trade_fees() from public, anon;
grant execute on function public.pay_auto_trade_fees() to authenticated, service_role;

comment on function public.pay_auto_trade_fees() is
  'Bayar semua performance fee tertunggak dari VANT Reserve. User sahaja (auth.uid()), tiada partial payment.';

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select status, count(*), sum(amount_usd) from public.auto_trade_fee_charges group by status;
-- select user_id, vant_reserve from public.treasury where user_id = '<uuid>';
-- select * from public.platform_settlement_vault;
