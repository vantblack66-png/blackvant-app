-- ============================================================================
-- BlackVant · Affiliate 4-Tier (condition-based, top-up only)
-- Fail: supabase/migrations/20261020170000_affiliate_4tier.sql
--
-- Setiap top-up berjaya (selepas credit_topup) walk up 4 level melalui
-- profiles.referred_by:
--
--   Level 1 (Direct) : +90 kredit  — tiada syarat tambahan
--   Level 2 (Squad)  : +10 kredit  — upline >= 3 referral aktif top-up
--   Level 3 (Legion) : +5 kredit   — upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif
--   Level 4 (Empire) : +2 kredit   — upline ialah Founding Affiliate
--
-- Jika syarat gagal, bonus tier itu hangus; walk tetap naik ke level seterusnya.
-- Semua bonus direkod dalam ledger: affiliate_tier1..affiliate_tier4.
--
-- Idempotency: affiliate_reward_events UNIQUE (payment_id, kind). IPN berulang
-- tidak membayar tier yang sama dua kali.
--
-- Bonus signup affiliate +10 DIBUANG: semua ganjaran affiliate kini berasaskan
-- top-up sebenar. Welcome bonus pendaftar baru (50 kredit) kekal.
--
-- Komisen tunai $5 untuk top-up >= $50 dikekalkan sebagai bonus High Roller
-- berasingan kepada Level 1 (affiliate_cash_commission).
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null
     or to_regclass('public.system_stats') is null
     or to_regclass('public.admin_audit_log') is null then
    raise exception 'affiliate_4tier_prerequisites_missing'
      using hint = 'Apply 20261020140000, 20261020160000 dan 20261019120000 dahulu.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'successful_referral_topups'
  ) then
    raise exception 'founding_affiliate_badge_missing'
      using hint = 'Apply 20261020160000_founding_affiliate_badge.sql dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight: ledger.type mesti membenarkan affiliate_tier1..4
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
    v_def not like '%affiliate_tier1%'
    or v_def not like '%affiliate_tier2%'
    or v_def not like '%affiliate_tier3%'
    or v_def not like '%affiliate_tier4%'
    or v_def not like '%affiliate_cash_commission%'
  ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_tier1..affiliate_tier4 dan affiliate_cash_commission. Definisi: %s',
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
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier1')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier2')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier3')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_tier4')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_tier1..affiliate_tier4 dan affiliate_cash_commission pada enum %s, kemudian jalankan semula.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Kolum aktiviti top-up + index rujukan
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists has_topped_up boolean not null default false;

create index if not exists profiles_referred_by_idx on public.profiles (referred_by);
create index if not exists profiles_has_topped_up_idx on public.profiles (has_topped_up) where has_topped_up;

comment on column public.profiles.has_topped_up is
  'True selepas pengguna membuat top-up berjaya pertama. Digunakan untuk kira referral aktif.';

