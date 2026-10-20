-- ============================================================================
-- BlackVant · Affiliate cash commission → USD 5.00 (forward migration)
-- Fail: supabase/migrations/20261020150000_affiliate_commission_usd.sql
--
-- Tujuan: platform telah distandardkan kepada USD. Komisen tunai Tier 3
-- (top-up >= $50) kini 5.00 USD, bukan nilai lama 20.00.
--
-- Migrasi ini menggantikan fungsi apply_affiliate_rewards() untuk environment
-- yang sudah apply 20261020140000_affiliate_tiered_rewards.sql. Ia tidak
-- mengubah sejarah ledger/event sedia ada; hanya transaksi baharu guna USD 5.00.
--
-- Idempotency dikekalkan: UNIQUE (payment_id, kind) + flag
-- profiles.referral_bonus_claimed. Selamat dijalankan berulang.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.affiliate_reward_events') is null then
    raise exception 'affiliate_tiered_rewards_missing'
      using hint = 'Apply 20261020140000_affiliate_tiered_rewards.sql dahulu.';
  end if;
end $$;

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
  v_referrer uuid;
  v_claimed boolean;
  v_first_bonus boolean := false;
  v_cash_bonus boolean := false;
  v_credits_added integer := 0;
  v_cash_added numeric := 0;
begin
  if p_payment_id is null or btrim(p_payment_id) = '' then
    raise exception 'payment_id_required' using errcode = '22023';
  end if;

  if p_order_id is null or btrim(p_order_id) = '' then
    raise exception 'order_id_required' using errcode = '22023';
  end if;

  -- Jumlah yang diiktiraf ialah harga pakej yang direkodkan server-side
  -- semasa invoice dicipta — bukan nilai yang boleh dimanipulasi klien.
  select pi.user_id, pi.amount_usd
    into v_payer, v_amount_usd
  from public.payment_intents pi
  where pi.order_id = p_order_id;

  if v_payer is null then
    raise exception 'payment_intent_not_found' using errcode = 'P0002';
  end if;

  -- Kunci baris pembayar: dua webhook serentak akan beratur di sini.
  select p.referred_by, p.referral_bonus_claimed
    into v_referrer, v_claimed
  from public.profiles p
  where p.id = v_payer
  for update;

  if v_referrer is null then
    return jsonb_build_object('ok', true, 'reason', 'no_referrer');
  end if;

  -- Pastikan dompet pembawa wujud.
  insert into public.treasury (user_id)
  values (v_referrer)
  on conflict (user_id) do nothing;

  -- ── Tier 2: bonus top-up pertama (+90) ────────────────────────────────────
  if not coalesce(v_claimed, false) then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_topup_bonus', 90)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set core_node = core_node + 90,
             updated_at = now()
       where user_id = v_referrer;

      -- Statistik seumur hidup pembawa.
      update public.profiles
         set referral_earnings = referral_earnings + 90
       where id = v_referrer;

      -- Flag pada akaun pengguna yang DIRUJUK: top-up pertama sudah dibayar.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'core_node', 90, 'affiliate_topup_bonus', 'Affiliate first top-up bonus');

      v_first_bonus := true;
      v_credits_added := v_credits_added + 90;
    else
      -- Event sudah wujud (IPN berulang). Jangan bayar lagi; tutup flag.
      update public.profiles
         set referral_bonus_claimed = true
       where id = v_payer;
    end if;
  end if;

  -- ── Tier 3: komisen tunai USD 5.00 untuk top-up >= $50 ───────────────────
  -- Dikira sekali bagi setiap payment_id. payment_id baharu untuk order yang
  -- sama bermaksud pembayaran baharu (credit_topup juga idempotent pada
  -- payment_id), jadi komisen tambahan adalah konsisten dengan kredit top-up.
  if coalesce(v_amount_usd, 0) >= 50 then
    insert into public.affiliate_reward_events
      (payment_id, order_id, beneficiary_id, kind, amount)
    values
      (p_payment_id, p_order_id, v_referrer, 'affiliate_cash_commission', 5.00)
    on conflict (payment_id, kind) do nothing;

    if found then
      update public.treasury
         set settlement_vault = settlement_vault + 5.00,
             updated_at = now()
       where user_id = v_referrer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'settlement_vault', 5.00, 'affiliate_cash_commission', 'Affiliate $50+ top-up commission (USD 5.00)');

      v_cash_bonus := true;
      v_cash_added := 5.00;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'referrer_id', v_referrer,
    'first_topup_bonus', v_first_bonus,
    'cash_commission', v_cash_bonus,
    'credits_added', v_credits_added,
    'cash_added', v_cash_added
  );
end;
$$;

revoke all on function public.apply_affiliate_rewards(text, text) from public, anon, authenticated;
grant execute on function public.apply_affiliate_rewards(text, text) to service_role;

comment on function public.apply_affiliate_rewards(text, text) is
  'Bayar bonus affiliate Tier 2 (+90 kredit top-up pertama) dan Tier 3 (USD 5.00 untuk top-up $50+). Idempotent melalui flag + affiliate_reward_events.';

notify pgrst, 'reload schema';

commit;
