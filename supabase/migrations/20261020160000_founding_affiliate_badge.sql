-- ============================================================================
-- BlackVant · Founding Affiliate Badge
-- Fail: supabase/migrations/20261020160000_founding_affiliate_badge.sql
--
-- Ciri:
--   • profiles.successful_referral_topups — bilangan rakan yang telah top-up
--     (setiap +90 affiliate_topup_bonus dikira sekali).
--   • profiles.is_founding_affiliate — true untuk 100 pembawa pertama yang
--     mencapai 10 rakan top-up.
--   • system_stats.total_founding_affiliates_claimed — kounter global 0..100.
--   • Trigger pada ledger: setiap affiliate_topup_bonus menaikkan kounter
--     pembawa dan, jika mencapai 10, memberi badge kepada 100 orang pertama.
--   • get_affiliate_stats() memulangkan dua medan baru untuk UI.
--
-- Idempotency / race:
--   • UPDATE profiles ... RETURNING mengunci baris pembawa.
--   • SELECT ... FOR UPDATE pada system_stats menyusun semua pemberian badge;
--     hanya 100 yang pertama boleh lulus.
--   • Badge hanya diberi sekali (is_founding_affiliate guard).
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('public.admin_audit_log') is null then
    raise exception 'admin_audit_log_missing'
      using hint = 'Apply 20261019120000_phase12_admin_foundation.sql dahulu.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Kolum profil
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists successful_referral_topups integer not null default 0;

alter table public.profiles
  add column if not exists is_founding_affiliate boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_successful_referral_topups_check'
  ) then
    alter table public.profiles
      add constraint profiles_successful_referral_topups_check
      check (successful_referral_topups >= 0);
  end if;
end $$;

comment on column public.profiles.successful_referral_topups is
  'Bilangan rakan yang telah membuat top-up pertama (satu +90 affiliate_topup_bonus setiap rakan).';
comment on column public.profiles.is_founding_affiliate is
  'True jika pembawa adalah antara 100 Founding Affiliate pertama (>=10 rakan top-up).';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. system_stats — singleton kounter global
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.system_stats (
  id boolean primary key default true,
  total_founding_affiliates_claimed integer not null default 0,
  founding_backfill_done boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint system_stats_singleton check (id),
  constraint system_stats_total_range
    check (total_founding_affiliates_claimed between 0 and 100)
);

alter table public.system_stats
  add column if not exists founding_backfill_done boolean not null default false;

insert into public.system_stats (id, total_founding_affiliates_claimed)
values (true, 0)
on conflict (id) do nothing;

alter table public.system_stats enable row level security;
revoke all on table public.system_stats from public, anon, authenticated;

comment on table public.system_stats is
  'Statistik global platform. Satu baris (id=true); kounter Founding Affiliate dihadkan 0..100.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Backfill kiraan rakan top-up daripada ledger tiered
--    Setiap +90 affiliate_topup_bonus = satu rakan berjaya top-up.
-- ─────────────────────────────────────────────────────────────────────────────
update public.profiles p
set successful_referral_topups = coalesce((
  select count(*)::integer
  from public.ledger l
  where l.user_id = p.id
    and l.type = 'affiliate_topup_bonus'
), 0);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Trigger: kira top-up + beri badge 100 pertama
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.on_affiliate_topup_bonus()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_topups integer;
  v_founding boolean;
  v_claimed integer;
