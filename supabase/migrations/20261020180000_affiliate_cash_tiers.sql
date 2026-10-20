-- ============================================================================
-- BlackVant · Affiliate 4-Tier: Credits + Cash Commission
-- Fail: supabase/migrations/20261020180000_affiliate_cash_tiers.sql
--
-- Struktur disahkan Founder (kedua-dua ganjaran):
--   Tier 1 (Direct) : +90 kredit  DAN 10% komisen tunai nilai top-up
--   Tier 2 (Squad)  : +10 kredit  DAN  3% komisen tunai
--   Tier 3 (Legion) :  +5 kredit  DAN  2% komisen tunai
--   Tier 4 (Empire) :  +2 kredit  DAN  1% komisen tunai
--
-- Kredit masuk treasury.core_node (ledger affiliate_tier1..4).
-- Komisen tunai masuk treasury.settlement_vault (ledger affiliate_cash_tier1..4).
--
-- Syarat unlock tier kekal:
--   L2: upline >= 3 referral aktif top-up
--   L3: upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif
--   L4: upline ialah Founding Affiliate
--
-- Jika syarat gagal, kedua-dua ganjaran tier itu hangus; walk tetap ke level
-- seterusnya. Idempotency: affiliate_reward_events UNIQUE (payment_id, kind) —
-- kredit dan tunai menggunakan kind berasingan, jadi IPN berulang tidak
-- menggandakan mana-mana ganjaran. Setiap update settlement_vault mengambil
-- FOR UPDATE pada baris treasury.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null
     or to_regclass('public.system_stats') is null
     or to_regclass('public.admin_audit_log') is null
     or to_regprocedure('public.pay_affiliate_tier(text,text,uuid,integer,text,text)') is null
     or to_regprocedure('public.award_founding_affiliate(uuid)') is null
     or not exists (
       select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'profiles'
         and column_name = 'has_topped_up'
     ) then
    raise exception 'affiliate_4tier_missing'
      using hint = 'Apply 20261020160000 dan 20261020170000 dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight: ledger.type mesti membenarkan jenis komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_conname text;
  v_def text;
begin
  select c.conname, pg_get_constraintdef(c.oid)
    into v_conname, v_def
  from pg_constraint c
  where c.conrelid = 'public.ledger'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ~* '"?type"?\s*(=\s*any|in\s*\()'
  limit 1;

  if v_conname is not null and (
    v_def not like '%affiliate_cash_tier1%'
    or v_def not like '%affiliate_cash_tier2%'
    or v_def not like '%affiliate_cash_tier3%'
    or v_def not like '%affiliate_cash_tier4%'
    or v_def not like '%affiliate_cash_commission%'
    or v_def not like '%affiliate_tier1%'
    or v_def not like '%affiliate_tier2%'
    or v_def not like '%affiliate_tier3%'
    or v_def not like '%affiliate_tier4%'
  ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_cash_tier1..4, affiliate_tier1..4 dan affiliate_cash_commission. Definisi: %s',
        v_conname, v_def
      );
  end if;
end $$;

do $$
declare
  v_enum_oid oid;
  v_enum_name text;
begin
  select t.oid, t.typname
    into v_enum_oid, v_enum_name
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.ledger'::regclass
    and a.attname = 'type'
    and t.typtype = 'e';

  if v_enum_oid is not null and (
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_tier4')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier4')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_cash_tier1..4, affiliate_tier1..4 dan affiliate_cash_commission pada enum %s, kemudian jalankan semula.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Benarkan jenis event komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.affiliate_reward_events'::regclass
      and contype = 'c'
      and (
        conname = 'affiliate_reward_events_kind_check'
        or pg_get_constraintdef(oid) ilike '%affiliate_topup_bonus%'
      )
  loop
    execute format('alter table public.affiliate_reward_events drop constraint %I', r.conname);
  end loop;

  alter table public.affiliate_reward_events
    add constraint affiliate_reward_events_kind_check
    check (kind in (
      'affiliate_topup_bonus',
      'affiliate_cash_commission',
      'affiliate_tier1',
      'affiliate_tier2',
      'affiliate_tier3',
      'affiliate_tier4',
      'affiliate_cash_tier1',
      'affiliate_cash_tier2',
      'affiliate_cash_tier3',
      'affiliate_cash_tier4'
    ));
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Helper: bayar komisen tunai satu tier (settlement_vault)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.pay_affiliate_cash_tier(
  p_payment_id text,
  p_order_id text,
  p_beneficiary uuid,
  p_amount numeric,
  p_kind text,
  p_description text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_amount numeric := round(coalesce(p_amount, 0), 2);
begin
  if p_beneficiary is null or v_amount <= 0 then
    return false;
  end if;

  -- Idempotency: satu payment + satu tier hanya sekali.
  insert into public.affiliate_reward_events
    (payment_id, order_id, beneficiary_id, kind, amount)
  values
    (p_payment_id, p_order_id, p_beneficiary, p_kind, v_amount)
  on conflict (payment_id, kind) do nothing;

  if not found then
    return false;
  end if;

  insert into public.treasury (user_id)
  values (p_beneficiary)
  on conflict (user_id) do nothing;

  -- FOR UPDATE pada baris treasury sebelum menambah settlement_vault.
  perform settlement_vault
  from public.treasury
  where user_id = p_beneficiary
  for update;

  update public.treasury
     set settlement_vault = settlement_vault + v_amount,
         updated_at = now()
   where user_id = p_beneficiary;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_beneficiary, 'settlement_vault', v_amount, p_kind, p_description);

  return true;
