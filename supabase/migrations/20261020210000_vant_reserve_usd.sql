-- Phase 14 — VANT Reserve sebagai dompet USD + Dodo Payments reconciliation
--
-- Model akaun:
--   * vant_reserve  : USD (numeric 20,2). Ini dompet tunai pengguna.
--   * core_node     : kredit integer (tidak berubah).
--   * alpha_vault   : kredit integer (tidak berubah).
--   * settlement_vault: USD (tidak berubah).
--
-- Kadar tetap: $1.00 = 50 kredit.
--
-- Pindahan:
--   * vant_reserve -> core_node  : input USD, minimum $5.00 (250 kredit).
--   * vant_reserve -> alpha_vault: input USD, minimum $10.00 (500 kredit).
--   * alpha_vault -> vant_reserve: input kredit, ditukar pada 50 kredit = $1.00.
--
-- Top-up:
--   * NOWPayments: tambah amount_usd (harga pakej sebelum tax/fee) ke vant_reserve.
--   * Dodo: tambah subtotal sebelum tax/fee ke vant_reserve melalui dodo_topup().
--
-- Migration ini idempotent dan boleh dijalankan semula.

begin;

-- 1. VANT Reserve: integer credits -> USD numeric.
alter table public.treasury
  alter column vant_reserve type numeric(20,2)
  using vant_reserve::numeric(20,2);

alter table public.treasury
  alter column vant_reserve set default 0;

comment on column public.treasury.vant_reserve is
  'Dompet tunai VANT Reserve dalam USD. Kadar tukaran ke kredit: $1 = 50 kredit.';

