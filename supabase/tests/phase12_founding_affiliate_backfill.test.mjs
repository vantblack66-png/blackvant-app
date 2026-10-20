import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const TIERED = fileURLToPath(
  new URL('../migrations/20261020140000_affiliate_tiered_rewards.sql', import.meta.url),
);
const USD = fileURLToPath(
  new URL('../migrations/20261020150000_affiliate_commission_usd.sql', import.meta.url),
);
const FOUNDING = fileURLToPath(
  new URL('../migrations/20261020160000_founding_affiliate_badge.sql', import.meta.url),
);

const tieredSql = fs.readFileSync(TIERED, 'utf8');
const usdSql = fs.readFileSync(USD, 'utf8');
const foundingSql = fs.readFileSync(FOUNDING, 'utf8');

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};
const num = (value) => Number(value ?? 0);

// ── Stub ─────────────────────────────────────────────────────────────────────
await db.exec(`
  create schema if not exists auth;

  create or replace function auth.uid() returns uuid
  language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $$;

  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;

  create table public.profiles (
    id uuid primary key,
    email text unique,
    display_name text,
    created_at timestamptz not null default now(),
    referral_code text unique,
    referred_by uuid references public.profiles(id),
    referral_earnings integer not null default 0
  );

  create table public.treasury (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    vant_reserve integer not null default 0,
    core_node integer not null default 0,
    alpha_vault integer not null default 0,
    settlement_vault numeric not null default 0,
    updated_at timestamptz not null default now()
  );

  create table public.ledger (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    wallet text not null,
    amount numeric not null,
    type text not null,
    description text,
    created_at timestamptz not null default now()
  );

  create table public.payment_intents (
    order_id text primary key,
    user_id uuid not null references public.profiles(id),
    credits integer not null,
    amount_usd numeric not null,
    created_at timestamptz not null default now()
  );

  create table public.admin_audit_log (
    id bigint generated always as identity primary key,
    occurred_at timestamptz not null default now(),
    actor_id uuid,
    actor_email text,
    action text not null,
    target_type text,
    target_id text,
    amount numeric,
    currency text,
    before jsonb,
    after jsonb,
    reason text,
    prev_hash text not null default repeat('0', 64),
    row_hash text not null default ''
  );

  -- Simulasi 99 slot sudah diisi sebelum migrasi badge.
  create table public.system_stats (
    id boolean primary key default true,
    total_founding_affiliates_claimed integer not null default 0,
    founding_backfill_done boolean not null default false,
    updated_at timestamptz not null default now()
  );
  insert into public.system_stats (id, total_founding_affiliates_claimed, founding_backfill_done)
  values (true, 99, false);
`);

// ── Apply tiered + USD migrations (belum ada trigger badge) ─────────────────
try {
  await db.exec(tieredSql);
  await db.exec(usdSql);
  check('migrasi tiered + USD apply', true);
} catch (err) {
  check('migrasi tiered + USD apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Seed calon backfill: 10, 10, dan 9 bonus ────────────────────────────────
const QUAL1 = 'aaaaaaaa-1111-1111-1111-111111111111';
const QUAL2 = 'bbbbbbbb-2222-2222-2222-222222222222';
const NINE = 'cccccccc-3333-3333-3333-333333333333';

for (const [id, code] of [[QUAL1, 'QUAL1001'], [QUAL2, 'QUAL1002'], [NINE, 'NINE0001']]) {
  await db.query(
    `insert into public.profiles (id, email, referral_code)
     values ($1, $2, $3)`,
    [id, `${code.toLowerCase()}@bv.test`, code],
  );
}

async function seedBonuses(userId, count, startAt) {
  for (let i = 0; i < count; i += 1) {
    const ts = new Date(Date.parse(startAt) + i * 1000).toISOString();
    await db.query(
      `insert into public.ledger (user_id, wallet, amount, type, description, created_at)
       values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'seed', $2)`,
      [userId, ts],
    );
  }
}

await seedBonuses(QUAL1, 10, '2026-10-20T10:00:00Z');
await seedBonuses(QUAL2, 10, '2026-10-20T11:00:00Z');
await seedBonuses(NINE, 9, '2026-10-20T12:00:00Z');

// ── Apply migrasi badge: backfill patut beri hanya 1 slot (99 → 100) ────────
try {
  await db.exec(foundingSql);
  check('migrasi founding apply', true);
} catch (err) {
  check('migrasi founding apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

const counts = await db.query(
  `select id, successful_referral_topups, is_founding_affiliate
     from public.profiles
    where id in ($1,$2,$3)
    order by id`,
  [QUAL1, QUAL2, NINE],
);
const byId = Object.fromEntries(counts.rows.map((r) => [r.id, r]));
check('backfill: QUAL1 kiraan 10', num(byId[QUAL1].successful_referral_topups) === 10);
check('backfill: QUAL2 kiraan 10', num(byId[QUAL2].successful_referral_topups) === 10);
check('backfill: NINE kiraan 9', num(byId[NINE].successful_referral_topups) === 9);
check('backfill: QUAL1 dapat slot ke-100', byId[QUAL1].is_founding_affiliate === true);
check('backfill: QUAL2 tidak dapat slot', byId[QUAL2].is_founding_affiliate === false);
check('backfill: NINE tidak layak', byId[NINE].is_founding_affiliate === false);

const stats = await db.query(
  `select total_founding_affiliates_claimed, founding_backfill_done
     from public.system_stats where id=true`,
);
check('backfill: kounter global 100', num(stats.rows[0].total_founding_affiliates_claimed) === 100);
check('backfill: marker backfill true', stats.rows[0].founding_backfill_done === true);

const audits = await db.query(
  `select target_id from public.admin_audit_log
    where action='founding_affiliate_awarded'`,
);
check('backfill: satu rekod audit', audits.rows.length === 1);
check('backfill: audit untuk QUAL1', audits.rows[0].target_id === QUAL1);

// ── Trigger selepas migrasi: cap penuh, QUAL2 tidak boleh masuk ─────────────
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'post-migration')`,
  [QUAL2],
);
const qual2After = await db.query(
  `select successful_referral_topups, is_founding_affiliate
     from public.profiles where id=$1`,
  [QUAL2],
);
check('trigger: kounter QUAL2 naik ke 11', num(qual2After.rows[0].successful_referral_topups) === 11);
check('trigger: cap penuh menghalang badge', qual2After.rows[0].is_founding_affiliate === false);

// ── Migrasi semula: tiada award berganda ────────────────────────────────────
await db.exec(foundingSql);
const auditsAfter = await db.query(
  `select count(*)::int as n from public.admin_audit_log
    where action='founding_affiliate_awarded'`,
);
check('migrasi semula: audit kekal 1', num(auditsAfter.rows[0].n) === 1);
const statsAfter = await db.query(
  `select total_founding_affiliates_claimed from public.system_stats where id=true`,
);
check('migrasi semula: kounter kekal 100', num(statsAfter.rows[0].total_founding_affiliates_claimed) === 100);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
