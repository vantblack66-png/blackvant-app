-- ============================================================================
-- BlackVant · Inventori keselamatan (jalankan di SQL Editor, READ-ONLY)
-- Tujuan: sahkan keadaan SEBENAR sebelum/selepas Fasa 12.
-- Semua query di bawah hanya membaca katalog — tiada data diubah.
-- ============================================================================

-- 1) Jadual public yang RLS-nya MASIH MATI (bocor senyap)
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relrowsecurity = false
order by c.relname;

-- 2) Semua polisi pada jadual sensitif
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles', 'treasury', 'ledger', 'payments', 'payment_intents', 'active_bots', 'affiliate_reward_events')
order by tablename, policyname;

-- 3) GRANT kepada anon/authenticated pada jadual sensitif
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.table_privileges
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
  and table_name in ('profiles', 'treasury', 'ledger', 'payments', 'payment_intents', 'active_bots', 'affiliate_reward_events')
group by table_name, grantee
order by table_name, grantee;

-- 4) Fungsi SECURITY DEFINER dengan search_path TIDAK dipin (risiko hijack)
select p.proname as function_name,
       pg_get_userbyid(p.proowner) as owner,
       p.prosecdef as security_definer,
       p.proconfig as settings
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef = true
order by (p.proconfig is null) desc, p.proname;

-- 5) EXECUTE pada fungsi sensitif untuk anon (patut tiada)
select p.proname as function_name, r.rolname as grantee, has_function_privilege(r.rolname, p.oid, 'execute') as can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join (values ('anon'), ('authenticated')) as r(rolname)
where n.nspname = 'public'
  and p.proname in ('treasury_transfer', 'deduct_ai_credit', 'credit_topup', 'get_affiliate_stats', 'admin_set_role', 'apply_affiliate_rewards')
order by p.proname, r.rolname;

-- 6) Semak rantai audit (selepas Fasa 12 diapply)
-- select count(*) as rekod,
--        count(*) filter (where row_hash = '' or row_hash is null) as tanpa_hash,
--        count(*) filter (where prev_hash <> repeat('0',64) and prev_hash not in (select row_hash from public.admin_audit_log)) as rantai_putus
-- from public.admin_audit_log;
