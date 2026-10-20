-- ============================================================================
-- BlackVant · Affiliate Tiered Reward (Pilihan C)
-- Fail: supabase/migrations/20261020140000_affiliate_tiered_rewards.sql
--
-- Struktur ganjaran:
--   1. Sign-up  : referrer +10 kredit  → treasury.core_node  (affiliate_signup)
--   2. Top-up 1 : referrer +90 kredit  → treasury.core_node  (affiliate_topup_bonus)
--                 (10 + 90 = 100, hanya sekali untuk setiap pengguna dirujuk)
--   3. High roller: top-up >= $50      → +5.00 USD settlement_vault
--                 (affiliate_cash_commission, sekali bagi setiap payment_id)
--
-- Idempotency:
--   • profiles.referral_bonus_claimed + SELECT ... FOR UPDATE → dua IPN
--     serentak tidak boleh kedua-duanya nampak flag false.
--   • affiliate_reward_events UNIQUE (payment_id, kind) → Payment ID sama
--     tidak boleh membayar bonus yang sama dua kali.
--
-- Nota migrasi:
--   • Pengguna referred_by sedia ada dianggap SUDAH menerima 100 kredit di
--     bawah sistem lama, jadi flag mereka di-backfill kepada true pada kali
--     pertama kolum ditambah. Ini menghalang bayaran +90 berganda.
--   • Backfill hanya berlaku apabila kolum belum wujud; menjalankan semula
--     migrasi ini tidak akan menandakan pendaftaran baharu sebagai claimed.
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Preflight — pastikan ledger.type membenarkan jenis baharu
--    Jika constraint wujud dan menyekat, hentikan migrasi SEKARANG supaya
--    pendaftaran/pembayaran tidak gagal pada runtime.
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

  if v_conname is not null
     and (
       v_def not like '%affiliate_signup%'
       or v_def not like '%affiliate_topup_bonus%'
       or v_def not like '%affiliate_cash_commission%'
     ) then
    raise exception 'ledger_type_constraint_mismatch'
      using hint = format(
        'Constraint %s pada public.ledger perlu membenarkan affiliate_signup, affiliate_topup_bonus dan affiliate_cash_commission. Definisi semasa: %s',
        v_conname, v_def
      );
  end if;
end $$;

-- Jika ledger.type ialah ENUM (bukan text + CHECK), pastikan ketiga-tiga label wujud.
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
    not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_signup')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_topup_bonus')
    or not exists (select 1 from pg_enum e where e.enumtypid = v_enum_oid and e.enumlabel = 'affiliate_cash_commission')
  ) then
    raise exception 'ledger_type_enum_mismatch'
      using hint = format(
        'Tambah label affiliate_signup, affiliate_topup_bonus dan affiliate_cash_commission pada enum %s (luar transaksi), kemudian jalankan semula migrasi.',
        v_enum_name
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. profiles.referral_bonus_claimed
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare
  v_had_column boolean;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'referral_bonus_claimed'
  ) into v_had_column;

  if not v_had_column then
    alter table public.profiles
      add column referral_bonus_claimed boolean not null default false;

    -- Sistem lama sudah membayar 100 kredit pada pendaftaran. Tandakan akaun
    -- lama sebagai claimed supaya mereka tidak menerima +90 pada top-up seterusnya.
    update public.profiles
       set referral_bonus_claimed = true
     where referred_by is not null;
  end if;
end $$;

comment on column public.profiles.referral_bonus_claimed is
  'True selepas pengguna yang dirujuk membuat top-up pertama dan bonus +90 dibayar. Menghalang bonus berganda.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. affiliate_reward_events — idempotency + jejak setiap bonus
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.affiliate_reward_events (
  id             bigint generated always as identity primary key,
  payment_id     text not null,
  order_id       text,
  beneficiary_id uuid not null references public.profiles(id) on delete cascade,
  kind           text not null,
  amount         numeric(20, 2) not null,
  created_at     timestamptz not null default now(),
  constraint affiliate_reward_events_kind_check
    check (kind in ('affiliate_topup_bonus', 'affiliate_cash_commission')),
  constraint affiliate_reward_events_amount_check check (amount > 0)
);

create unique index if not exists affiliate_reward_events_payment_kind_idx
  on public.affiliate_reward_events (payment_id, kind);

create index if not exists affiliate_reward_events_beneficiary_idx
  on public.affiliate_reward_events (beneficiary_id, created_at desc);

alter table public.affiliate_reward_events enable row level security;
revoke all on table public.affiliate_reward_events from public, anon, authenticated;

comment on table public.affiliate_reward_events is
  'Jejak bonus affiliate yang telah dibayar. UNIQUE (payment_id, kind) menjamin idempotency webhook.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. handle_new_user — Tier 1: referrer +10 sahaja semasa pendaftaran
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

  -- Hanya bayar bonus jika baris profil benar-benar BARU. Jika profil sudah
  -- wujud (contoh: dicipta lebih awal oleh admin), trigger ini tidak boleh
  -- menambah kredit/ledger kali kedua.
  if found then
    if v_referrer is not null then
      -- Pastikan baris treasury wujud (akaun lama mungkin belum ada).
      insert into public.treasury (user_id)
      values (v_referrer)
      on conflict (user_id) do nothing;

      -- Tier 1: 10 kredit sahaja. Baki 90 dibayar pada top-up pertama.
      update public.treasury
         set core_node = core_node + 10,
             updated_at = now()
       where user_id = v_referrer;

      update public.profiles
         set referral_earnings = referral_earnings + 10
       where id = v_referrer;

      insert into public.ledger (user_id, wallet, amount, type, description)
      values (v_referrer, 'core_node', 10, 'affiliate_signup', 'Affiliate sign-up reward');
    end if;

    -- Welcome bonus pendaftar baharu: kekal 50 kredit Core Node.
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
  'Pengguna baru: welcome 50 kredit. Referrer: +10 kredit (affiliate_signup); +90 lagi pada top-up pertama melalui apply_affiliate_rewards().';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. apply_affiliate_rewards — Tier 2 & 3, dipanggil oleh webhook NOWPayments
--    selepas credit_topup() berjaya. Service role sahaja.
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
