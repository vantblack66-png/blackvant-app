-- ============================================================================
-- BlackVant · K1: hardening bot_stop (Alpha Vault simulasi)
-- Fail: supabase/migrations/20261023100000_bot_stop_hardening.sql
--
-- Masalah asal:
--   bot_stop(p_exit_price) ialah SECURITY DEFINER yang diberi EXECUTE kepada
--   `authenticated`. Harga exit datang 100% daripada klien, jadi mana-mana
--   pengguna boleh menghantar harga palsu melalui PostgREST, mencetak kredit
--   Alpha Vault tanpa had, kemudian menukarnya kepada VANT Reserve (USD) melalui
--   treasury_transfer. UI yang mengambil harga ticker bukan kawalan keselamatan.
--
-- Pembetulan:
--   1. P&L positif yang DIKREDITKAN dihadkan oleh kounter seumur hidup
--      `profiles.simulation_profit_credited` (lalai 500 kredit = $10).
--      Harga klien masih diterima untuk paparan, tetapi tidak boleh mencipta
--      kredit melebihi had ini.
--   2. Kerugian dikenakan penuh (tidak boleh "stop" untuk pulih modal).
--   3. Setiap settlement direkod dalam `bot_settlements` dengan kunci unik
--      (user_id, bot_started_at) — lapisan idempotensi kedua selain
--      `FOR UPDATE` + `DELETE` pada active_bots.
--   4. Modal dipulangkan tepat sekali: allocated - loss + credited_profit - fee.
--      Jumlah baris ledger = perubahan treasury (tiada double credit).
--
-- Nota: had 500 kredit adalah kawalan risiko sementara kerana tiada suapan
-- harga server. Bila suapan harga yang dipercayai tersedia, had ini boleh
-- dinaikkan/dibuang dan bot_stop boleh membaca harga daripada `market_prices`.
-- ============================================================================

begin;

-- ── 1. Kounter P&L simulasi seumur hidup ────────────────────────────────────
alter table public.profiles
  add column if not exists simulation_profit_credited integer not null default 0;

do $guard$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.profiles'::regclass
       and conname = 'profiles_simulation_profit_credited_check'
  ) then
    alter table public.profiles
      add constraint profiles_simulation_profit_credited_check
      check (simulation_profit_credited >= 0);
  end if;
end $guard$;

-- ── 2. Audit + idempotensi settlement ───────────────────────────────────────
create table if not exists public.bot_settlements (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  bot_started_at     timestamptz not null,
  asset              text not null,
  strategy           text not null,
  allocated_credits  integer not null check (allocated_credits > 0),
  reported_exit_price numeric not null check (reported_exit_price > 0),
  reported_pnl       numeric not null,
  applied_pnl        integer not null,
  credited_profit    integer not null check (credited_profit >= 0),
  loss_credits       integer not null check (loss_credits >= 0),
  fee_credits        integer not null check (fee_credits >= 0),
  returned_credits   integer not null check (returned_credits >= 0),
  cap_hit            boolean not null default false,
  created_at         timestamptz not null default now(),
  unique (user_id, bot_started_at)
);

alter table public.bot_settlements enable row level security;

-- Tiada policy dan tiada grant kepada klien: rekod audit dalaman sahaja.
revoke all on public.bot_settlements from anon, authenticated;

