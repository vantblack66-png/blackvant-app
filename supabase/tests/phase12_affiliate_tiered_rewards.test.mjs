import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OLD_AFFILIATE_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020120000_affiliate_bonus_100.sql', import.meta.url),
);
const OLD_TREASURY_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020130000_affiliate_credit_to_treasury.sql', import.meta.url),
);
const TIERED_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020140000_affiliate_tiered_rewards.sql', import.meta.url),
);
const USD_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020150000_affiliate_commission_usd.sql', import.meta.url),
);
const FOUNDING_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020160000_founding_affiliate_badge.sql', import.meta.url),
);

const oldAffiliateMigration = fs.readFileSync(OLD_AFFILIATE_MIGRATION, 'utf8');
const oldTreasuryMigration = fs.readFileSync(OLD_TREASURY_MIGRATION, 'utf8');
const tieredMigration = fs.readFileSync(TIERED_MIGRATION, 'utf8');
const usdMigration = fs.readFileSync(USD_MIGRATION, 'utf8');
const foundingMigration = fs.readFileSync(FOUNDING_MIGRATION, 'utf8');

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const num = (value) => Number(value ?? 0);
const asJson = (value) => (typeof value === 'string' ? JSON.parse(value) : value);

async function expectError(name, q, expected, params = []) {
  try {
    await db.query(q, params);
    check(name, false, 'tiada ralat dilempar');
  } catch (err) {
    const msg = `${err.message}`;
    const ok = expected ? msg.toLowerCase().includes(expected.toLowerCase()) : true;
    check(name, ok, msg.split('\n')[0].slice(0, 120));
  }
}

// ── Stub persekitaran Supabase ────────────────────────────────────────────────
await db.exec(`
  create schema if not exists auth;
  create schema if not exists extensions;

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

  -- Kolum referral_bonus_claimed sengaja TIADA di sini: migrasi mesti
  -- menambahnya dan mem-backfill akaun lama.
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

  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
`);

// ── Akaun lama: sudah dibayar 100 di bawah sistem sebelum ini ────────────────
const LEGACY_REF = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const LEGACY_NEW = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

await db.query(
  `insert into public.profiles (id, email, referral_code, referral_earnings)
   values ($1, 'legacy-ref@bv.test', 'LEGACY01', 100)`,
  [LEGACY_REF],
);
await db.query(
  `insert into public.profiles (id, email, referral_code, referred_by, referral_earnings)
   values ($1, 'legacy-new@bv.test', 'LEGACY02', $2, 0)`,
  [LEGACY_NEW, LEGACY_REF],
);

// ── Apply migrasi lama + migrasi tiered ──────────────────────────────────────
try {
  await db.exec(oldAffiliateMigration);
  await db.exec(oldTreasuryMigration);
  await db.exec(tieredMigration);
  await db.exec(usdMigration);
  await db.exec(foundingMigration);
  await db.exec(`
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  `);
  check('migrasi tiered apply', true);
} catch (err) {
  check('migrasi tiered apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Backfill akaun lama ──────────────────────────────────────────────────────
const legacyNew = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [LEGACY_NEW],
);
check('backfill: akaun lama referred ditanda claimed', legacyNew.rows[0].referral_bonus_claimed === true);

const legacyRef = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [LEGACY_REF],
);
check('backfill: akaun tanpa referrer kekal false', legacyRef.rows[0].referral_bonus_claimed === false);

