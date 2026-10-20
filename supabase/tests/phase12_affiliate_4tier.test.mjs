import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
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
const FOUR_TIER = fileURLToPath(
  new URL('../migrations/20261020170000_affiliate_4tier.sql', import.meta.url),
);
const CASH_TIERS = fileURLToPath(
  new URL('../migrations/20261020180000_affiliate_cash_tiers.sql', import.meta.url),
);

const tieredSql = fs.readFileSync(TIERED, 'utf8');
const usdSql = fs.readFileSync(USD, 'utf8');
const foundingSql = fs.readFileSync(FOUNDING, 'utf8');
const fourTierSql = fs.readFileSync(FOUR_TIER, 'utf8');
const cashTiersSql = fs.readFileSync(CASH_TIERS, 'utf8');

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

  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
`);

// ── Apply migrasi ────────────────────────────────────────────────────────────
try {
  await db.exec(tieredSql);
  await db.exec(usdSql);
  await db.exec(foundingSql);
  await db.exec(fourTierSql);
  await db.exec(cashTiersSql);
  await db.exec(`
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  `);
  check('migrasi 4-tier apply', true);
} catch (err) {
  check('migrasi 4-tier apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Helper seed ──────────────────────────────────────────────────────────────
async function addProfile(id, code, referredBy = null, opts = {}) {
  await db.query(
    `insert into public.profiles
       (id, email, referral_code, referred_by, successful_referral_topups,
        is_founding_affiliate, has_topped_up, referral_earnings)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      `${code.toLowerCase()}@bv.test`,
      code,
      referredBy,
      opts.topups ?? 0,
      opts.founding ?? false,
      opts.hasToppedUp ?? false,
      opts.earnings ?? 0,
    ],
  );
}

async function addTier2(upline, prefix, count, markToppedUp = true) {
  for (let i = 0; i < count; i += 1) {
    const id = randomUUID();
    await addProfile(id, `${prefix}${i}`.toUpperCase().slice(0, 8), upline, {
      hasToppedUp: markToppedUp,
    });
  }
}

async function topup(orderId, userId, amount) {
  await db.query(
    `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
     values ($1, $2, 500, $3)`,
    [orderId, userId, amount],
  );
}

async function call(orderId, paymentId) {
  const res = await db.query(
    `select public.apply_affiliate_rewards($1, $2) as result`,
    [paymentId, orderId],
  );
  return typeof res.rows[0].result === 'string'
    ? JSON.parse(res.rows[0].result)
    : res.rows[0].result;
}

async function ledger(userId, type) {
  const res = await db.query(
    `select wallet, amount, type from public.ledger
      where user_id=$1 and type=$2 order by created_at, id`,
    [userId, type],
  );
  return res.rows;
}

async function balance(userId) {
  const res = await db.query(
    `select core_node, settlement_vault, referral_earnings
       from public.treasury t
       join public.profiles p on p.id=t.user_id
      where t.user_id=$1`,
    [userId],
  );
  return res.rows[0];
}

// ── Chain utama: PAYER → L1 → L2 → L3 → L4 → L5 ─────────────────────────────
const PAYER = '10000000-0000-0000-0000-000000000001';
const L1 = '11000000-0000-0000-0000-000000000001';
const L2 = '12000000-0000-0000-0000-000000000001';
const L3 = '13000000-0000-0000-0000-000000000001';
const L4 = '14000000-0000-0000-0000-000000000001';
const L5 = '15000000-0000-0000-0000-000000000001';

await addProfile(L5, 'L5CODE01');
await addProfile(L4, 'L4CODE01', L5, { founding: true });
await addProfile(L3, 'L3CODE01', L4, { topups: 10 });
await addProfile(L2, 'L2CODE01', L3, { topups: 5 });
await addProfile(L1, 'L1CODE01', L2, { topups: 9, hasToppedUp: true });
await addProfile(PAYER, 'PAYER001', L1);
await addTier2(L2, 't2a', 4); // L1 + 4 = 5 active Tier 2 di bawah L3

await topup('O1', PAYER, 10);
const first = await call('O1', 'PAY1');
check('4tier: L1 10% dibayar', first.tier1 === true);
check('4tier: L2 3% dibayar (syarat 3 aktif)', first.tier2 === true);
check('4tier: L3 2% dibayar (syarat 10 T1 + 5 T2)', first.tier3 === true);
check('4tier: L4 1% dibayar (Founding)', first.tier4 === true);
check('4tier: cash_amounts tier1 = 1.00', num(first.cash_amounts.tier1) === 1);
check('4tier: cash_amounts tier2 = 0.30', num(first.cash_amounts.tier2) === 0.3);
check('4tier: cash_amounts tier3 = 0.20', num(first.cash_amounts.tier3) === 0.2);
check('4tier: cash_amounts tier4 = 0.10', num(first.cash_amounts.tier4) === 0.1);