end;
$$;

revoke all on function public.pay_affiliate_cash_tier(text, text, uuid, numeric, text, text)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. apply_affiliate_rewards — 4-tier cash percentages
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.apply_affiliate_rewards(
  p_payment_id text,
  p_order_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payer uuid;
  v_amount_usd numeric;
  v_has_topped_up boolean;
  v_l1 uuid;
  v_l2 uuid;
  v_l3 uuid;
  v_l4 uuid;
  v_l1_topups integer;
  v_l2_topups integer;
  v_l3_topups integer;
  v_l3_tier2 integer;
  v_l4_founding boolean;
  v_l1_amount numeric;
  v_l2_amount numeric;
  v_l3_amount numeric;
  v_l4_amount numeric;
  v_tier1 boolean := false;
  v_tier2 boolean := false;
  v_tier3 boolean := false;
  v_tier4 boolean := false;
  v_cash_tier1 boolean := false;
  v_cash_tier2 boolean := false;
  v_cash_tier3 boolean := false;
  v_cash_tier4 boolean := false;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci pembayar; dapatkan direct referrer dan status top-up pertama.
  select p.referred_by, p.has_topped_up
    into v_l1, v_has_topped_up
  from public.profiles p
  where p.id = v_payer
  for update;

  -- Top-up pertama: tandakan aktif dan naikkan kounter referral langsung.
  if not coalesce(v_has_topped_up, false) then
    update public.profiles
       set has_topped_up = true
     where id = v_payer;

    if v_l1 is not null then
      update public.profiles
         set successful_referral_topups = successful_referral_topups + 1
       where id = v_l1
      returning successful_referral_topups into v_l1_topups;

      if coalesce(v_l1_topups, 0) >= 10 then
        perform public.award_founding_affiliate(v_l1);
      end if;
    end if;
  end if;

  if v_l1 is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Walk up dan kunci setiap upline mengikut urutan L1 → L2 → L3 → L4.
  select p.referred_by
    into v_l2
  from public.profiles p
  where p.id = v_l1
  for update;

  if v_l2 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l3, v_l2_topups
    from public.profiles p
    where p.id = v_l2
    for update;
  end if;

  if v_l3 is not null then
    select p.referred_by, p.successful_referral_topups
      into v_l4, v_l3_topups
    from public.profiles p
    where p.id = v_l3
    for update;
  end if;

  if v_l4 is not null then
    select p.is_founding_affiliate
      into v_l4_founding
    from public.profiles p
    where p.id = v_l4
    for update;
  end if;

  v_l1_amount := round(coalesce(v_amount_usd, 0) * 0.10, 2);
  v_l2_amount := round(coalesce(v_amount_usd, 0) * 0.03, 2);
  v_l3_amount := round(coalesce(v_amount_usd, 0) * 0.02, 2);
  v_l4_amount := round(coalesce(v_amount_usd, 0) * 0.01, 2);

  -- Tier 1 (Direct): +90 kredit DAN 10% tunai.
  v_tier1 := public.pay_affiliate_tier(
    p_payment_id, p_order_id, v_l1, 90,
    'affiliate_tier1', 'Affiliate Tier 1 (Direct)'
  );
  v_cash_tier1 := public.pay_affiliate_cash_tier(
    p_payment_id, p_order_id, v_l1, v_l1_amount,
    'affiliate_cash_tier1', 'Affiliate cash Tier 1 (10%)'
  );

  -- Tier 2 (Squad): +10 kredit DAN 3%, upline >= 3 referral aktif top-up.
  if v_l2 is not null and coalesce(v_l2_topups, 0) >= 3 then
    v_tier2 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l2, 10,
      'affiliate_tier2', 'Affiliate Tier 2 (Squad)'
    );
    v_cash_tier2 := public.pay_affiliate_cash_tier(
      p_payment_id, p_order_id, v_l2, v_l2_amount,
      'affiliate_cash_tier2', 'Affiliate cash Tier 2 (3%)'
    );
  end if;

  -- Tier 3 (Legion): +5 kredit DAN 2%, >= 10 Tier 1 aktif + >= 5 Tier 2 aktif.
  if v_l3 is not null and coalesce(v_l3_topups, 0) >= 10 then
    select count(*)::integer
      into v_l3_tier2
    from public.profiles t1
    join public.profiles t2 on t2.referred_by = t1.id
    where t1.referred_by = v_l3
      and t2.has_topped_up = true;

    if coalesce(v_l3_tier2, 0) >= 5 then
      v_tier3 := public.pay_affiliate_tier(
        p_payment_id, p_order_id, v_l3, 5,
        'affiliate_tier3', 'Affiliate Tier 3 (Legion)'
      );
      v_cash_tier3 := public.pay_affiliate_cash_tier(
        p_payment_id, p_order_id, v_l3, v_l3_amount,
        'affiliate_cash_tier3', 'Affiliate cash Tier 3 (2%)'
      );
    end if;
  end if;

  -- Tier 4 (Empire): +2 kredit DAN 1%, upline mesti Founding Affiliate.
  if v_l4 is not null and coalesce(v_l4_founding, false) then
    v_tier4 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l4, 2,
      'affiliate_tier4', 'Affiliate Tier 4 (Empire)'
    );
    v_cash_tier4 := public.pay_affiliate_cash_tier(
      p_payment_id, p_order_id, v_l4, v_l4_amount,
      'affiliate_cash_tier4', 'Affiliate cash Tier 4 (1%)'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'payer_id', v_payer,
    'tier1', v_tier1,
    'tier2', v_tier2,
    'tier3', v_tier3,
    'tier4', v_tier4,
    'cash_tier1', v_cash_tier1,
    'cash_tier2', v_cash_tier2,
    'cash_tier3', v_cash_tier3,
    'cash_tier4', v_cash_tier4,
    'cash_amounts', jsonb_build_object(
      'tier1', v_l1_amount,
      'tier2', v_l2_amount,
      'tier3', v_l3_amount,
      'tier4', v_l4_amount
    )
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text)
  from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar affiliate 4-tier: kredit (90/10/5/2) ke core_node dan komisen tunai (10/3/2/1%) ke settlement_vault. Idempotent per (payment_id, kind).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. get_affiliate_stats — jumlahkan semua jenis komisen tunai
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.get_affiliate_stats();