// Akaun lama yang sudah claimed membuat top-up sebenar: +90 TIDAK boleh dibayar.
await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('OLEG', $1, 500, 10)`,
  [LEGACY_NEW],
);
const legacyTopup = await db.query(`select public.apply_affiliate_rewards('PAYLEG','OLEG') as result`);
const legacyTopupResult = asJson(legacyTopup.rows[0].result);
check('backfill: akaun lama top-up tidak dapat +90', legacyTopupResult.first_topup_bonus === false);
check('backfill: akaun lama credits_added 0', num(legacyTopupResult.credits_added) === 0);
const legacyRefTreasury = await db.query(
  `select core_node, settlement_vault from public.treasury where user_id=$1`,
  [LEGACY_REF],
);
check('backfill: treasury pembawa lama kekal 0', num(legacyRefTreasury.rows[0].core_node) === 0);

// ── Seed referrer baharu ─────────────────────────────────────────────────────
const REF = '11111111-1111-1111-1111-111111111111';
const NEW1 = '22222222-2222-2222-2222-222222222222';
const NEW2 = '33333333-3333-3333-3333-333333333333';
const NEW3 = '44444444-4444-4444-4444-444444444444';
const NEW4 = '55555555-5555-5555-5555-555555555555';

await db.query(
  `insert into public.profiles (id, email, referral_code, referral_earnings)
   values ($1, 'ref@bv.test', 'REF10', 0)`,
  [REF],
);
await db.query(`insert into public.treasury (user_id, core_node) values ($1, 0)`, [REF]);

// ── Tier 1: pendaftaran dengan referral → +10 sahaja ─────────────────────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new1@bv.test', '{"referral_code":"ref10"}'::jsonb)`,
  [NEW1],
);

const refAfterSignup = await db.query(
  `select referral_earnings, referral_bonus_claimed from public.profiles where id=$1`,
  [REF],
);
check(
  'signup: referrer dapat 10 kredit (bukan 100)',
  num(refAfterSignup.rows[0].referral_earnings) === 10,
  `${refAfterSignup.rows[0].referral_earnings}`,
);

const refTreasuryAfterSignup = await db.query(
  `select core_node from public.treasury where user_id=$1`,
  [REF],
);
check(
  'signup: 10 kredit masuk treasury.core_node',
  num(refTreasuryAfterSignup.rows[0].core_node) === 10,
  `${refTreasuryAfterSignup.rows[0].core_node}`,
);

const signupLedger = await db.query(
  `select wallet, amount, type from public.ledger
    where user_id=$1 and type='affiliate_signup'`,
  [REF],
);
check('signup: ledger affiliate_signup ditulis sekali', signupLedger.rows.length === 1);
check(
  'signup: affiliate_signup wallet/amount betul',
  signupLedger.rows[0].wallet === 'core_node' && num(signupLedger.rows[0].amount) === 10,
);

const new1Profile = await db.query(
  `select referred_by, referral_bonus_claimed from public.profiles where id=$1`,
  [NEW1],
);
check('signup: referred_by diisi', new1Profile.rows[0].referred_by === REF);
check('signup: flag bonus pembayar masih false', new1Profile.rows[0].referral_bonus_claimed === false);

const new1Treasury = await db.query(
  `select core_node from public.treasury where user_id=$1`,
  [NEW1],
);
check('signup: welcome bonus 50 kekal', num(new1Treasury.rows[0].core_node) === 50);

// ── Profil sedia ada (contoh dicipta admin) tidak boleh dibayar bonus lagi ───
const PRE = '66666666-6666-6666-6666-666666666666';
await db.query(
  `insert into public.profiles (id, email, referral_code, referred_by, referral_earnings)
   values ($1, 'pre@bv.test', 'PRE00001', $2, 0)`,
  [PRE, REF],
);
await db.query(`insert into public.treasury (user_id, core_node) values ($1, 50)`, [PRE]);
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 50, 'welcome_bonus', 'pre-existing')`,
  [PRE],
);

const refBeforePre = await db.query(
  `select p.referral_earnings, t.core_node from public.profiles p
     join public.treasury t on t.user_id=p.id where p.id=$1`,
  [REF],
);
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'pre@bv.test', '{"referral_code":"REF10"}'::jsonb)`,
  [PRE],
);
const refAfterPre = await db.query(
  `select p.referral_earnings, t.core_node from public.profiles p
     join public.treasury t on t.user_id=p.id where p.id=$1`,
  [REF],
);
check(
  'profil sedia ada: +10 tidak dibayar dua kali',
  num(refAfterPre.rows[0].core_node) === num(refBeforePre.rows[0].core_node) &&
    num(refAfterPre.rows[0].referral_earnings) === num(refBeforePre.rows[0].referral_earnings),
);
const preLedger = await db.query(
  `select count(*)::int as n from public.ledger
    where user_id=$1 and type='welcome_bonus'`,
  [PRE],
);
check('profil sedia ada: welcome ledger tidak berganda', num(preLedger.rows[0].n) === 1);

