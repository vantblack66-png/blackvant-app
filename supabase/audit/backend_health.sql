-- ============================================================================
-- BlackVant · Audit kesihatan backend (READ-ONLY)
-- Fail: supabase/audit/backend_health.sql
--
-- Satu result set JSON: jumlah semakan, bilangan gagal, dan senarai kegagalan.
-- Selamat dijalankan pada production; tiada DDL/DML.
-- ============================================================================

with checks as (
  select 'profiles_missing_treasury' as check_name, count(*)::bigint as bad
    from public.profiles p left join public.treasury t on t.user_id = p.id where t.user_id is null
  union all select 'auth_users_without_profile', count(*)
    from auth.users u left join public.profiles p on p.id = u.id where p.id is null
  union all select 'profiles_without_auth_user', count(*)
    from public.profiles p left join auth.users u on u.id = p.id where u.id is null
  union all select 'treasury_missing_profile', count(*)
    from public.treasury t left join public.profiles p on p.id = t.user_id where p.id is null
  union all select 'treasury_negative_balance', count(*)
    from public.treasury where core_node < 0 or alpha_vault < 0 or vant_reserve < 0 or settlement_vault < 0 or auto_trade_tracker_usd < 0
  union all select 'ledger_zero_amount', count(*) from public.ledger where amount = 0
  union all select 'ledger_invalid_wallet', count(*)
    from public.ledger where wallet not in ('vant_reserve','core_node','alpha_vault','settlement_vault','auto_trade_tracker')
  union all select 'ledger_orphan_user', count(*)
    from public.ledger l left join public.profiles p on p.id = l.user_id where p.id is null
  union all select 'active_bots_orphan_user', count(*)
    from public.active_bots b left join public.profiles p on p.id = b.user_id where p.id is null
  union all select 'active_bots_bad_numbers', count(*)
    from public.active_bots where allocated_credits <= 0 or entry_price <= 0
  union all select 'active_bots_invalid_asset', count(*)
    from public.active_bots where asset not in ('XAUUSD','XAGUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD','USDBRLUSD','EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','USDCHF','NZDUSD','GBPJPY','SPYUSD','QQQUSD','NVDAUSD','BTCUSD','ETHUSD','SOLUSD','BNBUSD','XRPUSD','ADAUSD','DOGEUSD','LINKUSD','AVAXUSD','DOTUSD','TRXUSD','LTCUSD','BCHUSD','NEARUSD','APTUSD','SUIUSD','ARBUSD','OPUSD','ATOMUSD','INJUSD','PEPEUSD','TONUSD')
  union all select 'positions_bad_status', count(*)
    from public.auto_trade_positions where status not in ('open','closed')
  union all select 'positions_open_missing_price_qty', count(*)
    from public.auto_trade_positions where status = 'open' and (entry_price is null or entry_price <= 0 or quantity is null or quantity <= 0)
  union all select 'positions_closed_missing_exit', count(*)
    from public.auto_trade_positions where status = 'closed' and (exit_price is null or exit_price <= 0 or net_pnl_usd is null)
  union all select 'positions_closed_missing_closed_at', count(*)
    from public.auto_trade_positions where status = 'closed' and closed_at is null
  union all select 'positions_negative_fee', count(*)
    from public.auto_trade_positions where performance_fee_usd < 0 or entry_fee_usd < 0 or exit_fee_usd < 0
  union all select 'positions_bad_fee_rate', count(*)
    from public.auto_trade_positions where fee_rate < 0 or fee_rate > 1
  union all select 'positions_orphan_user', count(*)
    from public.auto_trade_positions x left join public.profiles p on p.id = x.user_id where p.id is null
  union all select 'fee_charges_bad_status', count(*)
    from public.auto_trade_fee_charges where status not in ('unpaid','settled','waived')
  union all select 'fee_charges_settled_inconsistent', count(*)
    from public.auto_trade_fee_charges where (status = 'unpaid' and settled_at is not null) or (status <> 'unpaid' and settled_at is null)
  union all select 'fee_charges_nonpositive', count(*)
    from public.auto_trade_fee_charges where amount_usd <= 0
  union all select 'affiliate_events_orphan_user', count(*)
    from public.affiliate_reward_events e left join public.profiles p on p.id = e.beneficiary_id where p.id is null
  union all select 'affiliate_events_nonpositive', count(*)
    from public.affiliate_reward_events where amount <= 0
  union all select 'system_stats_invalid', count(*)
    from public.system_stats where total_founding_affiliates_claimed < 0 or total_founding_affiliates_claimed > 100
  union all select 'system_stats_row_count', greatest(0, count(*) - 1) from public.system_stats
  union all select 'profiles_duplicate_referral_code', coalesce(sum(n - 1), 0)
    from (select referral_code, count(*) n from public.profiles where referral_code is not null group by referral_code having count(*) > 1) d
  union all select 'profiles_self_referral', count(*) from public.profiles where referred_by = id
  union all select 'payment_intents_nonpositive', count(*)
    from public.payment_intents where credits <= 0 or amount_usd <= 0
  union all select 'payment_intents_orphan_user', count(*)
    from public.payment_intents i left join public.profiles p on p.id = i.user_id where p.id is null
  union all select 'dodo_payments_tax_exceeds_total', count(*)
    from public.dodo_payments where tax_usd < 0 or tax_usd > total_usd or amount_usd < 0 or total_usd < 0
  union all select 'subscriptions_expiry_before_start', count(*)
    from public.auto_trade_subscriptions where expires_at <= starts_at
  union all select 'unvalidated_constraints', count(*)
    from pg_constraint where connamespace = 'public'::regnamespace and not convalidated
)
select jsonb_build_object(
  'checks', count(*),
  'failures', count(*) filter (where bad > 0),
  'details', coalesce(
    jsonb_agg(jsonb_build_object('check', check_name, 'bad', bad) order by check_name)
      filter (where bad > 0),
    '[]'::jsonb
  )
) as audit
from checks;
