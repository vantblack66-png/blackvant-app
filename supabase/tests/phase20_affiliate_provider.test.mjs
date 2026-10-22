/**
 * Ujian K2: reward affiliate untuk penyedia selain NOWPayments (Dodo).
 *
 * Kontrak yang diuji:
 *  - apply_affiliate_rewards_provider('dodo', ...) membayar 10% / 3% / 2% / 1%
 *    daripada nilai USD, ke settlement_vault, plus kredit 90/10/5/2
 *  - profiles.has_topped_up ditetapkan true untuk pembayar
 *  - kounter successful_referral_topups upline langsung naik sekali sahaja
 *  - replay IPN tidak membayar dua kali
 *  - wrapper NOWPayments (apply_affiliate_rewards) masih berfungsi melalui
 *    payment_intents
 *  - service_role sahaja; anon/authenticated tiada EXECUTE
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const M = (name) => fs.readFileSync(
  fileURLToPath(new URL(`../migrations/${name}`, import.meta.url)),
  'utf8',
);

const chain = [
  M('20261020140000_affiliate_tiered_rewards.sql'),
  M('20261020150000_affiliate_commission_usd.sql'),
  M('20261020160000_founding_affiliate_badge.sql'),
  M('20261020170000_affiliate_4tier.sql'),
  M('20261020180000_affiliate_cash_tiers.sql'),
  M('20261023110000_affiliate_rewards_provider.sql'),
];

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};
const num = (v) => Number(v ?? 0);

const db = new PGlite();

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

let applied = true;
try {
  for (const sql of chain) await db.exec(sql);
} catch (err) {
  applied = false;
  check('migrasi affiliate + provider apply', false, err.message.split('\n')[0]);
  console.error(err);
}
check('migrasi affiliate + provider apply', applied);
if (!applied) {
  console.log('\n0/1 lulus');
  process.exit(1);
}

// ── Fixture: rantaian 4 tier + 5 downline Tier 2 ────────────────────────────
const payer = 'a0000000-0000-4000-8000-000000000001';
const payer2 = 'a0000000-0000-4000-8000-000000000002';
const payer3 = 'a0000000-0000-4000-8000-000000000003';
const loner = 'a0000000-0000-4000-8000-000000000009';
const L1 = 'b0000000-0000-4000-8000-000000000001';
const L2 = 'b0000000-0000-4000-8000-000000000002';
const L3 = 'b0000000-0000-4000-8000-000000000003';
const L4 = 'b0000000-0000-4000-8000-000000000004';

const people = [
  [L4, 'l4@test.local'], [L3, 'l3@test.local'], [L2, 'l2@test.local'], [L1, 'l1@test.local'],
  [payer, 'payer@test.local'], [payer2, 'payer2@test.local'], [payer3, 'payer3@test.local'],
  [loner, 'loner@test.local'],
];
for (let i = 1; i <= 5; i += 1) {
  people.push([`c0000000-0000-4000-8000-00000000000${i}`, `t2.${i}@test.local`]);
  people.push([`d0000000-0000-4000-8000-00000000000${i}`, `t2sub.${i}@test.local`]);
}

await db.exec(`
  insert into public.profiles (id, email) values
    ${people.map(([id, email]) => `('${id}', '${email}')`).join(',\n    ')};

  insert into public.treasury (user_id, core_node, settlement_vault)
    select id, 0, 0 from public.profiles;

  update public.profiles set referred_by = '${L1}' where id = '${payer}';
  update public.profiles set referred_by = '${L1}' where id = '${payer2}';
  update public.profiles set referred_by = '${L1}' where id = '${payer3}';
  update public.profiles set referred_by = '${L2}', successful_referral_topups = 2 where id = '${L1}';
  update public.profiles set referred_by = '${L3}', successful_referral_topups = 3 where id = '${L2}';
  update public.profiles set referred_by = '${L4}', successful_referral_topups = 10 where id = '${L3}';
  update public.profiles set is_founding_affiliate = true where id = '${L4}';

  ${[1, 2, 3, 4, 5].map((i) => `
    update public.profiles set referred_by = '${L3}' where id = 'c0000000-0000-4000-8000-00000000000${i}';
    update public.profiles set referred_by = 'c0000000-0000-4000-8000-00000000000${i}', has_topped_up = true
      where id = 'd0000000-0000-4000-8000-00000000000${i}';`).join('\n')}
`);

const q = async (sql) => (await db.query(sql)).rows;
const bal = async (id) => (await q(`select core_node, settlement_vault, vant_reserve from public.treasury where user_id = '${id}'`))[0];
const prof = async (id) => (await q(`select has_topped_up, successful_referral_topups from public.profiles where id = '${id}'`))[0];
const events = async (order) => num((await q(`select count(*)::int c from public.affiliate_reward_events where order_id = '${order}'`))[0].c);

// ── 1. Top-up Dodo $100 melalui wrapper penyedia ────────────────────────────
let res;
try {
  res = (await q(`select public.apply_affiliate_rewards_provider('dodo','pay_k2_1','${payer}',100.00) as r`))[0].r;
} catch (err) {
  check('provider dodo: panggilan berjaya', false, err.message);
}

const l1 = await bal(L1);
const l2 = await bal(L2);
const l3 = await bal(L3);
const l4 = await bal(L4);
const p1 = await prof(payer);
const pl1 = await prof(L1);

check('provider dodo: tier1 10% = $10.00', num(l1.settlement_vault) === 10, JSON.stringify(l1));
check('provider dodo: tier2 3% = $3.00', num(l2.settlement_vault) === 3, JSON.stringify(l2));
check('provider dodo: tier3 2% = $2.00', num(l3.settlement_vault) === 2, JSON.stringify(l3));
check('provider dodo: tier4 1% = $1.00', num(l4.settlement_vault) === 1, JSON.stringify(l4));
check('provider dodo: kredit 90/10/5/2',
  num(l1.core_node) === 90 && num(l2.core_node) === 10 && num(l3.core_node) === 5 && num(l4.core_node) === 2,
  JSON.stringify({ l1: l1.core_node, l2: l2.core_node, l3: l3.core_node, l4: l4.core_node }));
check('provider dodo: has_topped_up pembayar = true', p1.has_topped_up === true);
check('provider dodo: kounter upline naik 2 -> 3', pl1.successful_referral_topups === 3);
check('provider dodo: 8 event (4 kredit + 4 tunai)', (await events('pay_k2_1')) === 8, `events=${await events('pay_k2_1')}`);
check('provider dodo: all four tiers true',
  res?.tier1 === true && res?.tier2 === true && res?.tier3 === true && res?.tier4 === true
  && res?.cash_tier1 === true && res?.cash_tier4 === true,
  JSON.stringify(res).slice(0, 160));

// ── 2. Replay IPN yang sama: tiada pembayaran berganda ──────────────────────
const before = JSON.stringify(await bal(L1));
const replay = (await q(`select public.apply_affiliate_rewards_provider('dodo','pay_k2_1','${payer}',100.00) as r`))[0].r;
check('replay: semua false',
  replay?.tier1 === false && replay?.tier2 === false && replay?.tier3 === false && replay?.tier4 === false
  && replay?.cash_tier1 === false && replay?.cash_tier4 === false,
  JSON.stringify(replay).slice(0, 160));
check('replay: baki tidak berubah', JSON.stringify(await bal(L1)) === before);
check('replay: event kekal 8', (await events('pay_k2_1')) === 8);
check('replay: has_topped_up kekal true', (await prof(payer)).has_topped_up === true);

// ── 3. Nilai USD berubah: $200 → 20 / 6 / 4 / 2 ────────────────────────────
await q(`select public.apply_affiliate_rewards_provider('dodo','pay_k2_2','${payer3}',200.00)`);
const l1b = await bal(L1);
const l2b = await bal(L2);
check('USD $200: tier1 +$20 = $30.00', num(l1b.settlement_vault) === 30, JSON.stringify(l1b));
check('USD $200: tier2 +$6 = $9.00', num(l2b.settlement_vault) === 9, JSON.stringify(l2b));

// ── 4. Wrapper NOWPayments lama masih berfungsi melalui payment_intents ─────
await db.exec(`
  insert into public.payment_intents (order_id, user_id, credits, amount_usd)
  values ('ORDER-K2-3', '${payer2}', 5000, 50.00);
`);
const legacy = (await q(`select public.apply_affiliate_rewards('PAY-K2-3','ORDER-K2-3') as r`))[0].r;
const l1c = await bal(L1);
check('legacy NOWPayments: tier1 +$5 = $35.00', num(l1c.settlement_vault) === 35, JSON.stringify(l1c));
check('legacy NOWPayments: semua tier true',
  legacy?.tier1 === true && legacy?.tier4 === true, JSON.stringify(legacy).slice(0, 120));
check('legacy NOWPayments: 8 event', (await events('ORDER-K2-3')) === 8);

// ── 5. Pembayar tanpa referrer: has_topped_up tetap ditetapkan ─────────────
const lonerRes = (await q(`select public.apply_affiliate_rewards_provider('dodo','pay_k2_4','${loner}',25.00) as r`))[0].r;
check('tanpa referrer: reason no_referrer', lonerRes?.reason === 'no_referrer', JSON.stringify(lonerRes));
check('tanpa referrer: has_topped_up = true', (await prof(loner)).has_topped_up === true);

// ── 6. Input tidak sah ─────────────────────────────────────────────────────
try {
  await db.query(`select public.apply_affiliate_rewards_provider('DODO!','pay_k2_5','${payer}',10)`);
  check('provider tidak sah ditolak', false, 'tiada ralat');
} catch (err) {
  check('provider tidak sah ditolak', /invalid_provider/.test(err.message), err.message.slice(0, 60));
}
try {
  await db.query(`select public.apply_affiliate_rewards('','ORDER-K2-3')`);
  check('payment_id kosong ditolak', false, 'tiada ralat');
} catch (err) {
  check('payment_id kosong ditolak', /payment_id_required/.test(err.message), err.message.slice(0, 60));
}
try {
  await db.query(`select public.apply_affiliate_rewards('PAY-X','ORDER-TIDAK-WUJUD')`);
  check('order tidak wujud ditolak', false, 'tiada ralat');
} catch (err) {
  check('order tidak wujud ditolak', /payment_intent_not_found/.test(err.message), err.message.slice(0, 60));
}

// ── 7. Grant: service_role sahaja ──────────────────────────────────────────
const grants = (await q(`
  select
    has_function_privilege('anon', 'public.apply_affiliate_rewards_provider(text,text,uuid,numeric)', 'execute') as prov_anon,
    has_function_privilege('authenticated', 'public.apply_affiliate_rewards_provider(text,text,uuid,numeric)', 'execute') as prov_auth,
    has_function_privilege('service_role', 'public.apply_affiliate_rewards_provider(text,text,uuid,numeric)', 'execute') as prov_svc,
    has_function_privilege('authenticated', 'public.apply_affiliate_rewards_core(text,text,uuid,numeric)', 'execute') as core_auth,
    has_function_privilege('service_role', 'public.apply_affiliate_rewards_core(text,text,uuid,numeric)', 'execute') as core_svc,
    has_function_privilege('anon', 'public.apply_affiliate_rewards(text,text)', 'execute') as legacy_anon
`))[0];
check('grant provider: anon/tidak, authenticated/tidak, service_role/ya',
  grants?.prov_anon === false && grants?.prov_auth === false && grants?.prov_svc === true,
  JSON.stringify(grants));
check('grant core: authenticated/tidak, service_role/ya',
  grants?.core_auth === false && grants?.core_svc === true, JSON.stringify(grants));
check('grant legacy: anon tidak', grants?.legacy_anon === false);

await db.close();

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