// ── Tier 2: top-up pertama $10 → +90, idempotent ─────────────────────────────
await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('O1', $1, 500, 10)`,
  [NEW1],
);

const firstCall = await db.query(`select public.apply_affiliate_rewards('PAY1','O1') as result`);
const firstResult = asJson(firstCall.rows[0].result);
check('topup: panggilan pertama bayar +90', firstResult.first_topup_bonus === true);
check('topup: tiada komisen tunai untuk $10', firstResult.cash_commission === false);

const afterFirst = await db.query(
  `select p.referral_earnings, t.core_node, t.settlement_vault
     from public.profiles p join public.treasury t on t.user_id=p.id
    where p.id=$1`,
  [REF],
);
check('topup: jumlah kredit referrer 10+90=100', num(afterFirst.rows[0].core_node) === 100);
check('topup: referral_earnings 100', num(afterFirst.rows[0].referral_earnings) === 100);
check('topup: settlement_vault tidak disentuh', num(afterFirst.rows[0].settlement_vault) === 0);

const payerFlagAfterFirst = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [NEW1],
);
check('topup: flag pengguna dirujuk menjadi true', payerFlagAfterFirst.rows[0].referral_bonus_claimed === true);

const topupLedger = await db.query(
  `select wallet, amount, type from public.ledger
    where user_id=$1 and type='affiliate_topup_bonus'`,
  [REF],
);
check('topup: ledger affiliate_topup_bonus sekali', topupLedger.rows.length === 1);
check(
  'topup: affiliate_topup_bonus 90 ke core_node',
  topupLedger.rows[0].wallet === 'core_node' && num(topupLedger.rows[0].amount) === 90,
);

// IPN yang sama dihantar dua kali.
const secondCall = await db.query(`select public.apply_affiliate_rewards('PAY1','O1') as result`);
const secondResult = asJson(secondCall.rows[0].result);
check('idempotent: panggilan kedua tidak bayar +90', secondResult.first_topup_bonus === false);
check('idempotent: credits_added 0', num(secondResult.credits_added) === 0);

const afterSecond = await db.query(
  `select p.referral_earnings, t.core_node, t.settlement_vault
     from public.profiles p join public.treasury t on t.user_id=p.id
    where p.id=$1`,
  [REF],
);
check('idempotent: core_node kekal 100', num(afterSecond.rows[0].core_node) === 100);
check('idempotent: referral_earnings kekal 100', num(afterSecond.rows[0].referral_earnings) === 100);

const ledgerCountAfterDup = await db.query(
  `select count(*)::int as n from public.ledger
    where user_id=$1 and type='affiliate_topup_bonus'`,
  [REF],
);
check('idempotent: ledger tidak berganda', num(ledgerCountAfterDup.rows[0].n) === 1);

const eventCountAfterDup = await db.query(
  `select count(*)::int as n from public.affiliate_reward_events
    where beneficiary_id=$1`,
  [REF],
);
check('idempotent: affiliate_reward_events tidak berganda', num(eventCountAfterDup.rows[0].n) === 1);

// Top-up kedua (bukan pertama) → tiada +90 lagi.
await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('O2', $1, 1250, 25)`,
  [NEW1],
);
const laterCall = await db.query(`select public.apply_affiliate_rewards('PAY2','O2') as result`);
const laterResult = asJson(laterCall.rows[0].result);
check('topup kedua: tiada bonus +90', laterResult.first_topup_bonus === false);
check('topup kedua: tiada komisen $25', laterResult.cash_commission === false);