-- 2. Jadual pembayaran Dodo (idempotency + jejak tax/fee).
create table if not exists public.dodo_payments (
  payment_id   text primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  amount_usd   numeric(20,2) not null check (amount_usd >= 2),
  total_usd    numeric(20,2) not null,
  tax_usd      numeric(20,2) not null default 0,
  currency     text not null default 'USD',
  status       text not null default 'succeeded',
  raw          jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists dodo_payments_user_created_idx
  on public.dodo_payments (user_id, created_at desc);

alter table public.dodo_payments enable row level security;

revoke all on public.dodo_payments from public, anon, authenticated;
grant all on public.dodo_payments to service_role;

-- 3. NOWPayments: kredit USD (bukan kredit) ke VANT Reserve.
create or replace function public.credit_topup(
  p_payment_id text,
  p_order_id text,
  p_status text,
  p_raw jsonb
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_intent public.payment_intents;
  v_count integer := 0;
begin
  if p_payment_id is null or p_payment_id = '' then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  select * into v_intent from public.payment_intents where order_id = p_order_id;
  if not found then
    raise exception 'unknown_order' using errcode = 'P0002';
  end if;

  if v_intent.amount_usd is null or v_intent.amount_usd < 2 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  insert into public.payments (payment_id, order_id, user_id, credits, amount_usd, status, raw)
  values (p_payment_id, p_order_id, v_intent.user_id, v_intent.credits, v_intent.amount_usd, p_status, p_raw)
  on conflict (payment_id) do nothing;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    return false; -- sudah diproses (idempotent)
  end if;

  insert into public.treasury (user_id) values (v_intent.user_id)
  on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + v_intent.amount_usd,
        updated_at = now()
    where user_id = v_intent.user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_intent.user_id,
    'vant_reserve',
    v_intent.amount_usd,
    'topup',
    'NOWPayments ' || p_payment_id || ' (USD ' || to_char(v_intent.amount_usd, 'FM999999990.00') || ')'
  );

  update public.payment_intents set status = 'paid' where order_id = p_order_id;

  return true;
end;
$function$;

revoke execute on function public.credit_topup(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.credit_topup(text, text, text, jsonb) to service_role;

-- 4. Admin credit: VANT Reserve boleh terima USD perpuluhan; kredit lain kekal integer.
create or replace function public.treasury_admin_credit(
  p_user uuid,
  p_wallet text,
  p_amount numeric,
  p_type text,
  p_description text default null
)
returns public.treasury
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_row public.treasury;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_wallet not in ('vant_reserve', 'core_node', 'alpha_vault', 'settlement_vault') then
    raise exception 'invalid_wallet' using errcode = '22023';
  end if;

  -- VANT Reserve dan Settlement Vault adalah USD (2 perpuluhan).
  -- Core Node dan Alpha Vault kekal kredit integer.
  if p_wallet in ('core_node', 'alpha_vault') and p_amount <> trunc(p_amount) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_wallet in ('vant_reserve', 'settlement_vault') and p_amount <> round(p_amount, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  insert into public.treasury (user_id) values (p_user) on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + case when p_wallet = 'vant_reserve' then p_amount else 0 end,
        core_node = core_node + case when p_wallet = 'core_node' then p_amount::integer else 0 end,
        alpha_vault = alpha_vault + case when p_wallet = 'alpha_vault' then p_amount::integer else 0 end,
        settlement_vault = settlement_vault + case when p_wallet = 'settlement_vault' then p_amount else 0 end,
        updated_at = now()
    where user_id = p_user
    returning * into v_row;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_user, p_wallet, p_amount, p_type, p_description);

  return v_row;
end;
$function$;

-- 5. Pindahan dengan unit yang jelas:
--    - sumber vant_reserve: p_amount dalam USD
--    - sumber alpha_vault : p_amount dalam kredit
create or replace function public.treasury_transfer(
  p_from text,
  p_to text,
  p_amount numeric
)
returns public.treasury
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_row public.treasury;
  v_usd numeric(20,2);
  v_credits integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  -- Whitelist ketat: kredit Core Node TIDAK boleh masuk Alpha Vault
  if not (
    (p_from = 'vant_reserve' and p_to = 'core_node') or
    (p_from = 'vant_reserve' and p_to = 'alpha_vault') or
    (p_from = 'alpha_vault' and p_to = 'vant_reserve')
  ) then
    raise exception 'transfer_not_allowed' using errcode = '42501';
  end if;

  if p_from = 'vant_reserve' then
    -- Input USD, maksimum 2 perpuluhan.
    if p_amount <> round(p_amount, 2) then
      raise exception 'invalid_amount: Amount must have at most 2 decimal places' using errcode = '22023';
    end if;

    if p_to = 'core_node' and p_amount < 5.00 then
      raise exception 'minimum_core_transfer: Minimum transfer to Core Node is 250 credits ($5.00)' using errcode = '22023';
    end if;

    if p_to = 'alpha_vault' and p_amount < 10.00 then
      raise exception 'minimum_vault_transfer: Minimum transfer to Alpha Vault is 500 credits ($10.00)' using errcode = '22023';
    end if;

    -- $1 = 50 kredit. Jumlah USD mesti menghasilkan kredit bulat.
    if (p_amount * 50) <> trunc(p_amount * 50) then
      raise exception 'invalid_amount: Amount must convert to whole credits (multiples of $0.02)' using errcode = '22023';
    end if;

    v_usd := p_amount;
    v_credits := (p_amount * 50)::integer;
  else
    -- Sumber alpha_vault: input kredit integer.
    if p_amount <> trunc(p_amount) then
      raise exception 'invalid_amount: Alpha Vault amount must be whole credits' using errcode = '22023';
    end if;

    v_credits := p_amount::integer;
    v_usd := round(p_amount::numeric / 50.0, 2);
  end if;

  select * into v_row from public.treasury where user_id = v_user for update;
  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if p_from = 'vant_reserve' and v_row.vant_reserve < v_usd then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  if p_from = 'alpha_vault' and v_row.alpha_vault < v_credits then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  update public.treasury
    set vant_reserve = vant_reserve
          + case when p_to = 'vant_reserve' then v_usd else 0 end
          - case when p_from = 'vant_reserve' then v_usd else 0 end,
        core_node = core_node
          + case when p_to = 'core_node' then v_credits else 0 end
          - case when p_from = 'core_node' then v_credits else 0 end,
        alpha_vault = alpha_vault
          + case when p_to = 'alpha_vault' then v_credits else 0 end
          - case when p_from = 'alpha_vault' then v_credits else 0 end,
        updated_at = now()
    where user_id = v_user
    returning * into v_row;

  if p_from = 'vant_reserve' then
    insert into public.ledger (user_id, wallet, amount, type, description)
    values
      (v_user, 'vant_reserve', -v_usd, 'transfer_out',
       'Transfer to ' || p_to || ' (' || v_credits || ' credits @ $1 = 50)'),
      (v_user, p_to, v_credits, 'transfer_in',
       'Transfer from vant_reserve (' || v_credits || ' credits)');
  else
    insert into public.ledger (user_id, wallet, amount, type, description)
    values
      (v_user, 'alpha_vault', -v_credits, 'transfer_out',
       'Transfer to vant_reserve (' || v_credits || ' credits)'),
      (v_user, 'vant_reserve', v_usd, 'transfer_in',
       'Transfer from alpha_vault (' || v_credits || ' credits @ $1 = 50)');
  end if;

  return v_row;
end;
$function$;

revoke execute on function public.treasury_transfer(text, text, numeric) from public, anon;
grant execute on function public.treasury_transfer(text, text, numeric) to authenticated, service_role;

-- 6. Wrapper RPC yang dinamakan (kontrak API untuk frontend).
create or replace function public.transfer_reserve_to_core(p_amount numeric)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('vant_reserve', 'core_node', p_amount);
$function$;

create or replace function public.transfer_reserve_to_vault(p_amount numeric)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('vant_reserve', 'alpha_vault', p_amount);
$function$;

create or replace function public.transfer_vault_to_reserve(p_amount integer)
returns public.treasury
language sql
security invoker
set search_path to 'public'
as $function$
  select public.treasury_transfer('alpha_vault', 'vant_reserve', p_amount::numeric);
$function$;

revoke execute on function public.transfer_reserve_to_core(numeric) from public, anon;
revoke execute on function public.transfer_reserve_to_vault(numeric) from public, anon;
revoke execute on function public.transfer_vault_to_reserve(integer) from public, anon;
grant execute on function public.transfer_reserve_to_core(numeric) to authenticated, service_role;
grant execute on function public.transfer_reserve_to_vault(numeric) to authenticated, service_role;
grant execute on function public.transfer_vault_to_reserve(integer) to authenticated, service_role;

-- 7. Dodo top-up: idempotent, exactly the pre-tax subtotal in USD.
create or replace function public.dodo_topup(
  p_payment_id text,
  p_user_id uuid,
  p_amount_usd numeric,
  p_total_usd numeric,
  p_tax_usd numeric,
  p_currency text,
  p_raw jsonb
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_count integer := 0;
  v_tax numeric(20,2);
begin
  if p_payment_id is null or p_payment_id = '' then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user' using errcode = '22023';
  end if;

  if p_currency is null or upper(p_currency) <> 'USD' then
    raise exception 'unsupported_currency' using errcode = '22023';
  end if;

  if p_amount_usd is null or p_amount_usd < 2 then
    raise exception 'invalid_amount: Minimum top-up is $2.00' using errcode = '22023';
  end if;

  if p_amount_usd <> round(p_amount_usd, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_total_usd is null or p_total_usd < p_amount_usd then
    raise exception 'invalid_total' using errcode = '22023';
  end if;

  v_tax := coalesce(p_tax_usd, round(p_total_usd - p_amount_usd, 2));
  if v_tax < 0 then
    v_tax := 0;
  end if;

  insert into public.dodo_payments (
    payment_id, user_id, amount_usd, total_usd, tax_usd, currency, status, raw
  ) values (
    p_payment_id, p_user_id, p_amount_usd, p_total_usd, v_tax, upper(p_currency), 'succeeded', p_raw
  )
  on conflict (payment_id) do nothing;

  get diagnostics v_count = row_count;
  if v_count = 0 then
    return false; -- sudah diproses (idempotent)
  end if;

  insert into public.treasury (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  update public.treasury
    set vant_reserve = vant_reserve + p_amount_usd,
        updated_at = now()
    where user_id = p_user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    p_user_id,
    'vant_reserve',
    p_amount_usd,
    'topup_dodo_usd',
    'Dodo ' || p_payment_id
      || ' (subtotal $' || to_char(p_amount_usd, 'FM999999990.00')
      || ', tax $' || to_char(v_tax, 'FM999999990.00')
      || ', total $' || to_char(p_total_usd, 'FM999999990.00') || ')'
  );

  return true;
end;
$function$;

revoke execute on function public.dodo_topup(text, uuid, numeric, numeric, numeric, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.dodo_topup(text, uuid, numeric, numeric, numeric, text, jsonb)
  to service_role;

-- 8. Admin add credits: VANT Reserve dalam USD (2 perpuluhan).
--    Kolum lain tidak terjejas. Had $1,000,000 setiap panggilan.
create or replace function public.admin_add_credits(
  p_user_id uuid,
  p_amount numeric,
  p_reason text
)
returns table (
  ledger_id uuid,
  ledger_created_at timestamptz,
  target_user_id uuid,
  profile_email text,
  profile_display_name text,
  profile_role text,
  profile_created_at timestamptz,
  balance_before numeric,
  balance_after numeric,
  out_vant_reserve numeric,
  out_core_node numeric,
  out_alpha_vault numeric,
  out_settlement_vault numeric
)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_before numeric;
  v_after numeric;
  v_treasury public.treasury%rowtype;
  v_ledger_id uuid;
  v_ledger_created_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  -- VANT Reserve ialah USD: positif, maksimum 2 perpuluhan.
  if p_amount is null
     or p_amount <= 0
     or p_amount <> round(p_amount, 2) then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_amount > 1000000 then
    raise exception 'amount_too_large' using errcode = '22023';
  end if;

  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  insert into public.treasury (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury from public.treasury
  where user_id = p_user_id for update;

  v_before := v_treasury.vant_reserve;
  v_after := v_before + p_amount;

  update public.treasury
    set vant_reserve = v_after,
        updated_at = now()
    where user_id = p_user_id;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_user_id, 'vant_reserve', p_amount, 'adjustment', v_reason)
  returning id, created_at into v_ledger_id, v_ledger_created_at;

  perform public.admin_audit_write(
    p_action => 'credits.add',
    p_target_type => 'profile',
    p_target_id => p_user_id::text,
    p_amount => p_amount,
    p_currency => 'USD',
    p_before => jsonb_build_object('vant_reserve', v_before),
    p_after => jsonb_build_object('vant_reserve', v_after, 'ledger_id', v_ledger_id),
    p_reason => v_reason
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
end;
$function$;

revoke execute on function public.admin_add_credits(uuid, numeric, text) from public, anon;
grant execute on function public.admin_add_credits(uuid, numeric, text) to authenticated, service_role;

commit;