create function public.get_affiliate_stats()
returns table (
  referral_code text,
  referral_earnings integer,
  signups bigint,
  topups integer,
  cash_commission numeric,
  successful_referral_topups integer,
  is_founding_affiliate boolean,
  total_founding_affiliates_claimed integer,
  active_directs integer,
  squad_active integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return query
  select
    p.referral_code::text,
    p.referral_earnings::integer,
    (select count(*) from public.profiles r where r.referred_by = p.id)::bigint,
    p.successful_referral_topups::integer,
    coalesce((
      select sum(l.amount)
      from public.ledger l
      where l.user_id = p.id
        and l.type in (
          'affiliate_cash_commission',
          'affiliate_cash_tier1',
          'affiliate_cash_tier2',
          'affiliate_cash_tier3',
          'affiliate_cash_tier4'
        )
    ), 0)::numeric,
    p.successful_referral_topups::integer,
    p.is_founding_affiliate::boolean,
    coalesce((
      select s.total_founding_affiliates_claimed
      from public.system_stats s
      where s.id = true
    ), 0)::integer,
    p.successful_referral_topups::integer,
    (
      select count(*)::integer
      from public.profiles t1
      join public.profiles t2 on t2.referred_by = t1.id
      where t1.referred_by = p.id
        and t2.has_topped_up = true
    )
  from public.profiles p
  where p.id = v_user;
end;
$$;

revoke all on function public.get_affiliate_stats() from public, anon;
grant execute on function public.get_affiliate_stats() to authenticated;

comment on function public.get_affiliate_stats() is
  'Statistik affiliate pengguna sendiri: kod, kredit, signups, topups, komisen tunai (semua tier), dan status Founding Affiliate.';

notify pgrst, 'reload schema';

commit;