const afterLater = await db.query(
  `select t.core_node, t.settlement_vault from public.treasury t where t.user_id=$1`,
  [REF],
);
check('topup kedua: baki kekal 100', num(afterLater.rows[0].core_node) === 100);
check('topup kedua: settlement kekal 0', num(afterLater.rows[0].settlement_vault) === 0);

// ── Tier 3: top-up pertama $50 → +90 dan $5, idempotent ──────────────────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new2@bv.test', '{"referral_code":"REF10"}'::jsonb)`,
  [NEW2],
);
const refAfterSignup2 = await db.query(
  `select referral_earnings from public.profiles where id=$1`,
  [REF],
);
check('signup kedua: referrer +10 lagi', num(refAfterSignup2.rows[0].referral_earnings) === 110);

await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('O3', $1, 2500, 50)`,
  [NEW2],
);
const highRoller = await db.query(`select public.apply_affiliate_rewards('PAY3','O3') as result`);
const highResult = asJson(highRoller.rows[0].result);
check('high roller: bonus top-up pertama dibayar', highResult.first_topup_bonus === true);
check('high roller: komisen $5 dibayar', highResult.cash_commission === true);

const afterHigh = await db.query(
  `select p.referral_earnings, t.core_node, t.settlement_vault
     from public.profiles p join public.treasury t on t.user_id=p.id
    where p.id=$1`,
  [REF],
);
check('high roller: core_node 110+90=200', num(afterHigh.rows[0].core_node) === 200);
check('high roller: settlement_vault +5', num(afterHigh.rows[0].settlement_vault) === 5);
check('high roller: referral_earnings 200', num(afterHigh.rows[0].referral_earnings) === 200);

const payerFlagAfterHigh = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [NEW2],
);
check('high roller: flag pengguna dirujuk true', payerFlagAfterHigh.rows[0].referral_bonus_claimed === true);

const cashLedger = await db.query(
  `select wallet, amount, type from public.ledger
    where user_id=$1 and type='affiliate_cash_commission'`,
  [REF],
);
check('high roller: ledger affiliate_cash_commission sekali', cashLedger.rows.length === 1);
check(
  'high roller: komisen 5 ke settlement_vault',
  cashLedger.rows[0].wallet === 'settlement_vault' &&
    num(cashLedger.rows[0].amount) === 5,
);

const cashEvent = await db.query(
  `select amount, kind from public.affiliate_reward_events
    where beneficiary_id=$1 and kind='affiliate_cash_commission'`,
  [REF],
);
check('high roller: event komisen 5.00 USD', cashEvent.rows.length === 1 && num(cashEvent.rows[0].amount) === 5);

// IPN $50 yang sama dihantar dua kali.
const highRollerDup = await db.query(`select public.apply_affiliate_rewards('PAY3','O3') as result`);
const highDupResult = asJson(highRollerDup.rows[0].result);
check('high roller idempotent: +90 tidak berganda', highDupResult.first_topup_bonus === false);
check('high roller idempotent: $5 tidak berganda', highDupResult.cash_commission === false);

const afterHighDup = await db.query(
  `select t.core_node, t.settlement_vault from public.treasury t where t.user_id=$1`,
  [REF],
);
check('high roller idempotent: core_node kekal 200', num(afterHighDup.rows[0].core_node) === 200);
check('high roller idempotent: settlement kekal 5', num(afterHighDup.rows[0].settlement_vault) === 5);

const cashLedgerDup = await db.query(
  `select count(*)::int as n from public.ledger
    where user_id=$1 and type='affiliate_cash_commission'`,
  [REF],
);
check('high roller idempotent: ledger komisen kekal 1', num(cashLedgerDup.rows[0].n) === 1);

const cashEventDup = await db.query(
  `select count(*)::int as n from public.affiliate_reward_events
    where beneficiary_id=$1 and kind='affiliate_cash_commission'`,
  [REF],
);
check('high roller idempotent: event komisen kekal 1', num(cashEventDup.rows[0].n) === 1);

// ── Pendaftaran tanpa referral → tiada bonus kepada sesiapa ──────────────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new3@bv.test', '{}'::jsonb)`,
  [NEW3],
);
const new3 = await db.query(`select referred_by from public.profiles where id=$1`, [NEW3]);
check('tanpa referral: referred_by null', new3.rows[0].referred_by === null);

