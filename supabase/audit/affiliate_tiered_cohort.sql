-- ============================================================================
-- BlackVant · Audit kohort affiliate sebelum Tiered Reward
-- Fail: supabase/audit/affiliate_tiered_cohort.sql
--
-- Tujuan: kesan akaun yang mungkin terjejas oleh jurang antara
--   20261020120000_affiliate_bonus_100.sql   (100 → referral_earnings sahaja)
--   20261020130000_affiliate_credit_to_treasury.sql (100 → treasury.core_node)
--
-- Pengguna yang dirujuk dalam jurang itu menerima 100 dalam referral_earnings
-- tetapi pembawa tidak menerima kredit spendable. Migrasi tiered menandakan
-- mereka `referral_bonus_claimed = true`, jadi mereka tidak akan menerima +90
-- pada top-up pertama. Jalankan query ini SEBELUM apply migrasi tiered dan
-- simpan hasilnya.
--
-- READ-ONLY. Tiada data diubah.
-- ============================================================================

-- 1) Pembawa yang ada referral_earnings >= 100 tetapi TIADA ledger affiliate_bonus.
--    Ini adalah calon utama kohort 120000 → 130000.
select p.id,
       p.email,
       p.referral_earnings,
       p.referral_bonus_claimed,
       (select count(*) from public.profiles r where r.referred_by = p.id) as referrals,
       (select count(*) from public.ledger l
         where l.user_id = p.id and l.type = 'affiliate_bonus') as affiliate_bonus_rows
from public.profiles p
where p.referral_earnings >= 100
  and not exists (
    select 1 from public.ledger l
    where l.user_id = p.id and l.type = 'affiliate_bonus'
  )
order by p.referral_earnings desc, p.created_at;

-- 2) Pengguna dirujuk yang didaftarkan sebelum migrasi treasury.
--    Guna timestamp ini sebagai anggaran; semak dengan masa apply sebenar.
select r.id as referred_user_id,
       r.email as referred_email,
       r.created_at as referred_at,
       p.id as referrer_id,
       p.email as referrer_email,
       p.referral_earnings as referrer_earnings
from public.profiles r
join public.profiles p on p.id = r.referred_by
where r.created_at < '2026-10-20 13:00:00+00'
order by r.created_at desc;

-- 3) Pembawa yang menerima 100 dalam referral_earnings tetapi treasury.core_node
--    tidak mencerminkan bilangan referral (anggaran kasar).
select p.id,
       p.email,
       p.referral_earnings,
       coalesce(t.core_node, 0) as core_node,
       (select count(*) from public.profiles r where r.referred_by = p.id) as referrals
from public.profiles p
left join public.treasury t on t.user_id = p.id
where p.referral_earnings >= 100
  and coalesce(t.core_node, 0) < (select count(*) from public.profiles r where r.referred_by = p.id) * 100
order by p.referral_earnings desc;

-- 4) Ringkasan: berapa akaun dirujuk sudah ditanda claimed tetapi tiada
--    ledger affiliate_topup_bonus (normal untuk akaun lama; luar biasa jika
--    jumlahnya besar berbanding bilangan top-up sebenar).
select count(*) filter (where referral_bonus_claimed) as claimed_profiles,
       count(*) filter (where referred_by is not null) as referred_profiles
from public.profiles;
