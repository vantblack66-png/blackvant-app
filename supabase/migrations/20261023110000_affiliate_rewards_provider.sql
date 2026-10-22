-- ============================================================================
-- BlackVant · K2: reward affiliate untuk semua penyedia pembayaran
-- Fail: supabase/migrations/20261023110000_affiliate_rewards_provider.sql
--
-- Masalah asal:
--   Hanya worker NOWPayments memanggil apply_affiliate_rewards(). Laluan top-up
--   utama di UI (TopUpModal → /api/dodo/checkout → webhook Dodo → dodo_topup)
--   hanya menambah VANT Reserve. Akibatnya:
--     - komisen affiliate 10% / 3% / 2% / 1% tidak dibayar
--     - profiles.has_topped_up kekal false → kounter Tier 1/2/3 beku
--     - badge Founding Affiliate tidak pernah dianugerahkan
--
-- Pembetulan:
--   1. Logik asal diekstrak ke apply_affiliate_rewards_core(p_payment_id,
--      p_order_id, p_payer, p_amount_usd) — satu sumber kebenaran.
--   2. apply_affiliate_rewards(p_payment_id, p_order_id) kekal sebagai wrapper
--      NOWPayments (resolution melalui payment_intents), signature tidak berubah.
--   3. apply_affiliate_rewards_provider(p_provider, p_payment_id, p_user_id,
--      p_amount_usd) untuk Dodo dan penyedia lain. Kunci event diawali nama
--      penyedia supaya id pembayaran dua penyedia tidak boleh bertembung.
--
-- Ketiga-tiga fungsi: service_role sahaja (anon/authenticated tiada EXECUTE).
-- Idempotensi kekal melalui affiliate_reward_events UNIQUE(payment_id, kind).
-- ============================================================================

begin;

-- ── 1. Teras logik (satu sumber kebenaran) ─────────────────────────────────
create or replace function public.apply_affiliate_rewards_core(
  p_payment_id text,
  p_order_id   text,
  p_payer      uuid,
  p_amount_usd numeric
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_amount_usd numeric := coalesce(p_amount_usd, 0);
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

  if p_payer is null then
    raise exception 'invalid_user' using errcode = '22023';
  end if;

  if v_amount_usd < 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  -- Kunci pembayar; dapatkan direct referrer dan status top-up pertama.
  select p.referred_by, p.has_topped_up
    into v_l1, v_has_topped_up
  from public.profiles p
  where p.id = p_payer
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Top-up pertama: tandakan aktif dan naikkan kounter referral langsung.
  if not coalesce(v_has_topped_up, false) then
    update public.profiles
       set has_topped_up = true
     where id = p_payer;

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

  v_l1_amount := round(v_amount_usd * 0.10, 2);
  v_l2_amount := round(v_amount_usd * 0.03, 2);
  v_l3_amount := round(v_amount_usd * 0.02, 2);
  v_l4_amount := round(v_amount_usd * 0.01, 2);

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
    'payer_id', p_payer,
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
$function$;

revoke all on function public.apply_affiliate_rewards_core(text, text, uuid, numeric) from public;
revoke all on function public.apply_affiliate_rewards_core(text, text, uuid, numeric) from anon, authenticated;
grant execute on function public.apply_affiliate_rewards_core(text, text, uuid, numeric) to service_role;

-- ── 2. Wrapper NOWPayments (signature lama, kelakuan sama) ─────────────────
create or replace function public.apply_affiliate_rewards(p_payment_id text, p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_payer  uuid;
  v_amount numeric;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  select pi.user_id, pi.amount_usd
    into v_payer, v_amount
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  return public.apply_affiliate_rewards_core(p_payment_id, p_order_id, v_payer, v_amount);
end;
$function$;

revoke all on function public.apply_affiliate_rewards(text, text) from public;
revoke all on function public.apply_affiliate_rewards(text, text) from anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

-- ── 3. Wrapper penyedia (Dodo dan lain-lain) ────────────────────────────────
create or replace function public.apply_affiliate_rewards_provider(
  p_provider   text,
  p_payment_id text,
  p_user_id    uuid,
  p_amount_usd numeric
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_provider text := lower(btrim(coalesce(p_provider, '')));
  v_payment  text := btrim(coalesce(p_payment_id, ''));
  v_key      text;
begin
  if v_provider !~ '^[a-z]{3,16}$' then
    raise exception 'invalid_provider' using errcode = '22023';
  end if;

  if v_payment = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user' using errcode = '22023';
  end if;

  -- Kunci event diawali penyedia: id pembayaran Dodo dan NOWPayments tidak
  -- boleh bertembung dalam affiliate_reward_events.
  v_key := v_provider || ':' || v_payment;

  return public.apply_affiliate_rewards_core(v_key, v_payment, p_user_id, p_amount_usd);
end;
$function$;

revoke all on function public.apply_affiliate_rewards_provider(text, text, uuid, numeric) from public;
revoke all on function public.apply_affiliate_rewards_provider(text, text, uuid, numeric) from anon, authenticated;
grant execute on function public.apply_affiliate_rewards_provider(text, text, uuid, numeric) to service_role;

comment on function public.apply_affiliate_rewards_provider(text, text, uuid, numeric) is
  'Bayar komisen affiliate 4-tier untuk penyedia pembayaran (Dodo/NOWPayments) daripada nilai USD. service_role sahaja.';

commit;