await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('O4', $1, 5000, 100)`,
  [NEW3],
);
const noRefCall = await db.query(`select public.apply_affiliate_rewards('PAY4','O4') as result`);
const noRefResult = asJson(noRefCall.rows[0].result);
check('tanpa referral: reason no_referrer', noRefResult.reason === 'no_referrer');

const refUnchanged = await db.query(
  `select t.core_node, t.settlement_vault from public.treasury t where t.user_id=$1`,
  [REF],
);
check('tanpa referral: baki referrer tidak berubah', num(refUnchanged.rows[0].core_node) === 200);
check('tanpa referral: settlement tidak berubah', num(refUnchanged.rows[0].settlement_vault) === 5);

// ── Founding Affiliate: kounter, badge, had 100, idempotency ─────────────────
const refBadge = await db.query(
  `select successful_referral_topups, is_founding_affiliate
     from public.profiles where id=$1`,
  [REF],
);
check('founding: kounter REF = 2 selepas 2 top-up', num(refBadge.rows[0].successful_referral_topups) === 2);
check('founding: REF belum layak pada 2', refBadge.rows[0].is_founding_affiliate === false);

const FOUND_A = '77777777-7777-7777-7777-777777777777';
const FOUND_B = '88888888-8888-8888-8888-888888888888';
const FOUND_C = '99999999-9999-9999-9999-999999999999';

for (const [id, code] of [[FOUND_A, 'FOUNDA01'], [FOUND_B, 'FOUNDB01'], [FOUND_C, 'FOUNDC01']]) {
  await db.query(
    `insert into public.profiles (id, email, referral_code, successful_referral_topups, is_founding_affiliate)
     values ($1, $2, $3, 9, false)`,
    [id, `${code.toLowerCase()}@bv.test`, code],
  );
}

// FOUND_A: 9 → 10, slot pertama (count 0 → 1)
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'test bonus')`,
  [FOUND_A],
);
const foundA = await db.query(
  `select successful_referral_topups, is_founding_affiliate from public.profiles where id=$1`,
  [FOUND_A],
);
check('founding: 10 top-up → badge diberi', foundA.rows[0].is_founding_affiliate === true);
check('founding: kounter FOUND_A = 10', num(foundA.rows[0].successful_referral_topups) === 10);

const statsAfterA = await db.query(
  `select total_founding_affiliates_claimed from public.system_stats where id=true`,
);
check('founding: kounter global = 1', num(statsAfterA.rows[0].total_founding_affiliates_claimed) === 1);

const auditA = await db.query(
  `select action, target_type, target_id, after
     from public.admin_audit_log
    where action='founding_affiliate_awarded' and target_id=$1`,
  [FOUND_A],
);
check('founding: audit log FOUND_A ditulis sekali', auditA.rows.length === 1);
check(
  'founding: audit log ada before/after yang betul',
  auditA.rows[0].target_type === 'profile' &&
    asJson(auditA.rows[0].after).successful_referral_topups === 10,
);

