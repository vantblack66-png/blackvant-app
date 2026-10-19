-- ============================================================================
-- BlackVant · Affiliate credits → treasury.core_node
-- Fail: supabase/migrations/20261020130000_affiliate_credit_to_treasury.sql
--
-- Perubahan:
--   • Referrer masih dapat referral_earnings += 100 (statistik seumur hidup).
--   • 100 kredit itu kini DIMASUKKAN TERUS ke treasury.core_node supaya boleh
--     digunakan untuk AI / dipindahkan mengikut peraturan treasury.
--   • Ledger referrer: wallet core_node, amount +100, type affiliate_bonus.
--   • Welcome bonus pendaftar baru kekal 50 kredit Core Node.
--
-- Idempotent. Hanya pendaftaran baharu terjejas.
-- ============================================================================

begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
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

  insert into public.profiles (id, email, referral_code, referred_by)
  values (new.id, new.email, v_code, v_referrer)
  on conflict (id) do nothing;

  if v_referrer is not null then
    -- Pastikan baris treasury wujud (akaun lama mungkin belum ada).
    insert into public.treasury (user_id)
    values (v_referrer)
    on conflict (user_id) do nothing;

    -- Kredit sebenar yang boleh digunakan.
    update public.treasury
       set core_node = core_node + 100,
           updated_at = now()
     where user_id = v_referrer;

    -- Statistik seumur hidup untuk modal Affiliate.
    update public.profiles
       set referral_earnings = referral_earnings + 100
     where id = v_referrer;

    -- Jejak ledger untuk kredit affiliate.
    insert into public.ledger (user_id, wallet, amount, type, description)
    values (v_referrer, 'core_node', 100, 'affiliate_bonus', 'Affiliate referral bonus');
  end if;

  -- Treasury + bonus alu-aluan 50 kredit (Core Node) — KEKAL 50.
  insert into public.treasury (user_id, core_node)
  values (new.id, 50)
  on conflict (user_id) do nothing;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (new.id, 'core_node', 50, 'welcome_bonus', 'Welcome bonus');

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Pengguna baru: welcome 50 kredit. Referrer: +100 kredit ke treasury.core_node + ledger affiliate_bonus + referral_earnings.';

commit;
