-- ============================================================================
-- BlackVant · Fasa 13 — Real Auto-Trade Engine (Binance Spot)
-- Fail: supabase/migrations/20261020200000_auto_trade_engine.sql
--
-- Skop:
--   1. profiles.has_auto_trade_access + subscription_expires_at
--   2. auto_trade_subscriptions        — langganan $19/bulan, idempotent per payment_id
--   3. binance_api_keys                — ciphertext AES-256-GCM sahaja (tiada plaintext)
--   4. auto_trade_security_log         — jejak simpan/revoke kunci (fingerprint sahaja)
--   5. auto_trade_signals / charges    — idempotency + potongan 5 kredit
--   6. auto_trade_positions            — posisi spot, P&L, performance fee 10%
--   7. platform_settlement_vault       — Settlement Vault BlackVant (USD)
--   8. platform_ledger                 — ledger hasil platform (fee 10%)
--   9. RPC untuk worker + status pengguna
--
-- Prinsip keselamatan:
--   • binance_api_keys & platform_* tiada GRANT kepada anon/authenticated.
--     Hanya fungsi SECURITY DEFINER yang di-grant kepada service_role boleh baca/tulis.
--   • Kunci disulitkan di worker (WebCrypto AES-256-GCM). DB tidak pernah melihat
--     API key atau secret dalam bentuk plaintext.
--   • Semua RPC kewangan: lock baris (FOR UPDATE), validasi, ledger, audit.
--   • Potongan kredit 5 setiap signal adalah idempotent melalui UNIQUE signal_id.
--   • Performance fee 10% hanya dikenakan pada P&L bersih > 0 dan direkod sekali
--     sahaja melalui UNIQUE index (position_id, performance_fee).
--
-- Nota operasi:
--   • Reuse ledger.type = 'adjustment' (sudah dibenarkan) untuk potongan/refund
--     kredit. Ini mengelak CHECK constraint ledger.type yang tidak diketahui
--     menyebabkan kegagalan runtime.
--   • platform_settlement_vault adalah BERASINGAN daripada treasury.settlement_vault
--     (yang merupakan dompet tunai pengguna untuk komisen affiliate).
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Prasyarat
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'profiles_missing';
  end if;
  if to_regclass('public.treasury') is null then
    raise exception 'treasury_missing';
  end if;
  if to_regclass('public.ledger') is null then
    raise exception 'ledger_missing';
  end if;
  if to_regprocedure('auth.uid()') is null then
    raise exception 'auth_uid_missing'
      using hint = 'Jalankan migrasi ini pada projek Supabase (auth.uid() diperlukan).';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. profiles — akses auto-trade & tarikh luput langganan
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists has_auto_trade_access boolean not null default false;

alter table public.profiles
  add column if not exists subscription_expires_at timestamptz;

create index if not exists profiles_auto_trade_access_idx
  on public.profiles (has_auto_trade_access, subscription_expires_at);

comment on column public.profiles.has_auto_trade_access is
  'True jika pengguna pernah membeli langganan auto-trade. Semakan runtime mesti juga menyemak subscription_expires_at > now().';
comment on column public.profiles.subscription_expires_at is
  'Tarikh luput langganan auto-trade. NULL = tiada langganan.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Helper: peranan JWT (serasi PostgREST lama & baharu)
--    Tidak di-grant kepada klien; hanya dipanggil dalam fungsi definer.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.request_role()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'role', '')
  );
$$;

revoke all on function public.request_role() from public, anon, authenticated;

comment on function public.request_role() is
  'Peranan JWT semasa (service_role/authenticated/anon) atau NULL dalam SQL Editor.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. auto_trade_subscriptions — sejarah langganan $19/bulan
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  payment_id   text not null unique,
  amount_usd   numeric(12, 2) not null default 19.00,
  period_days  integer not null default 30,
  starts_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  constraint auto_trade_subscriptions_payment_len
    check (char_length(payment_id) between 3 and 160),
  constraint auto_trade_subscriptions_period
    check (period_days between 1 and 366),
  constraint auto_trade_subscriptions_amount
    check (amount_usd >= 0 and amount_usd <= 100000),
  constraint auto_trade_subscriptions_window
    check (expires_at > starts_at)
);

create index if not exists auto_trade_subscriptions_user_idx
  on public.auto_trade_subscriptions (user_id, expires_at desc);

comment on table public.auto_trade_subscriptions is
  'Langganan auto-trade $19/bulan. payment_id UNIQUE menjadikan webhook berulang idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. binance_api_keys — ciphertext sahaja
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.binance_api_keys (
  user_id              uuid primary key references public.profiles(id) on delete cascade,
  ciphertext           text,
  iv                   text,
  key_version          integer not null default 1,
  key_hint             text not null,
  api_key_fingerprint  text not null,
  permissions          jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  last_used_at         timestamptz,
  revoked_at           timestamptz,
  constraint binance_api_keys_version check (key_version between 1 and 999),
  constraint binance_api_keys_hint check (char_length(key_hint) between 2 and 8),
  constraint binance_api_keys_fp check (api_key_fingerprint ~ '^[a-f0-9]{16,64}$'),
  constraint binance_api_keys_ciphertext_len
    check (ciphertext is null or char_length(ciphertext) between 16 and 16384),
  constraint binance_api_keys_iv_len
    check (iv is null or char_length(iv) between 8 and 64),
  constraint binance_api_keys_payload_present
    check (revoked_at is not null or (ciphertext is not null and iv is not null))
);