-- Backfill: pengguna yang sudah menerima affiliate_topup_bonus di bawah sistem
-- tiered lama dianggap sudah top-up.
update public.profiles p
set has_topped_up = true
where exists (
  select 1
  from public.affiliate_reward_events e
  join public.payment_intents pi on pi.order_id = e.order_id
  where e.kind = 'affiliate_topup_bonus'
    and pi.user_id = p.id
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Benarkan jenis event tier baharu
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  r record;
begin
  -- Buang constraint kind lama (nama atau definisi yang menyebut jenis lama).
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
      'affiliate_tier4'
    ));
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. handle_new_user — tiada bonus affiliate signup lagi
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
begin
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;

  v_ref := nullif(trim(new.raw_user_meta_data->>'referral_code'), '');
  if v_ref is not null then
    select id into v_referrer from public.profiles where referral_code = upper(v_ref);
  end if;

  insert into public.profiles (id, email, referral_code, referred_by, referral_bonus_claimed)
  values (new.id, new.email, v_code, v_referrer, false)
  on conflict (id) do nothing;

  if found then
    -- Tiada affiliate_signup: ganjaran affiliate hanya atas top-up.
    -- Welcome bonus pendaftar baru kekal 50 kredit Core Node.
    insert into public.treasury (user_id, core_node)
    values (new.id, 50)
    on conflict (user_id) do nothing;

    insert into public.ledger (user_id, wallet, amount, type, description)
    values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');
  end if;

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Pengguna baru: welcome 50 kredit. Tiada bonus affiliate signup; bonus affiliate hanya melalui top-up (4-tier).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Helper: bayar satu tier dengan idempotency (payment_id, kind)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.pay_affiliate_tier(
  p_payment_id text,
  p_order_id text,
  p_beneficiary uuid,
  p_amount integer,
  p_kind text,
  p_description text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_beneficiary is null or coalesce(p_amount, 0) <= 0 then
    return false;
  end if;

  insert into public.affiliate_reward_events
    (payment_id, order_id, beneficiary_id, kind, amount)
  values
    (p_payment_id, p_order_id, p_beneficiary, p_kind, p_amount)
  on conflict (payment_id, kind) do nothing;

  if not found then
    return false;
  end if;

  insert into public.treasury (user_id)
  values (p_beneficiary)
  on conflict (user_id) do nothing;

  update public.treasury
     set core_node = core_node + p_amount,
         updated_at = now()
   where user_id = p_beneficiary;

  update public.profiles
     set referral_earnings = referral_earnings + p_amount
   where id = p_beneficiary;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (p_beneficiary, 'core_node', p_amount, p_kind, p_description);

  return true;
end;
$$;

revoke all on function public.pay_affiliate_tier(text, text, uuid, integer, text, text)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Helper: beri Founding Affiliate badge (lock 100 slot)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.award_founding_affiliate(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_topups integer;
  v_founding boolean;
  v_claimed integer;
begin
  if p_user_id is null then
    return false;
  end if;

  select successful_referral_topups, is_founding_affiliate
    into v_topups, v_founding
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    return false;
  end if;

  if coalesce(v_topups, 0) < 10 or coalesce(v_founding, false) then
    return false;
  end if;

  insert into public.system_stats (id, total_founding_affiliates_claimed)
  values (true, 0)
  on conflict (id) do nothing;

  select total_founding_affiliates_claimed
    into v_claimed
  from public.system_stats
  where id = true
  for update;

  if coalesce(v_claimed, 0) >= 100 then
    return false;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = total_founding_affiliates_claimed + 1,
         updated_at = now()
   where id = true;

  update public.profiles
     set is_founding_affiliate = true
   where id = p_user_id;

  insert into public.admin_audit_log
    (actor_id, action, target_type, target_id, after, reason)
  values
    (null,
     'founding_affiliate_awarded',
     'profile',
     p_user_id::text,
     jsonb_build_object(
       'successful_referral_topups', v_topups,
       'is_founding_affiliate', true
     ),
     'Founding Affiliate badge — top 100');

  return true;
end;
$$;

revoke all on function public.award_founding_affiliate(uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. apply_affiliate_rewards — walk up 4 tier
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
  v_tier1 boolean := false;
  v_tier2 boolean := false;
  v_tier3 boolean := false;
  v_tier4 boolean := false;
  v_cash boolean := false;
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

  -- Level 1 (Direct): sentiasa +90.
  v_tier1 := public.pay_affiliate_tier(
    p_payment_id, p_order_id, v_l1, 90,
    'affiliate_tier1', 'Affiliate Tier 1 (Direct)'
  );

  -- Level 2 (Squad): upline >= 3 referral aktif top-up.
  if v_l2 is not null and coalesce(v_l2_topups, 0) >= 3 then
    v_tier2 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l2, 10,
      'affiliate_tier2', 'Affiliate Tier 2 (Squad)'
    );
  end if;

  -- Level 3 (Legion): upline >= 10 Tier 1 aktif DAN >= 5 Tier 2 aktif.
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
    end if;
  end if;

  -- Level 4 (Empire): upline mesti Founding Affiliate.
  if v_l4 is not null and coalesce(v_l4_founding, false) then
    v_tier4 := public.pay_affiliate_tier(
      p_payment_id, p_order_id, v_l4, 2,
      'affiliate_tier4', 'Affiliate Tier 4 (Empire)'
    );
  end if;

  -- Bonus High Roller berasingan: $5.00 USD untuk top-up >= $50 ke Level 1.
  if coalesce(v_amount_usd, 0) >= 50 then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_l1, 'affiliate_cash_commission', 5.00)
    on conflict (payment_id, kind) do nothing;

    if found then
      insert into public.treasury (user_id)
      values (v_l1)
      on conflict (user_id) do nothing;

      update public.treasury
         set settlement_vault = settlement_vault + 5.00,
             updated_at = now()
       where user_id = v_l1;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_l1, 'settlement_vault', 5.00, 'affiliate_cash_commission',
              'Affiliate $50+ top-up commission (USD 5.00)');

      v_cash := true;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'payer_id', v_payer,
    'tier1', v_tier1,
    'tier2', v_tier2,
    'tier3', v_tier3,
    'tier4', v_tier4,
    'cash_commission', v_cash
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text)
  from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar affiliate 4-tier berasaskan top-up: L1 +90, L2 +10 (>=3 aktif), L3 +5 (>=10 T1 & >=5 T2), L4 +2 (Founding). Idempotent per (payment_id, kind).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Buang trigger lama yang mengira affiliate_topup_bonus
--    Kounter kini dikendalikan oleh apply_affiliate_rewards() di atas.
-- ─────────────────────────────────────────────────────────────────────────────
drop trigger if exists ledger_affiliate_topup_bonus on public.ledger;
drop function if exists public.on_affiliate_topup_bonus();

notify pgrst, 'reload schema';

commit;