-- ── 3. bot_stop v2 ──────────────────────────────────────────────────────────
create or replace function public.bot_stop(p_exit_price numeric)
returns table(strategy text, allocated integer, pnl numeric, fee numeric, returned integer)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  c_profit_cap constant integer := 500;   -- had P&L simulasi seumur hidup (kredit)
  c_fee_pct    constant numeric := 0.20;  -- performance fee atas profit yang dikreditkan

  v_user            uuid := auth.uid();
  v_bot             public.active_bots;
  v_reported_pnl    numeric;
  v_profit_credit   integer := 0;
  v_loss            integer := 0;
  v_fee             integer := 0;
  v_applied_pnl     integer := 0;
  v_returned        integer := 0;
  v_credited_total  integer := 0;
  v_remaining       integer := 0;
  v_cap_hit         boolean := false;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_exit_price is null or p_exit_price <= 0 then
    raise exception 'invalid_price' using errcode = '22023';
  end if;

  -- Kunci bot: dua permintaan serentak disirikan; yang kedua tidak nampak baris.
  select * into v_bot
  from public.active_bots
  where user_id = v_user
  for update;

  if not found then
    raise exception 'no_active_bot' using errcode = 'P0002';
  end if;

  -- Lapisan idempotensi kedua: satu bot hanya boleh diselesaikan sekali.
  if exists (
    select 1 from public.bot_settlements s
     where s.user_id = v_user
       and s.bot_started_at = v_bot.start_time
  ) then
    raise exception 'bot_already_settled' using errcode = '23505';
  end if;

  -- P&L dilaporkan daripada harga klien (paparan/audit sahaja).
  v_reported_pnl := round(
    v_bot.allocated_credits * ((p_exit_price - v_bot.entry_price) / v_bot.entry_price),
    2
  );

  -- Baki had seumur hidup.
  select coalesce(p.simulation_profit_credited, 0)
    into v_credited_total
  from public.profiles p
  where p.id = v_user
  for update;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  v_remaining := greatest(0, c_profit_cap - v_credited_total);

  if v_reported_pnl > 0 then
    -- Profit: bundarkan ke atas, hadkan pada baki had seumur hidup.
    v_profit_credit := least(ceil(v_reported_pnl)::integer, v_remaining);
    if ceil(v_reported_pnl)::integer > v_remaining then
      v_cap_hit := true;
    end if;
  elsif v_reported_pnl < 0 then
    -- Kerugian: dikenakan penuh, tetapi tidak melebihi modal yang dikunci.
    v_loss := least(ceil(abs(v_reported_pnl))::integer, v_bot.allocated_credits);
  end if;

  if v_profit_credit > 0 then
    v_fee := ceil(round(v_profit_credit * c_fee_pct, 2))::integer;
    v_fee := least(v_fee, v_profit_credit);
  end if;

  v_applied_pnl := v_profit_credit - v_loss;
  v_returned := greatest(0, v_bot.allocated_credits + v_applied_pnl - v_fee);

  -- Kreditkan pulangan tepat sekali.
  update public.treasury
     set alpha_vault = alpha_vault + v_returned,
         updated_at = now()
   where user_id = v_user;

  if v_profit_credit > 0 then
    update public.profiles
       set simulation_profit_credited = simulation_profit_credited + v_profit_credit
     where id = v_user;
  end if;

  insert into public.bot_settlements (
    user_id, bot_started_at, asset, strategy, allocated_credits,
    reported_exit_price, reported_pnl, applied_pnl, credited_profit,
    loss_credits, fee_credits, returned_credits, cap_hit
  ) values (
    v_user, v_bot.start_time, v_bot.asset, v_bot.strategy, v_bot.allocated_credits,
    p_exit_price, v_reported_pnl, v_applied_pnl, v_profit_credit,
    v_loss, v_fee, v_returned, v_cap_hit
  );

  delete from public.active_bots where user_id = v_user;

  -- Ledger: jumlah baris = v_returned (tiada double credit).
  insert into public.ledger (user_id, wallet, amount, type, description)
  values (
    v_user, 'alpha_vault', v_bot.allocated_credits, 'bot_settle',
    'Bot ' || v_bot.strategy || ' modal dipulangkan'
  );

  if v_loss > 0 then
    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      v_user, 'alpha_vault', -v_loss, 'bot_settle',
      'Bot ' || v_bot.strategy || ' kerugian simulasi'
    );
  end if;

  if v_profit_credit > 0 then
    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      v_user, 'alpha_vault', v_profit_credit, 'bot_settle',
      'Bot ' || v_bot.strategy || ' profit simulasi (had seumur hidup)'
    );
  end if;

  if v_fee > 0 then
    insert into public.ledger (user_id, wallet, amount, type, description)
    values (
      v_user, 'alpha_vault', -v_fee, 'performance_fee',
      'Performance fee 20% (' || v_bot.strategy || ')'
    );
  end if;

  return query
    select v_bot.strategy, v_bot.allocated_credits, v_applied_pnl::numeric,
           v_fee::numeric, v_returned;
end;
$function$;

-- Hanya pengguna berdaftar boleh memanggil; anon tidak.
revoke all on function public.bot_stop(numeric) from public;
revoke all on function public.bot_stop(numeric) from anon;
grant execute on function public.bot_stop(numeric) to authenticated, service_role;

comment on function public.bot_stop(numeric) is
  'Tutup bot simulasi. Modal + P&L bersih dipulangkan sekali sahaja; profit dihadkan oleh profiles.simulation_profit_credited.';

commit;