// FOUND_B: slot ke-100 (count 99 → 100)
await db.query(`update public.system_stats set total_founding_affiliates_claimed=99 where id=true`);
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'test bonus')`,
  [FOUND_B],
);
const foundB = await db.query(
  `select successful_referral_topups, is_founding_affiliate from public.profiles where id=$1`,
  [FOUND_B],
);
check('founding: slot ke-100 diberi', foundB.rows[0].is_founding_affiliate === true);
const statsAfterB = await db.query(
  `select total_founding_affiliates_claimed from public.system_stats where id=true`,
);
check('founding: kounter global = 100', num(statsAfterB.rows[0].total_founding_affiliates_claimed) === 100);

// FOUND_C: cap sudah penuh → 10 top-up tetapi tiada badge
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'test bonus')`,
  [FOUND_C],
);
const foundC = await db.query(
  `select successful_referral_topups, is_founding_affiliate from public.profiles where id=$1`,
  [FOUND_C],
);
check('founding: cap 100 tidak boleh dilangkau', foundC.rows[0].is_founding_affiliate === false);
check('founding: kounter FOUND_C tetap naik ke 10', num(foundC.rows[0].successful_referral_topups) === 10);
const statsAfterC = await db.query(
  `select total_founding_affiliates_claimed from public.system_stats where id=true`,
);
check('founding: kounter global kekal 100', num(statsAfterC.rows[0].total_founding_affiliates_claimed) === 100);

// Bonus tambahan untuk FOUND_A tidak memberi badge kedua
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 90, 'affiliate_topup_bonus', 'test bonus')`,
  [FOUND_A],
);
const foundAAfter = await db.query(
  `select successful_referral_topups, is_founding_affiliate from public.profiles where id=$1`,
  [FOUND_A],
);
check('founding: kounter FOUND_A naik ke 11', num(foundAAfter.rows[0].successful_referral_topups) === 11);
check('founding: badge tidak diberi dua kali', foundAAfter.rows[0].is_founding_affiliate === true);
const auditACount = await db.query(
  `select count(*)::int as n from public.admin_audit_log
    where action='founding_affiliate_awarded' and target_id=$1`,
  [FOUND_A],
);
check('founding: audit log FOUND_A kekal 1', num(auditACount.rows[0].n) === 1);

// Ledger jenis lain tidak menaikkan kounter
const foundCBefore = await db.query(
  `select successful_referral_topups from public.profiles where id=$1`,
  [FOUND_C],
);
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description)
   values ($1, 'core_node', 50, 'welcome_bonus', 'test')`,
  [FOUND_C],
);
const foundCAfter = await db.query(
  `select successful_referral_topups from public.profiles where id=$1`,
  [FOUND_C],
);
check(
  'founding: welcome_bonus tidak menaikkan kounter',
  num(foundCAfter.rows[0].successful_referral_topups) === num(foundCBefore.rows[0].successful_referral_topups),
);

// RPC get_affiliate_stats memulangkan medan Founding Affiliate
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [REF]);
const statsRef = await db.query(`select * from public.get_affiliate_stats()`);
check('stats: RPC pulangkan satu baris', statsRef.rows.length === 1);
check('stats: successful_referral_topups = 2', num(statsRef.rows[0].successful_referral_topups) === 2);
check('stats: topups = 2', num(statsRef.rows[0].topups) === 2);
check('stats: is_founding_affiliate false', statsRef.rows[0].is_founding_affiliate === false);
check('stats: total_founding = 100', num(statsRef.rows[0].total_founding_affiliates_claimed) === 100);
check('stats: cash_commission = 5', num(statsRef.rows[0].cash_commission) === 5);

await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [FOUND_A]);
const statsFoundA = await db.query(`select * from public.get_affiliate_stats()`);
check('stats: FOUND_A is_founding true', statsFoundA.rows[0].is_founding_affiliate === true);
check('stats: FOUND_A successful_referral_topups = 11', num(statsFoundA.rows[0].successful_referral_topups) === 11);

