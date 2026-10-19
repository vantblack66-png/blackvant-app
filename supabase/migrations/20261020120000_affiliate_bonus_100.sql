-- ============================================================================
-- BlackVant · Affiliate bonus 500 → 100
-- Fail: supabase/migrations/20261020120000_affiliate_bonus_100.sql
--
-- Trigger handle_new_user():
--   • referral_earnings referrer += 100 (bukan 500)
--   • welcome bonus pendaftar baru kekal 50 kredit Core Node
--   • ledger welcome_bonus kekal 50
--
-- Hanya pendaftaran BAHARU terjejas. Sejarah referral_earnings sedia ada
-- tidak dikira semula.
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
    update public.profiles
      set referral_earnings = referral_earnings + 100
      where id = v_referrer;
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
  'Cipta profil/treasury pengguna baru. Bonus affiliate referrer 100 kredit; welcome bonus pendaftar 50 kredit.';

commit;