const l1Bal = await balance(L1);
const l2Bal = await balance(L2);
const l3Bal = await balance(L3);
const l4Bal = await balance(L4);
check('4tier: L1 settlement_vault 1.00', num(l1Bal.settlement_vault) === 1);
check('4tier: L2 settlement_vault 0.30', num(l2Bal.settlement_vault) === 0.3);
check('4tier: L3 settlement_vault 0.20', num(l3Bal.settlement_vault) === 0.2);
check('4tier: L4 settlement_vault 0.10', num(l4Bal.settlement_vault) === 0.1);
check('4tier: L1 core_node 90', num(l1Bal.core_node) === 90);
check('4tier: L2 core_node 10', num(l2Bal.core_node) === 10);
check('4tier: L3 core_node 5', num(l3Bal.core_node) === 5);
check('4tier: L4 core_node 2', num(l4Bal.core_node) === 2);
check('4tier: L1 referral_earnings 90', num(l1Bal.referral_earnings) === 90);

check('4tier: ledger L1 affiliate_cash_tier1', (await ledger(L1, 'affiliate_cash_tier1')).length === 1);
const l1Tier1 = (await ledger(L1, 'affiliate_cash_tier1'))[0];
check(
  '4tier: L1 wallet/amount betul',
  l1Tier1.wallet === 'settlement_vault' && num(l1Tier1.amount) === 1,
);
check('4tier: ledger L2 affiliate_cash_tier2 0.30', num((await ledger(L2, 'affiliate_cash_tier2'))[0].amount) === 0.3);
check('4tier: ledger L3 affiliate_cash_tier3 0.20', num((await ledger(L3, 'affiliate_cash_tier3'))[0].amount) === 0.2);
check('4tier: ledger L4 affiliate_cash_tier4 0.10', num((await ledger(L4, 'affiliate_cash_tier4'))[0].amount) === 0.1);
check('4tier: ledger L1 affiliate_tier1 90', (await ledger(L1, 'affiliate_tier1')).length === 1);
check('4tier: ledger L1 kredit amount 90', num((await ledger(L1, 'affiliate_tier1'))[0].amount) === 90);
check('4tier: ledger L2 affiliate_tier2 10', num((await ledger(L2, 'affiliate_tier2'))[0].amount) === 10);
check('4tier: ledger L3 affiliate_tier3 5', num((await ledger(L3, 'affiliate_tier3'))[0].amount) === 5);
check('4tier: ledger L4 affiliate_tier4 2', num((await ledger(L4, 'affiliate_tier4'))[0].amount) === 2);
check('4tier: L5 di luar 4 level tidak dibayar', (await ledger(L5, 'affiliate_cash_tier4')).length === 0);

const l1After = await db.query(
  `select successful_referral_topups, is_founding_affiliate, has_topped_up
     from public.profiles where id=$1`,
  [L1],
);
check('4tier: kounter L1 9→10', num(l1After.rows[0].successful_referral_topups) === 10);
check('4tier: L1 jadi Founding Affiliate', l1After.rows[0].is_founding_affiliate === true);

const payerAfter = await db.query(
  `select has_topped_up from public.profiles where id=$1`,
  [PAYER],
);
check('4tier: PAYER ditanda has_topped_up', payerAfter.rows[0].has_topped_up === true);

const stats = await db.query(
  `select total_founding_affiliates_claimed from public.system_stats where id=true`,
);
check('4tier: kounter Founding global = 1', num(stats.rows[0].total_founding_affiliates_claimed) === 1);

// ── Idempotency: IPN sama dua kali ──────────────────────────────────────────
const beforeDup = await balance(L1);
const dup = await call('O1', 'PAY1');
check('4tier idempotent: tier1 false', dup.tier1 === false);
check('4tier idempotent: tier2 false', dup.tier2 === false);
check('4tier idempotent: tier3 false', dup.tier3 === false);
check('4tier idempotent: tier4 false', dup.tier4 === false);

const afterDupL1 = await balance(L1);
check(
  '4tier idempotent: L1 settlement tidak berganda',
  num(afterDupL1.settlement_vault) === num(beforeDup.settlement_vault),
);
check(
  '4tier idempotent: L1 core_node tidak berganda',
  num(afterDupL1.core_node) === num(beforeDup.core_node),
);
check('4tier idempotent: L1 kounter kekal 10', num(l1After.rows[0].successful_referral_topups) === 10);
check('4tier idempotent: ledger cash tier1 kekal 1', (await ledger(L1, 'affiliate_cash_tier1')).length === 1);
check('4tier idempotent: ledger kredit tier1 kekal 1', (await ledger(L1, 'affiliate_tier1')).length === 1);