begin
  if new.type <> 'affiliate_topup_bonus' then
    return new;
  end if;

  -- Kunci baris pembawa dan naikkan kounter secara atomik.
  update public.profiles
     set successful_referral_topups = successful_referral_topups + 1
   where id = new.user_id
  returning successful_referral_topups, is_founding_affiliate
    into v_topups, v_founding;

  if not found then
    return new;
  end if;

  if v_topups < 10 or coalesce(v_founding, false) then
    return new;
  end if;

  -- Pastikan singleton wujud, kemudian kunci untuk menyusun perebutan slot.
  insert into public.system_stats (id, total_founding_affiliates_claimed)
  values (true, 0)
  on conflict (id) do nothing;

  select total_founding_affiliates_claimed
    into v_claimed
  from public.system_stats
  where id = true
  for update;

  if coalesce(v_claimed, 0) >= 100 then
    return new;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = total_founding_affiliates_claimed + 1,
         updated_at = now()
   where id = true;

  update public.profiles
     set is_founding_affiliate = true
   where id = new.user_id;

  insert into public.admin_audit_log
    (actor_id, action, target_type, target_id, after, reason)
  values
    (null,
     'founding_affiliate_awarded',
     'profile',
     new.user_id::text,
     jsonb_build_object(
       'successful_referral_topups', v_topups,
       'is_founding_affiliate', true
     ),
     'Founding Affiliate badge — top 100');

  return new;
end;
$$;

revoke all on function public.on_affiliate_topup_bonus() from public, anon, authenticated;

drop trigger if exists ledger_affiliate_topup_bonus on public.ledger;
create trigger ledger_affiliate_topup_bonus
  after insert on public.ledger
  for each row
  when (new.type = 'affiliate_topup_bonus')
  execute function public.on_affiliate_topup_bonus();

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Backfill badge untuk pembawa sedia ada yang sudah >=10
--    Susun mengikut masa bonus ke-10; had 100. Hanya sekali.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_done boolean;
  v_claimed integer;
  v_awarded integer := 0;
  v_remaining integer;
  r record;
begin
  select founding_backfill_done, total_founding_affiliates_claimed
    into v_done, v_claimed
  from public.system_stats
  where id = true;

  if coalesce(v_done, false) then
    return;
  end if;

  v_claimed := coalesce(v_claimed, 0);
  v_remaining := greatest(0, 100 - v_claimed);

  if v_remaining > 0 then
    for r in
      with bonus_rank as (
        select user_id,
               created_at,
               id,
               row_number() over (
                 partition by user_id
                 order by created_at, id
               ) as rn
        from public.ledger
        where type = 'affiliate_topup_bonus'
      ),
      tenth as (
        select user_id, created_at as reached_at
        from bonus_rank
        where rn = 10
      )
      select p.id as user_id
      from public.profiles p
      join tenth t on t.user_id = p.id
      where p.successful_referral_topups >= 10
        and p.is_founding_affiliate = false
      order by t.reached_at, p.id
      limit v_remaining
    loop
      update public.profiles
         set is_founding_affiliate = true
       where id = r.user_id;

      insert into public.admin_audit_log
        (actor_id, action, target_type, target_id, after, reason)
      values
        (null,
         'founding_affiliate_awarded',
         'profile',
         r.user_id::text,
         jsonb_build_object(
           'successful_referral_topups', 10,
           'is_founding_affiliate', true,
           'source', 'backfill'
         ),
         'Founding Affiliate badge — top 100 (backfill)');

      v_awarded := v_awarded + 1;
    end loop;
  end if;

  update public.system_stats
     set total_founding_affiliates_claimed = v_claimed + v_awarded,
         founding_backfill_done = true,
         updated_at = now()
   where id = true;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. get_affiliate_stats() — tambah medan Founding Affiliate
--    Fungsi lama hanya wujud di production; drop/recreate untuk tukar bentuk.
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
  total_founding_affiliates_claimed integer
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
        and l.type = 'affiliate_cash_commission'
    ), 0)::numeric,
    p.successful_referral_topups::integer,
    p.is_founding_affiliate::boolean,
    coalesce((
      select s.total_founding_affiliates_claimed
      from public.system_stats s
      where s.id = true
    ), 0)::integer
  from public.profiles p
  where p.id = v_user;
end;
$$;

revoke all on function public.get_affiliate_stats() from public, anon;
grant execute on function public.get_affiliate_stats() to authenticated;

comment on function public.get_affiliate_stats() is
  'Statistik affiliate pengguna sendiri: kod, kredit, signups, topups, komisen tunai, dan status Founding Affiliate.';

notify pgrst, 'reload schema';

commit;