// Grant RPC
const statsGrants = await db.query(`
  select r.rolname,
         has_function_privilege(r.rolname, 'public.get_affiliate_stats()', 'execute') as can_exec
  from (values ('anon'), ('authenticated')) as r(rolname)
`);
check('stats: anon tiada EXECUTE', statsGrants.rows.find((r) => r.rolname === 'anon').can_exec === false);
check('stats: authenticated ada EXECUTE', statsGrants.rows.find((r) => r.rolname === 'authenticated').can_exec === true);

// ── Validasi input ───────────────────────────────────────────────────────────
await expectError(
  'validasi: payment_id kosong ditolak',
  `select public.apply_affiliate_rewards('', 'O1')`,
  'payment_id_required',
);
await expectError(
  'validasi: order_id kosong ditolak',
  `select public.apply_affiliate_rewards('PAY1', '')`,
  'order_id_required',
);
await expectError(
  'validasi: order tidak wujud ditolak',
  `select public.apply_affiliate_rewards('PAY9', 'O9')`,
  'payment_intent_not_found',
);

// ── Grant: hanya service_role boleh panggil ──────────────────────────────────
const grants = await db.query(`
  select r.rolname,
         has_function_privilege(r.rolname, 'public.apply_affiliate_rewards(text,text)', 'execute') as can_exec
  from (values ('anon'), ('authenticated'), ('service_role')) as r(rolname)
`);
const grant = (role) => grants.rows.find((r) => r.rolname === role)?.can_exec;
check('grant: anon tiada EXECUTE', grant('anon') === false);
check('grant: authenticated tiada EXECUTE', grant('authenticated') === false);
check('grant: service_role ada EXECUTE', grant('service_role') === true);

await db.exec(`set role authenticated`);
await expectError(
  'authenticated: affiliate_reward_events tidak boleh dibaca',
  `select count(*) from public.affiliate_reward_events`,
  'permission denied',
);
await expectError(
  'authenticated: apply_affiliate_rewards ditolak',
  `select public.apply_affiliate_rewards('PAY1','O1')`,
  'permission denied',
);
await db.exec(`reset role`);

// ── Pendaftaran selepas migrasi, kemudian migrasi dijalankan semula ──────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new4@bv.test', '{"referral_code":"REF10"}'::jsonb)`,
  [NEW4],
);
const new4Before = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [NEW4],
);
check('selepas migrasi: pendaftar baharu flag false', new4Before.rows[0].referral_bonus_claimed === false);

try {
  await db.exec(tieredMigration);
  check('migrasi tiered selamat dijalankan semula', true);
} catch (err) {
  check('migrasi tiered selamat dijalankan semula', false, err.message.split('\n')[0]);
}

const new4After = await db.query(
  `select referral_bonus_claimed from public.profiles where id=$1`,
  [NEW4],
);
check(
  'migrasi semula: pendaftar baharu TIDAK di-backfill jadi claimed',
  new4After.rows[0].referral_bonus_claimed === false,
);

const refAfterRerun = await db.query(
  `select t.core_node, t.settlement_vault from public.treasury t where t.user_id=$1`,
  [REF],
);
check('migrasi semula: baki tidak berubah', num(refAfterRerun.rows[0].core_node) === 210);
check('migrasi semula: settlement tidak berubah', num(refAfterRerun.rows[0].settlement_vault) === 5);

// ── Preflight: constraint ledger.type yang menyekat mesti menghentikan migrasi ─
const dbGuard = new PGlite();
await dbGuard.exec(`
  create table public.ledger (
    id bigint generated always as identity primary key,
    type text not null check (type in ('topup', 'affiliate_bonus'))
  );
`);
try {
  await dbGuard.exec(tieredMigration);
  check('preflight: constraint menyekat dikesan', false, 'migrasi tidak berhenti');
} catch (err) {
  check(
    'preflight: constraint menyekat dikesan',
    `${err.message}`.toLowerCase().includes('ledger_type_constraint_mismatch'),
    `${err.message}`.split('\n')[0].slice(0, 120),
  );
}
await dbGuard.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