// ── Top-up kedua (payment_id baharu): 10% daripada $50 ──────────────────────
await topup('O2', PAYER, 50);
const second = await call('O2', 'PAY2');
check('4tier: top-up kedua bayar tier1 lagi', second.tier1 === true);
check('4tier: top-up kedua bayar tier2 lagi', second.tier2 === true);
check('4tier: top-up kedua bayar tier3 lagi', second.tier3 === true);
check('4tier: top-up kedua bayar tier4 lagi', second.tier4 === true);
check('4tier: cash tier1 $50 = 5.00', num(second.cash_amounts.tier1) === 5);

const l1AfterSecond = await balance(L1);
const l2AfterSecond = await balance(L2);
const l3AfterSecond = await balance(L3);
const l4AfterSecond = await balance(L4);
check('4tier: L1 settlement_vault 6.00', num(l1AfterSecond.settlement_vault) === 6);
check('4tier: L2 settlement_vault 1.80', num(l2AfterSecond.settlement_vault) === 1.8);
check('4tier: L3 settlement_vault 1.20', num(l3AfterSecond.settlement_vault) === 1.2);
check('4tier: L4 settlement_vault 0.60', num(l4AfterSecond.settlement_vault) === 0.6);
check('4tier: L1 core_node 180', num(l1AfterSecond.core_node) === 180);
check('4tier: L2 core_node 20', num(l2AfterSecond.core_node) === 20);
check('4tier: L3 core_node 10', num(l3AfterSecond.core_node) === 10);
check('4tier: L4 core_node 4', num(l4AfterSecond.core_node) === 4);
check('4tier: L1 referral_earnings 180', num(l1AfterSecond.referral_earnings) === 180);
const l1CounterSecond = await db.query(
  `select successful_referral_topups from public.profiles where id=$1`,
  [L1],
);
check('4tier: kounter L1 tidak naik pada top-up kedua', num(l1CounterSecond.rows[0].successful_referral_topups) === 10);
check('4tier: ledger cash tier1 L1 = 2 baris', (await ledger(L1, 'affiliate_cash_tier1')).length === 2);
check('4tier: ledger kredit tier1 L1 = 2 baris', (await ledger(L1, 'affiliate_tier1')).length === 2);
check('4tier: tiada flat affiliate_cash_commission', (await ledger(L1, 'affiliate_cash_commission')).length === 0);

// RPC stats: jumlah komisen tunai semua tier
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [L1]);
const statsL1 = await db.query(`select * from public.get_affiliate_stats()`);
check('stats: cash_commission L1 = 6.00', num(statsL1.rows[0].cash_commission) === 6);
check('stats: referral_earnings L1 = 180', num(statsL1.rows[0].referral_earnings) === 180);
check('stats: topups L1 = 10', num(statsL1.rows[0].topups) === 10);
check('stats: L1 is_founding true', statsL1.rows[0].is_founding_affiliate === true);
check('stats: L1 active_directs = 10', num(statsL1.rows[0].active_directs) === 10);
check('stats: L1 squad_active = 0', num(statsL1.rows[0].squad_active) === 0);

await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [L3]);
const statsL3 = await db.query(`select * from public.get_affiliate_stats()`);
check('stats: L3 active_directs = 10', num(statsL3.rows[0].active_directs) === 10);
check('stats: L3 squad_active = 5', num(statsL3.rows[0].squad_active) === 5);

// ── Syarat L2 gagal: L2 tidak dapat, L3/L4 masih dapat ──────────────────────
const FPAYER = '20000000-0000-0000-0000-000000000001';
const F1 = '21000000-0000-0000-0000-000000000001';
const F2 = '22000000-0000-0000-0000-000000000001';
const F3 = '23000000-0000-0000-0000-000000000001';
const F4 = '24000000-0000-0000-0000-000000000001';
await addProfile(F4, 'F4CODE01', null, { founding: true });
await addProfile(F3, 'F3CODE01', F4, { topups: 10 });
await addProfile(F2, 'F2CODE01', F3, { topups: 2 });
await addProfile(F1, 'F1CODE01', F2, { hasToppedUp: true });
await addProfile(FPAYER, 'FPAYER01', F1);
await addTier2(F2, 't2f', 4);

await topup('OF', FPAYER, 10);
const failL2 = await call('OF', 'PAYF');
check('syarat L2 gagal: L1 masih 10%', failL2.tier1 === true);
check('syarat L2 gagal: L2 tidak dapat 3%', failL2.tier2 === false);
check('syarat L2 gagal: L3 masih 2%', failL2.tier3 === true);
check('syarat L2 gagal: L4 masih 1%', failL2.tier4 === true);
check('syarat L2 gagal: tiada ledger cash tier2 F2', (await ledger(F2, 'affiliate_cash_tier2')).length === 0);
check('syarat L2 gagal: tiada ledger kredit tier2 F2', (await ledger(F2, 'affiliate_tier2')).length === 0);