comment on table public.binance_api_keys is
  'Kunci Binance disulitkan AES-256-GCM di worker. ciphertext = base64(iv || ciphertext || tag) output WebCrypto. Tiada plaintext.';
comment on column public.binance_api_keys.api_key_fingerprint is
  'SHA-256(apiKey) hex, 16–64 aksara. Untuk audit; tidak boleh digunakan untuk memulihkan kunci.';

create table if not exists public.auto_trade_security_log (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,
  fingerprint text,
  metadata    jsonb not null default '{}'::jsonb,
  constraint auto_trade_security_log_action
    check (action in ('key_saved', 'key_revoked', 'key_used', 'key_rejected')),
  constraint auto_trade_security_log_action_len
    check (char_length(action) between 3 and 64)
);

create index if not exists auto_trade_security_log_user_idx
  on public.auto_trade_security_log (user_id, occurred_at desc);

comment on table public.auto_trade_security_log is
  'Jejak keselamatan kunci Binance. Hanya fingerprint; tiada kunci/secret.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. auto_trade_signals + auto_trade_charges — idempotency signal & kredit
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_signals (
  id              uuid primary key default gen_random_uuid(),
  signal_id       text not null unique,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  source          text not null,
  action          text not null,
  symbol          text not null,
  status          text not null default 'received',
  credits_charged integer not null default 0,
  error_code      text,
  payload         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint auto_trade_signals_id_len
    check (char_length(signal_id) between 8 and 128),
  constraint auto_trade_signals_source
    check (source in ('radar', 'alpha_vault')),
  constraint auto_trade_signals_action
    check (action in ('BUY', 'SELL')),
  constraint auto_trade_signals_symbol
    check (symbol ~ '^[A-Z0-9]{5,20}$'),
  constraint auto_trade_signals_status
    check (status in ('received', 'charged', 'executed', 'failed', 'refunded')),
  constraint auto_trade_signals_credits
    check (credits_charged >= 0),
  constraint auto_trade_signals_error_len
    check (error_code is null or char_length(error_code) <= 64)
);

create index if not exists auto_trade_signals_user_idx
  on public.auto_trade_signals (user_id, created_at desc);