// ── Syarat L3 gagal: Tier 2 aktif hanya 4 ───────────────────────────────────
const GPAYER = '30000000-0000-0000-0000-000000000001';
const G1 = '31000000-0000-0000-0000-000000000001';
const G2 = '32000000-0000-0000-0000-000000000001';
const G3 = '33000000-0000-0000-0000-000000000001';
const G4 = '34000000-0000-0000-0000-000000000001';
await addProfile(G4, 'G4CODE01', null, { founding: true });
await addProfile(G3, 'G3CODE01', G4, { topups: 10 });
await addProfile(G2, 'G2CODE01', G3, { topups: 5 });
await addProfile(G1, 'G1CODE01', G2, { hasToppedUp: true });
await addProfile(GPAYER, 'GPAYER01', G1);
await addTier2(G2, 't2g', 3); // G1 + 3 = 4 Tier 2 aktif

await topup('OG', GPAYER, 10);
const failL3 = await call('OG', 'PAYG');
check('syarat L3 gagal: L1 10%', failL3.tier1 === true);
check('syarat L3 gagal: L2 3%', failL3.tier2 === true);
check('syarat L3 gagal: L3 tidak dapat 2%', failL3.tier3 === false);
check('syarat L3 gagal: L4 masih 1%', failL3.tier4 === true);
check('syarat L3 gagal: tiada ledger cash tier3 G3', (await ledger(G3, 'affiliate_cash_tier3')).length === 0);
check('syarat L3 gagal: tiada ledger kredit tier3 G3', (await ledger(G3, 'affiliate_tier3')).length === 0);

// ── Syarat L4 gagal: bukan Founding Affiliate ───────────────────────────────
const HPAYER = '40000000-0000-0000-0000-000000000001';
const H1 = '41000000-0000-0000-0000-000000000001';
const H2 = '42000000-0000-0000-0000-000000000001';
const H3 = '43000000-0000-0000-0000-000000000001';
const H4 = '44000000-0000-0000-0000-000000000001';
await addProfile(H4, 'H4CODE01', null, { founding: false });
await addProfile(H3, 'H3CODE01', H4, { topups: 10 });
await addProfile(H2, 'H2CODE01', H3, { topups: 5 });
await addProfile(H1, 'H1CODE01', H2, { hasToppedUp: true });
await addProfile(HPAYER, 'HPAYER01', H1);
await addTier2(H2, 't2h', 4);

await topup('OH', HPAYER, 10);
const failL4 = await call('OH', 'PAYH');
check('syarat L4 gagal: L1 10%', failL4.tier1 === true);
check('syarat L4 gagal: L2 3%', failL4.tier2 === true);
check('syarat L4 gagal: L3 2%', failL4.tier3 === true);
check('syarat L4 gagal: L4 tidak dapat 1%', failL4.tier4 === false);
check('syarat L4 gagal: tiada ledger cash tier4 H4', (await ledger(H4, 'affiliate_cash_tier4')).length === 0);
check('syarat L4 gagal: tiada ledger kredit tier4 H4', (await ledger(H4, 'affiliate_tier4')).length === 0);

// ── Signup tidak lagi memberi bonus affiliate ───────────────────────────────
const NEWUSER = '50000000-0000-0000-0000-000000000001';
const beforeSignup = await balance(L4);
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new-4tier@bv.test', '{"referral_code":"L4CODE01"}'::jsonb)`,
  [NEWUSER],
);
const afterSignup = await balance(L4);
check('signup: tiada affiliate_signup kepada referrer', num(afterSignup.core_node) === num(beforeSignup.core_node));
check('signup: tiada ledger affiliate_signup', (await ledger(L4, 'affiliate_signup')).length === 0);
const newUserTreasury = await db.query(
  `select core_node from public.treasury where user_id=$1`,
  [NEWUSER],
);
check('signup: welcome 50 kekal', num(newUserTreasury.rows[0].core_node) === 50);

// ── Grant: hanya service_role boleh panggil RPC utama ───────────────────────
const grants = await db.query(`
  select r.rolname,
         has_function_privilege(r.rolname, 'public.apply_affiliate_rewards(text,text)', 'execute') as can_exec
  from (values ('anon'), ('authenticated'), ('service_role')) as r(rolname)
`);
const canExec = (role) => grants.rows.find((r) => r.rolname === role)?.can_exec;
check('grant: anon tiada EXECUTE', canExec('anon') === false);
check('grant: authenticated tiada EXECUTE', canExec('authenticated') === false);
check('grant: service_role ada EXECUTE', canExec('service_role') === true);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