create table if not exists public.auto_trade_charges (
  id              uuid primary key default gen_random_uuid(),
  signal_id       text not null unique references public.auto_trade_signals(signal_id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  credits         integer not null default 5,
  balance_before  numeric(20, 8) not null,
  balance_after   numeric(20, 8) not null,
  refunded_at     timestamptz,
  refund_reason   text,
  created_at      timestamptz not null default now(),
  constraint auto_trade_charges_credits check (credits > 0),
  constraint auto_trade_charges_reason_len
    check (refund_reason is null or char_length(refund_reason) <= 160)
);

create index if not exists auto_trade_charges_user_idx
  on public.auto_trade_charges (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. auto_trade_positions — posisi spot sebenar
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.auto_trade_positions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  signal_id            text not null unique,
  symbol               text not null,
  side                 text not null default 'BUY',
  status               text not null default 'open',
  allocated_credits    integer not null default 0,
  entry_price          numeric(28, 12) not null,
  quantity             numeric(28, 12) not null,
  entry_fee_usd        numeric(20, 8) not null default 0,
  exit_price           numeric(28, 12),
  exit_fee_usd         numeric(20, 8) not null default 0,
  gross_pnl_usd        numeric(20, 8),
  net_pnl_usd          numeric(20, 8),
  performance_fee_usd  numeric(20, 8) not null default 0,
  fee_rate             numeric(6, 4) not null default 0.1000,
  fee_incomplete       boolean not null default false,
  exchange_order_id    text,
  exit_order_id        text,
  close_reason         text,
  opened_at            timestamptz not null default now(),
  closed_at            timestamptz,
  updated_at           timestamptz not null default now(),
  constraint auto_trade_positions_side check (side in ('BUY', 'SELL')),
  constraint auto_trade_positions_status check (status in ('open', 'closed')),
  constraint auto_trade_positions_symbol check (symbol ~ '^[A-Z0-9]{5,20}$'),
  constraint auto_trade_positions_allocated check (allocated_credits >= 0),
  constraint auto_trade_positions_entry check (entry_price > 0),
  constraint auto_trade_positions_qty check (quantity > 0),
  constraint auto_trade_positions_fees
    check (entry_fee_usd >= 0 and exit_fee_usd >= 0),
  constraint auto_trade_positions_fee_rate
    check (fee_rate >= 0 and fee_rate <= 1),
  constraint auto_trade_positions_fee
    check (performance_fee_usd >= 0),
  constraint auto_trade_positions_close_reason
    check (close_reason is null or close_reason in
      ('user_stop', 'ai_take_profit', 'ai_signal', 'risk_stop')),
  constraint auto_trade_positions_closed_fields
    check (status = 'open' or (exit_price is not null and closed_at is not null))
);

alter table public.auto_trade_positions
  add column if not exists fee_incomplete boolean not null default false;

create unique index if not exists auto_trade_positions_one_open_per_symbol
  on public.auto_trade_positions (user_id, symbol)
  where status = 'open';

create index if not exists auto_trade_positions_user_idx
  on public.auto_trade_positions (user_id, opened_at desc);

comment on table public.auto_trade_positions is
  'Posisi spot Binance. Satu posisi terbuka per (user_id, symbol). P&L dikira dalam USD.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Settlement Vault BlackVant + platform ledger
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.platform_settlement_vault (
  id          text primary key default 'blackvant',
  balance_usd numeric(20, 8) not null default 0,
  updated_at  timestamptz not null default now(),
  constraint platform_settlement_vault_id check (id = 'blackvant'),
  constraint platform_settlement_vault_balance check (balance_usd >= 0)
);

insert into public.platform_settlement_vault (id)
values ('blackvant')
on conflict (id) do nothing;

create table if not exists public.platform_ledger (
  id          uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  entry_type  text not null,
  user_id     uuid references public.profiles(id) on delete set null,
  position_id uuid references public.auto_trade_positions(id) on delete set null,
  amount_usd  numeric(20, 8) not null,
  description text,
  constraint platform_ledger_type
    check (entry_type in ('performance_fee', 'adjustment')),
  constraint platform_ledger_amount check (amount_usd > 0),
  constraint platform_ledger_description_len
    check (description is null or char_length(description) <= 300)
);

-- Satu performance fee SAHAJA setiap posisi — pertahanan terakhir terhadap double-charge.
create unique index if not exists platform_ledger_one_fee_per_position
  on public.platform_ledger (position_id)
  where entry_type = 'performance_fee' and position_id is not null;

comment on table public.platform_settlement_vault is
  'Settlement Vault BlackVant (hasil platform). BERASINGAN daripada treasury.settlement_vault pengguna.';
comment on table public.platform_ledger is
  'Ledger hasil platform. performance_fee 10% daripada P&L bersih positif.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. RLS & GRANT
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.auto_trade_subscriptions enable row level security;
alter table public.auto_trade_signals enable row level security;
alter table public.auto_trade_charges enable row level security;
alter table public.auto_trade_positions enable row level security;
alter table public.binance_api_keys enable row level security;
alter table public.auto_trade_security_log enable row level security;
alter table public.platform_settlement_vault enable row level security;
alter table public.platform_ledger enable row level security;

revoke all on table public.auto_trade_subscriptions from anon, authenticated;
revoke all on table public.auto_trade_signals from anon, authenticated;
revoke all on table public.auto_trade_charges from anon, authenticated;
revoke all on table public.auto_trade_positions from anon, authenticated;
revoke all on table public.binance_api_keys from anon, authenticated;
revoke all on table public.auto_trade_security_log from anon, authenticated;
revoke all on table public.platform_settlement_vault from anon, authenticated;
revoke all on table public.platform_ledger from anon, authenticated;

grant select on table public.auto_trade_subscriptions to authenticated;
grant select on table public.auto_trade_signals to authenticated;
grant select on table public.auto_trade_charges to authenticated;
grant select on table public.auto_trade_positions to authenticated;

drop policy if exists auto_trade_subscriptions_select_own on public.auto_trade_subscriptions;
create policy auto_trade_subscriptions_select_own
  on public.auto_trade_subscriptions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_signals_select_own on public.auto_trade_signals;
create policy auto_trade_signals_select_own
  on public.auto_trade_signals for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_charges_select_own on public.auto_trade_charges;
create policy auto_trade_charges_select_own
  on public.auto_trade_charges for select to authenticated
  using (user_id = auth.uid());

drop policy if exists auto_trade_positions_select_own on public.auto_trade_positions;
create policy auto_trade_positions_select_own
  on public.auto_trade_positions for select to authenticated
  using (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- 9a. RPC: aktifkan langganan (service_role / SQL Editor sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.activate_auto_trade_subscription(
  p_user_id   uuid,
  p_payment_id text,
  p_days      integer default 30,
  p_amount_usd numeric default 19.00,
  p_metadata  jsonb default '{}'::jsonb
)
returns table (
  out_user_id     uuid,
  out_payment_id  text,
  out_expires_at  timestamptz,
  out_activated   boolean,
  out_amount_usd  numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role      text := public.request_role();
  v_payment   text := btrim(coalesce(p_payment_id, ''));
  v_days      integer := coalesce(p_days, 30);
  v_amount    numeric := coalesce(p_amount_usd, 19.00);
  v_profile   public.profiles%rowtype;
  v_existing  public.auto_trade_subscriptions%rowtype;
  v_base      timestamptz;
  v_expires   timestamptz;
begin
  -- JWT pengguna biasa TIDAK boleh mengaktifkan langganan sendiri.
  if v_role is not null and v_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if char_length(v_payment) < 3 or char_length(v_payment) > 160 then
    raise exception 'invalid_payment_id' using errcode = '22023';
  end if;

  if v_days < 1 or v_days > 366 then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  if v_amount < 0 or v_amount > 100000 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  select * into v_existing
  from public.auto_trade_subscriptions s
  where s.payment_id = v_payment;

  if found then
    return query
      select v_existing.user_id, v_existing.payment_id, v_existing.expires_at,
             false, v_existing.amount_usd;
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Sambung dari tarikh luput sedia ada jika masih aktif; jika tidak, dari now().
  v_base := greatest(now(), coalesce(v_profile.subscription_expires_at, now()));
  v_expires := v_base + make_interval(days => v_days);

  update public.profiles p
     set has_auto_trade_access = true,
         subscription_expires_at = v_expires
   where p.id = p_user_id;

  insert into public.auto_trade_subscriptions (
    user_id, payment_id, amount_usd, period_days, starts_at, expires_at, metadata
  ) values (
    p_user_id, v_payment, v_amount, v_days, now(), v_expires, coalesce(p_metadata, '{}'::jsonb)
  );

  return query
    select p_user_id, v_payment, v_expires, true, v_amount;

exception
  when unique_violation then
    -- Dua webhook serentak untuk payment_id yang sama: pulangkan yang sedia ada.
    select * into v_existing
    from public.auto_trade_subscriptions s
    where s.payment_id = v_payment;

    if found then
      return query
        select v_existing.user_id, v_existing.payment_id, v_existing.expires_at,
               false, v_existing.amount_usd;
      return;
    end if;
    raise;
end $$;

revoke all on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb)
  to service_role;

comment on function public.activate_auto_trade_subscription(uuid, text, integer, numeric, jsonb) is
  'Aktif/sambung langganan auto-trade. Idempotent per payment_id. service_role sahaja.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9b. RPC: potong 5 kredit Alpha Vault untuk satu signal (idempotent)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_charge_signal(
  p_user_id   uuid,
  p_signal_id text,
  p_source    text,
  p_action    text,
  p_symbol    text,
  p_payload   jsonb default '{}'::jsonb
)
returns table (
  out_signal_id        text,
  out_credits          integer,
  out_balance_before   numeric,
  out_balance_after    numeric,
  out_already_charged  boolean,
  out_status           text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_credits constant integer := 5;
  v_role      text := public.request_role();
  v_signal    text := btrim(coalesce(p_signal_id, ''));
  v_profile   public.profiles%rowtype;
  v_treasury  public.treasury%rowtype;
  v_charge    public.auto_trade_charges%rowtype;
  v_before    numeric;
  v_after     numeric;
  v_status    text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if v_signal !~ '^[A-Za-z0-9:_-]{8,128}$' then
    raise exception 'invalid_signal_id' using errcode = '22023';
  end if;

  if p_source is null or p_source not in ('radar', 'alpha_vault') then
    raise exception 'invalid_source' using errcode = '22023';
  end if;

  if p_action is null or p_action not in ('BUY', 'SELL') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;

  if p_symbol is null or p_symbol !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'invalid_symbol' using errcode = '22023';
  end if;

  -- Idempotency: signal yang sama tidak boleh dicaj dua kali.
  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = v_signal
  for update;

  if found then
    if v_charge.user_id <> p_user_id then
      raise exception 'signal_owner_mismatch'
        using errcode = '42501',
              hint = 'signal_id ini milik pengguna lain.';
    end if;

    if v_charge.refunded_at is not null then
      raise exception 'signal_already_refunded'
        using errcode = '22023',
              hint = 'Gunakan signal_id baharu untuk percubaan seterusnya.';
    end if;

    select s.status into v_status
    from public.auto_trade_signals s
    where s.signal_id = v_signal;

    -- Pulangkan baki SEMASA, bukan baki lama daripada caj asal.
    select t.alpha_vault into v_after
    from public.treasury t
    where t.user_id = p_user_id;

    return query
      select v_signal, v_charge.credits, v_charge.balance_before,
             coalesce(v_after, v_charge.balance_after), true, coalesce(v_status, 'charged');
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if not coalesce(v_profile.has_auto_trade_access, false)
     or v_profile.subscription_expires_at is null
     or v_profile.subscription_expires_at <= now() then
    raise exception 'auto_trade_access_required'
      using errcode = '42501',
            hint = 'Langganan auto-trade $19/bulan diperlukan.';
  end if;

  insert into public.treasury (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_treasury
  from public.treasury t
  where t.user_id = p_user_id
  for update;

  v_before := v_treasury.alpha_vault;

  if v_before < c_credits then
    raise exception 'insufficient_alpha_vault'
      using errcode = 'P0001',
            hint = 'Baki Alpha Vault tidak mencukupi untuk kos API 5 kredit.';
  end if;

  v_after := v_before - c_credits;

  update public.treasury t
     set alpha_vault = v_after,
         updated_at = now()
   where t.user_id = p_user_id;

  insert into public.auto_trade_signals (
    signal_id, user_id, source, action, symbol, status, credits_charged, payload
  ) values (
    v_signal, p_user_id, p_source, p_action, p_symbol, 'charged', c_credits,
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (signal_id) do update
     set status = 'charged',
         credits_charged = excluded.credits_charged,
         error_code = null,
         payload = excluded.payload,
         updated_at = now();

  insert into public.auto_trade_charges (
    signal_id, user_id, credits, balance_before, balance_after
  ) values (
    v_signal, p_user_id, c_credits, v_before, v_after
  );

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    p_user_id, 'alpha_vault', -c_credits, 'adjustment',
    left('Auto-trade API fee · ' || v_signal, 300)
  );

  return query
    select v_signal, c_credits, v_before, v_after, false, 'charged';
end $$;

revoke all on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb)
  to service_role;

comment on function public.auto_trade_charge_signal(uuid, text, text, text, text, jsonb) is
  'Potong tepat 5 kredit Alpha Vault untuk satu signal. service_role sahaja; idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9c. RPC: refund 5 kredit jika Binance menolak (idempotent)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_refund_signal(
  p_signal_id text,
  p_reason    text default 'exchange_rejected'
)
returns table (
  out_refunded      boolean,
  out_credits       integer,
  out_balance_after numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role     text := public.request_role();
  v_signal   text := btrim(coalesce(p_signal_id, ''));
  v_reason   text := left(btrim(coalesce(p_reason, 'exchange_rejected')), 160);
  v_charge   public.auto_trade_charges%rowtype;
  v_treasury public.treasury%rowtype;
  v_after    numeric;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = v_signal
  for update;

  if not found then
    return query select false, 0, null::numeric;
    return;
  end if;

  if v_charge.refunded_at is not null then
    select t.alpha_vault into v_after
    from public.treasury t
    where t.user_id = v_charge.user_id;

    return query select false, v_charge.credits, v_after;
    return;
  end if;

  -- Jangan refund jika posisi sudah dibuka (order mungkin sudah dihantar).
  if exists (
    select 1 from public.auto_trade_positions p where p.signal_id = v_signal
  ) then
    raise exception 'position_already_opened'
      using errcode = '22023',
            hint = 'Refund tidak dibenarkan selepas posisi dibuka.';
  end if;

  select * into v_treasury
  from public.treasury t
  where t.user_id = v_charge.user_id
  for update;

  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  v_after := v_treasury.alpha_vault + v_charge.credits;

  update public.treasury t
     set alpha_vault = v_after,
         updated_at = now()
   where t.user_id = v_charge.user_id;

  update public.auto_trade_charges c
     set refunded_at = now(),
         refund_reason = v_reason
   where c.id = v_charge.id;

  update public.auto_trade_signals s
     set status = 'refunded',
         error_code = left(v_reason, 64),
         updated_at = now()
   where s.signal_id = v_signal
     and s.status in ('received', 'charged', 'failed');

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_charge.user_id, 'alpha_vault', v_charge.credits, 'adjustment',
    left('Auto-trade API refund · ' || v_signal, 300)
  );

  return query select true, v_charge.credits, v_after;
end $$;

revoke all on function public.auto_trade_refund_signal(text, text)
  from public, anon, authenticated;
grant execute on function public.auto_trade_refund_signal(text, text)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9d. Helper: tolak NULL/NaN/<=0 untuk harga & kuantiti
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_invalid_positive(p_value numeric)
returns boolean
language sql
immutable
as $$
  select p_value is null
      or p_value = 'NaN'::numeric
      or p_value <= 0;
$$;

revoke all on function public.auto_trade_invalid_positive(numeric)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9e. RPC: rekod posisi dibuka (selepas Binance MARKET fill)
-- ─────────────────────────────────────────────────────────────────────────────
-- Drop signature lama jika migrasi dijalankan semula selepas argumen berubah.
drop function if exists public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text);

create or replace function public.auto_trade_open_position(
  p_user_id          uuid,
  p_signal_id        text,
  p_symbol           text,
  p_entry_price      numeric,
  p_quantity         numeric,
  p_allocated_credits integer default 0,
  p_entry_fee_usd    numeric default 0,
  p_exchange_order_id text default null,
  p_fee_incomplete   boolean default false
)
returns table (
  out_position_id uuid,
  out_status      text,
  out_already_open boolean,
  out_opened_at   timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role     text := public.request_role();
  v_charge   public.auto_trade_charges%rowtype;
  v_position public.auto_trade_positions%rowtype;
  v_id       uuid;
  v_opened   timestamptz;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if p_symbol is null or p_symbol !~ '^[A-Z0-9]{5,20}$' then
    raise exception 'invalid_symbol' using errcode = '22023';
  end if;

  if auto_trade_invalid_positive(p_entry_price) or auto_trade_invalid_positive(p_quantity) then
    raise exception 'invalid_price_or_quantity' using errcode = '22023';
  end if;

  if p_entry_fee_usd is null or p_entry_fee_usd < 0 or p_entry_fee_usd = 'NaN'::numeric then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;

  if coalesce(p_allocated_credits, 0) < 0 then
    raise exception 'invalid_allocated_credits' using errcode = '22023';
  end if;

  select * into v_charge
  from public.auto_trade_charges c
  where c.signal_id = p_signal_id
  for update;

  if not found then
    raise exception 'signal_not_charged' using errcode = '22023';
  end if;

  if v_charge.user_id <> p_user_id then
    raise exception 'signal_owner_mismatch'
      using errcode = '42501',
            hint = 'signal_id ini milik pengguna lain.';
  end if;

  if v_charge.refunded_at is not null then
    raise exception 'signal_already_refunded' using errcode = '22023';
  end if;

  select * into v_position
  from public.auto_trade_positions p
  where p.signal_id = p_signal_id;

  if found then
    return query select v_position.id, v_position.status, true, v_position.opened_at;
    return;
  end if;

  if exists (
    select 1 from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.symbol = p_symbol
      and p.status = 'open'
  ) then
    raise exception 'position_already_open'
      using errcode = '23505',
            hint = 'Tutup posisi sedia ada untuk simbol ini dahulu.';
  end if;

  insert into public.auto_trade_positions (
    user_id, signal_id, symbol, side, status, allocated_credits,
    entry_price, quantity, entry_fee_usd, exchange_order_id, fee_incomplete
  ) values (
    p_user_id, p_signal_id, p_symbol, 'BUY', 'open', coalesce(p_allocated_credits, 0),
    p_entry_price, p_quantity, p_entry_fee_usd, p_exchange_order_id, coalesce(p_fee_incomplete, false)
  )
  returning id, opened_at into v_id, v_opened;

  update public.auto_trade_signals s
     set status = 'executed',
         error_code = null,
         updated_at = now()
   where s.signal_id = p_signal_id;

  return query select v_id, 'open', false, v_opened;

exception
  when unique_violation then
    select * into v_position
    from public.auto_trade_positions p
    where p.signal_id = p_signal_id;

    if found then
      return query select v_position.id, v_position.status, true, v_position.opened_at;
      return;
    end if;
    raise;
end $$;

revoke all on function public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text, boolean)
  from public, anon, authenticated;
grant execute on function public.auto_trade_open_position(uuid, text, text, numeric, numeric, integer, numeric, text, boolean)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9f. RPC: tutup posisi + kira P&L + performance fee 10%
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.auto_trade_close_position(uuid, uuid, numeric, text, numeric);

create or replace function public.auto_trade_close_position(
  p_user_id      uuid,
  p_position_id  uuid,
  p_exit_price   numeric,
  p_close_reason text,
  p_exit_fee_usd numeric default 0,
  p_exit_fee_incomplete boolean default false
)
returns table (
  out_position_id        uuid,
  out_status             text,
  out_gross_pnl_usd      numeric,
  out_net_pnl_usd        numeric,
  out_performance_fee_usd numeric,
  out_platform_balance_usd numeric,
  out_already_closed     boolean,
  out_closed_at          timestamptz,
  out_fee_incomplete     boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role      text := public.request_role();
  v_pos       public.auto_trade_positions%rowtype;
  v_gross     numeric(20, 8);
  v_net       numeric(20, 8);
  v_fee       numeric(20, 8);
  v_balance   numeric(20, 8);
  v_closed_at timestamptz;
  v_incomplete boolean;
begin
  -- HANYA worker (service_role) boleh menutup posisi. Klien tidak boleh
  -- menghantar harga exit sendiri; worker mendapat harga fill MARKET Binance
  -- dan menyemak pemilikan posisi sebelum memanggil RPC ini.
  if v_role is not null and v_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_close_reason is null or p_close_reason not in ('user_stop', 'ai_take_profit', 'ai_signal', 'risk_stop') then
    raise exception 'invalid_close_reason' using errcode = '22023';
  end if;

  if auto_trade_invalid_positive(p_exit_price) then
    raise exception 'invalid_exit_price' using errcode = '22023';
  end if;

  if p_exit_fee_usd is null or p_exit_fee_usd < 0 or p_exit_fee_usd = 'NaN'::numeric then
    raise exception 'invalid_fee' using errcode = '22023';
  end if;

  select * into v_pos
  from public.auto_trade_positions p
  where p.id = p_position_id
    and p.user_id = p_user_id
  for update;

  if not found then
    raise exception 'position_not_found' using errcode = 'P0002';
  end if;

  select v.balance_usd into v_balance
  from public.platform_settlement_vault v
  where v.id = 'blackvant';

  if v_pos.status = 'closed' then
    return query
      select v_pos.id, v_pos.status, v_pos.gross_pnl_usd, v_pos.net_pnl_usd,
             v_pos.performance_fee_usd, coalesce(v_balance, 0),
             true, v_pos.closed_at, v_pos.fee_incomplete;
    return;
  end if;

  v_incomplete := coalesce(v_pos.fee_incomplete, false) or coalesce(p_exit_fee_incomplete, false);

  -- P&L kasar dalam USD.
  if v_pos.side = 'BUY' then
    v_gross := (p_exit_price - v_pos.entry_price) * v_pos.quantity;
  else
    v_gross := (v_pos.entry_price - p_exit_price) * v_pos.quantity;
  end if;

  v_gross := round(v_gross, 8);
  v_net   := round(v_gross - v_pos.entry_fee_usd - p_exit_fee_usd, 8);

  -- 10% hanya atas keuntungan BERSIH positif DAN fee lengkap.
  -- Jika ada komisen yang tidak dapat ditukar kepada USD, jangan anggar —
  -- fee = 0 dan posisi ditanda fee_incomplete untuk audit.
  if v_net > 0 and not v_incomplete then
    v_fee := round(v_net * v_pos.fee_rate, 8);
    v_fee := least(v_fee, v_net);
  else
    v_fee := 0;
  end if;

  v_closed_at := now();

  update public.auto_trade_positions p
     set status = 'closed',
         exit_price = p_exit_price,
         exit_fee_usd = p_exit_fee_usd,
         gross_pnl_usd = v_gross,
         net_pnl_usd = v_net,
         performance_fee_usd = v_fee,
         fee_incomplete = v_incomplete,
         close_reason = p_close_reason,
         closed_at = v_closed_at,
         updated_at = now()
   where p.id = v_pos.id;

  if v_fee > 0 then
    insert into public.platform_settlement_vault (id, balance_usd)
    values ('blackvant', 0)
    on conflict (id) do nothing;

    update public.platform_settlement_vault v
       set balance_usd = v.balance_usd + v_fee,
           updated_at = now()
     where v.id = 'blackvant'
     returning v.balance_usd into v_balance;

    insert into public.platform_ledger (
      entry_type, user_id, position_id, amount_usd, description
    ) values (
      'performance_fee', p_user_id, v_pos.id, v_fee,
      left('Auto-trade performance fee 10% · ' || v_pos.symbol || ' · ' || v_pos.signal_id, 300)
    );
  else
    select v.balance_usd into v_balance
    from public.platform_settlement_vault v
    where v.id = 'blackvant';
  end if;

  return query
    select v_pos.id, 'closed', v_gross, v_net, v_fee, coalesce(v_balance, 0),
           false, v_closed_at, v_incomplete;
end $$;

revoke all on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  from public, anon, authenticated;
grant execute on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean)
  to service_role;

comment on function public.auto_trade_close_position(uuid, uuid, numeric, text, numeric, boolean) is
  'Worker sahaja: tutup posisi dengan harga fill Binance; P&L bersih = (exit-entry)*qty - fees; fee 10% jika untung ke platform_settlement_vault. Idempotent.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 9f. RPC: tandakan signal gagal (tanpa mendedahkan teks Binance)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.auto_trade_fail_signal(
  p_signal_id text,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_code text := left(regexp_replace(coalesce(p_error_code, 'unknown'), '[^a-zA-Z0-9_:.-]', '', 'g'), 64);
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.auto_trade_signals s
     set status = 'failed',
         error_code = v_code,
         updated_at = now()
   where s.signal_id = p_signal_id
     and s.status in ('received', 'charged');

  return found;
end $$;

revoke all on function public.auto_trade_fail_signal(text, text)
  from public, anon, authenticated;
grant execute on function public.auto_trade_fail_signal(text, text)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9g. RPC: status auto-trade untuk UI (tiada rahsia)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.get_auto_trade_status()
returns table (
  out_has_access            boolean,
  out_subscription_expires_at timestamptz,
  out_key_connected         boolean,
  out_key_hint              text,
  out_key_fingerprint       text,
  out_key_permissions       jsonb,
  out_alpha_vault           numeric,
  out_credits_per_signal    integer,
  out_open_positions        integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_key public.binance_api_keys%rowtype;
  v_alpha numeric := 0;
  v_open integer := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  select * into v_key from public.binance_api_keys k where k.user_id = v_uid;

  select coalesce(t.alpha_vault, 0) into v_alpha
  from public.treasury t
  where t.user_id = v_uid;

  select count(*)::integer into v_open
  from public.auto_trade_positions p
  where p.user_id = v_uid and p.status = 'open';

  return query
    select
      coalesce(v_profile.has_auto_trade_access, false)
        and v_profile.subscription_expires_at is not null
        and v_profile.subscription_expires_at > now(),
      v_profile.subscription_expires_at,
      v_key.user_id is not null and v_key.revoked_at is null,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.key_hint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.api_key_fingerprint else null end,
      case when v_key.user_id is not null and v_key.revoked_at is null then v_key.permissions else null end,
      coalesce(v_alpha, 0),
      5,
      coalesce(v_open, 0);
end $$;

revoke all on function public.get_auto_trade_status() from public, anon;
grant execute on function public.get_auto_trade_status() to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9h. RPC pengurusan kunci Binance (service_role sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.save_binance_api_key(
  p_user_id     uuid,
  p_ciphertext  text,
  p_iv          text,
  p_key_version integer,
  p_key_hint    text,
  p_fingerprint text,
  p_permissions jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  insert into public.binance_api_keys (
    user_id, ciphertext, iv, key_version, key_hint,
    api_key_fingerprint, permissions, created_at, updated_at, revoked_at
  ) values (
    p_user_id, p_ciphertext, p_iv, coalesce(p_key_version, 1), p_key_hint,
    p_fingerprint, coalesce(p_permissions, '{}'::jsonb), now(), now(), null
  )
  on conflict (user_id) do update
     set ciphertext = excluded.ciphertext,
         iv = excluded.iv,
         key_version = excluded.key_version,
         key_hint = excluded.key_hint,
         api_key_fingerprint = excluded.api_key_fingerprint,
         permissions = excluded.permissions,
         updated_at = now(),
         revoked_at = null;

  insert into public.auto_trade_security_log (user_id, action, fingerprint, metadata)
  values (p_user_id, 'key_saved', p_fingerprint, jsonb_build_object('key_version', coalesce(p_key_version, 1)));

  return true;
end $$;

revoke all on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  to service_role;

create or replace function public.revoke_binance_api_key(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_fp   text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.binance_api_keys k
     set ciphertext = null,
         iv = null,
         revoked_at = now(),
         updated_at = now()
   where k.user_id = p_user_id
     and k.revoked_at is null
  returning k.api_key_fingerprint into v_fp;

  if not found then
    return false;
  end if;

  insert into public.auto_trade_security_log (user_id, action, fingerprint)
  values (p_user_id, 'key_revoked', v_fp);

  return true;
end $$;

revoke all on function public.revoke_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.revoke_binance_api_key(uuid) to service_role;

create or replace function public.get_binance_api_key(p_user_id uuid)
returns table (
  out_ciphertext  text,
  out_iv          text,
  out_key_version integer,
  out_key_hint    text,
  out_fingerprint text,
  out_permissions jsonb,
  out_revoked_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select k.ciphertext, k.iv, k.key_version, k.key_hint,
           k.api_key_fingerprint, k.permissions, k.revoked_at
    from public.binance_api_keys k
    where k.user_id = p_user_id;
end $$;

revoke all on function public.get_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.get_binance_api_key(uuid) to service_role;

create or replace function public.touch_binance_api_key(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
  v_fp   text;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.binance_api_keys k
     set last_used_at = now()
   where k.user_id = p_user_id
     and k.revoked_at is null
  returning k.api_key_fingerprint into v_fp;

  if found then
    insert into public.auto_trade_security_log (user_id, action, fingerprint)
    values (p_user_id, 'key_used', v_fp);
  end if;
end $$;

revoke all on function public.touch_binance_api_key(uuid) from public, anon, authenticated;
grant execute on function public.touch_binance_api_key(uuid) to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9i. RPC baca posisi (service_role sahaja)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.get_open_position(
  p_user_id uuid,
  p_symbol  text
)
returns table (
  out_id               uuid,
  out_user_id          uuid,
  out_signal_id        text,
  out_symbol           text,
  out_side             text,
  out_status           text,
  out_allocated_credits integer,
  out_entry_price      numeric,
  out_quantity         numeric,
  out_entry_fee_usd    numeric,
  out_opened_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.user_id, p.signal_id, p.symbol, p.side, p.status,
           p.allocated_credits, p.entry_price, p.quantity, p.entry_fee_usd, p.opened_at
    from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.symbol = p_symbol
      and p.status = 'open'
    limit 1;
end $$;

revoke all on function public.get_open_position(uuid, text) from public, anon, authenticated;
grant execute on function public.get_open_position(uuid, text) to service_role;

drop function if exists public.get_position(uuid);

create or replace function public.get_position(p_position_id uuid)
returns table (
  out_id               uuid,
  out_user_id          uuid,
  out_signal_id        text,
  out_symbol           text,
  out_side             text,
  out_status           text,
  out_allocated_credits integer,
  out_entry_price      numeric,
  out_quantity         numeric,
  out_entry_fee_usd    numeric,
  out_opened_at        timestamptz,
  out_closed_at        timestamptz,
  out_gross_pnl_usd    numeric,
  out_net_pnl_usd      numeric,
  out_performance_fee_usd numeric,
  out_fee_incomplete   boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.user_id, p.signal_id, p.symbol, p.side, p.status,
           p.allocated_credits, p.entry_price, p.quantity, p.entry_fee_usd,
           p.opened_at, p.closed_at, p.gross_pnl_usd, p.net_pnl_usd,
           p.performance_fee_usd, p.fee_incomplete
    from public.auto_trade_positions p
    where p.id = p_position_id;
end $$;

revoke all on function public.get_position(uuid) from public, anon, authenticated;
grant execute on function public.get_position(uuid) to service_role;

create or replace function public.list_open_positions(p_user_id uuid)
returns table (
  out_id           uuid,
  out_symbol       text,
  out_quantity     numeric,
  out_entry_price  numeric,
  out_opened_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.request_role();
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select p.id, p.symbol, p.quantity, p.entry_price, p.opened_at
    from public.auto_trade_positions p
    where p.user_id = p_user_id
      and p.status = 'open'
    order by p.opened_at asc;
end $$;

revoke all on function public.list_open_positions(uuid) from public, anon, authenticated;
grant execute on function public.list_open_positions(uuid) to service_role;

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- 1) Kolum profil
-- select has_auto_trade_access, subscription_expires_at from public.profiles limit 5;
-- 2) Tiada plaintext kunci: ciphertext sepatutnya base64, bukan 64 aksara alnum.
-- select user_id, key_hint, api_key_fingerprint, length(ciphertext) from public.binance_api_keys;
-- 3) Settlement Vault
-- select * from public.platform_settlement_vault;
-- 4) Grant kunci (mesti tiada anon/authenticated)
-- select grantee, privilege_type from information_schema.role_table_grants
--  where table_schema='public' and table_name in ('binance_api_keys','platform_settlement_vault');
