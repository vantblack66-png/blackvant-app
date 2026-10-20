/**
 * Phase 14 — VANT Reserve USD wallet, transfer minimums, and Dodo/NOWPayments
 * USD crediting.
 *
 * PGlite fixture mirrors the production treasury/payment tables closely enough
 * to exercise the migration's RPCs. The production migration is applied twice
 * to prove idempotency.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261020210000_vant_reserve_usd.sql', import.meta.url),
);

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function expectError(name, q, params, expected) {
  try {
    await db.query(q, params);
    check(name, false, 'tiada ralat dilempar');
  } catch (err) {
    const msg = `${err.message}`;
    const ok = expected ? msg.toLowerCase().includes(expected.toLowerCase()) : true;
    check(name, ok, msg.split('\n')[0].slice(0, 160));
  }
}

const num = async (q, params) => {
  const res = await db.query(q, params);
  const row = res.rows[0] ?? {};
  return Number(Object.values(row)[0] ?? 0);
};

const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';

await db.exec(`
  create schema if not exists auth;

  create or replace function auth.uid() returns uuid
  language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    alter role service_role bypassrls;
  end $$;

  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;

  create table auth.users (
    id uuid primary key,
    email text unique not null
  );

  create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    email text unique not null,
    display_name text,
    role text not null default 'user',
    created_at timestamptz not null default now()
  );

  create table public.treasury (
    user_id uuid primary key references public.profiles(id),
    vant_reserve integer not null default 0,
    core_node integer not null default 0,
    alpha_vault integer not null default 0,
    settlement_vault numeric not null default 0,
    updated_at timestamptz not null default now()
  );

  create table public.ledger (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id),
    wallet text not null,
    amount numeric not null,
    type text not null,
    description text,
    created_at timestamptz not null default now()
  );

  create table public.payment_intents (
    order_id text primary key,
    user_id uuid not null references public.profiles(id),
    credits integer not null default 0,
    amount_usd numeric not null,
    status text not null default 'pending',
    created_at timestamptz not null default now()
  );

  create table public.payments (
    payment_id text primary key,
    order_id text not null,
    user_id uuid not null references public.profiles(id),
    credits integer not null default 0,
    amount_usd numeric not null,
    status text,
    raw jsonb,
    created_at timestamptz not null default now()
  );
`);

try {
  await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
  check('migrasi Fasa 14 apply', true);
} catch (err) {
  check('migrasi Fasa 14 apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

try {
  await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
  check('migrasi Fasa 14 idempotent (run kedua)', true);
} catch (err) {
  check('migrasi Fasa 14 idempotent (run kedua)', false, err.message.split('\n')[0]);
  process.exit(1);
}

await db.exec(`grant all on all tables in schema public to service_role`);
await db.exec(`grant all on all sequences in schema public to service_role`);

const colType = await db.query(`
  select data_type, numeric_precision, numeric_scale
  from information_schema.columns
  where table_schema='public' and table_name='treasury' and column_name='vant_reserve'
`);
check(
  'vant_reserve ialah numeric(20,2)',
  colType.rows[0]?.data_type === 'numeric' &&
    Number(colType.rows[0]?.numeric_precision) === 20 &&
    Number(colType.rows[0]?.numeric_scale) === 2,
  JSON.stringify(colType.rows[0] ?? {}),
);

await db.query(`insert into auth.users (id, email) values ($1,'u1@bv.test'), ($2,'u2@bv.test')`, [U1, U2]);
await db.query(`insert into public.profiles (id, email, display_name) values ($1,'u1@bv.test','U1'), ($2,'u2@bv.test','U2')`, [U1, U2]);
await db.query(
  `insert into public.treasury (user_id, vant_reserve, core_node, alpha_vault)
   values ($1, 20.00, 0, 0), ($2, 0, 0, 1000)`,
  [U1, U2],
);

const asUser = async (id) => db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [id]);
await asUser(U1);

// ── Minimums ─────────────────────────────────────────────────────────────────
await expectError(
  'Core: $4.99 ditolak (minimum 250 kredit / $5)',
  `select public.transfer_reserve_to_core(4.99)`,
  [],
  'Minimum transfer to Core Node is 250 credits ($5.00)',
);

await expectError(
  'Core: 200 kredit ($4.00) ditolak',
  `select public.transfer_reserve_to_core(4.00)`,
  [],
  'Minimum transfer to Core Node is 250 credits ($5.00)',
);

await expectError(
  'Alpha: $9.99 ditolak (minimum 500 kredit / $10)',
  `select public.transfer_reserve_to_vault(9.99)`,
  [],
  'Minimum transfer to Alpha Vault is 500 credits ($10.00)',
);

await expectError(
  'Core: $5.01 ditolak kerana bukan kredit bulat',
  `select public.transfer_reserve_to_core(5.01)`,
  [],
  'whole credits',
);

// ── Successful transfers ─────────────────────────────────────────────────────
const core = await db.query(`select public.transfer_reserve_to_core(5.00) as row`);
const coreBal = await num(`select core_node from public.treasury where user_id=$1`, [U1]);
check('Core: $5.00 berjaya', coreBal === 250, String(coreBal));
check('Core: VANT Reserve 20.00 - 5.00 = 15.00', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 15);

const coreLedger = await db.query(`
  select wallet, amount, type from public.ledger
  where user_id=$1 and wallet in ('vant_reserve','core_node') order by created_at, wallet
`, [U1]);
check(
  'Core: ledger USD -5.00 + kredit 250',
  coreLedger.rows.length === 2 &&
    Number(coreLedger.rows.find((r) => r.wallet === 'vant_reserve')?.amount) === -5 &&
    Number(coreLedger.rows.find((r) => r.wallet === 'core_node')?.amount) === 250,
  JSON.stringify(coreLedger.rows),
);

const vault = await db.query(`select public.transfer_reserve_to_vault(10.00) as row`);
const vaultBal = await num(`select alpha_vault from public.treasury where user_id=$1`, [U1]);
check('Alpha: $10.00 berjaya', vaultBal === 500, String(vaultBal));
check('Alpha: VANT Reserve 15.00 - 10.00 = 5.00', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 5);

const back = await db.query(`select public.transfer_vault_to_reserve(500) as row`);
const backBal = await num(`select vant_reserve from public.treasury where user_id=$1`, [U1]);
check('Alpha -> Reserve: 500 kredit = $10.00', backBal === 15, String(backBal));
check('Alpha -> Reserve: alpha_vault kembali 0', (await num(`select alpha_vault from public.treasury where user_id=$1`, [U1])) === 0);

await expectError(
  'Pindahan melebihi baki ditolak',
  `select public.transfer_reserve_to_core(100.00)`,
  [],
  'insufficient_funds',
);

// ── NOWPayments: USD, not credits ────────────────────────────────────────────
await db.query(
  `insert into public.payment_intents (order_id, user_id, credits, amount_usd)
   values ('ord_1', $1, 50, 2.00)`,
  [U1],
);

const topup1 = await db.query(`select public.credit_topup('pay_1','ord_1','finished','{}'::jsonb) as ok`);
check('NOWPayments: kredit $2.00 (bukan 50 kredit)', topup1.rows[0]?.ok === true);
check('NOWPayments: baki 15.00 + 2.00 = 17.00', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 17);

const topup2 = await db.query(`select public.credit_topup('pay_1','ord_1','finished','{}'::jsonb) as ok`);
check('NOWPayments: idempotent (duplicate = false)', topup2.rows[0]?.ok === false);
check('NOWPayments: baki tidak berubah', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 17);

// ── Dodo: subtotal exactly, tax recorded ─────────────────────────────────────
const dodo1 = await db.query(
  `select public.dodo_topup('dodo_1', $1, 2.00, 2.50, 0.50, 'USD', '{}'::jsonb) as ok`,
  [U1],
);
check('Dodo: kredit $2.00 (bukan $2.50)', dodo1.rows[0]?.ok === true);
check('Dodo: baki 17.00 + 2.00 = 19.00', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 19);

const dodoRow = await db.query(`select amount_usd, total_usd, tax_usd, currency from public.dodo_payments where payment_id='dodo_1'`);
check(
  'Dodo: tax $0.50 direkod, bukan dikredit',
  Number(dodoRow.rows[0]?.amount_usd) === 2 &&
    Number(dodoRow.rows[0]?.total_usd) === 2.5 &&
    Number(dodoRow.rows[0]?.tax_usd) === 0.5,
  JSON.stringify(dodoRow.rows[0] ?? {}),
);

const dodo2 = await db.query(
  `select public.dodo_topup('dodo_1', $1, 2.00, 2.50, 0.50, 'USD', '{}'::jsonb) as ok`,
  [U1],
);
check('Dodo: idempotent (duplicate = false)', dodo2.rows[0]?.ok === false);
check('Dodo: baki tidak berubah', (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 19);

await expectError(
  'Dodo: $1.99 ditolak (minimum $2)',
  `select public.dodo_topup('dodo_low', $1, 1.99, 2.00, 0.01, 'USD', '{}'::jsonb)`,
  [U1],
  'Minimum top-up is $2.00',
);

await expectError(
  'Dodo: bukan USD ditolak',
  `select public.dodo_topup('dodo_eur', $1, 2.00, 2.00, 0, 'EUR', '{}'::jsonb)`,
  [U1],
  'unsupported_currency',
);

// ── Admin credit units ───────────────────────────────────────────────────────
const adminUsd = await db.query(
  `select public.treasury_admin_credit($1, 'vant_reserve', 12.34, 'admin_credit', 'test') as row`,
  [U1],
);
const adminBal = await num(`select vant_reserve from public.treasury where user_id=$1`, [U1]);
check(
  'Admin: VANT Reserve terima USD perpuluhan',
  Math.abs(adminBal - 31.34) < 0.005,
  String(adminBal),
);

await expectError(
  'Admin: Core Node tolak perpuluhan',
  `select public.treasury_admin_credit($1, 'core_node', 12.34, 'admin_credit', 'test')`,
  [U1],
  'invalid_amount',
);

// ── admin_add_credits (endpoint admin) juga USD ─────────────────────────────
await db.exec(`
  create or replace function public.is_admin(p_uid uuid default null)
  returns boolean language sql stable as $$ select true $$;

  create or replace function public.admin_audit_write(
    p_action text, p_target_type text, p_target_id text, p_amount numeric,
    p_currency text, p_before jsonb, p_after jsonb, p_reason text
  ) returns void language plpgsql as $$ begin return; end $$;
`);

const adminApi = await db.query(
  `select * from public.admin_add_credits($1, 12.34, 'private round')`,
  [U1],
);
check('admin_add_credits: USD 12.34 diterima', adminApi.rows.length === 1, String(adminApi.rows.length));
check(
  'admin_add_credits: baki 31.34 + 12.34 = 43.68',
  Math.abs((await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) - 43.68) < 0.005,
);

await expectError(
  'admin_add_credits: 3 perpuluhan ditolak',
  `select * from public.admin_add_credits($1, 12.345, 'private round')`,
  [U1],
  'invalid_amount',
);

await expectError(
  'admin_add_credits: had $1,000,000 dikuatkuasakan',
  `select * from public.admin_add_credits($1, 1000000.01, 'private round')`,
  [U1],
  'amount_too_large',
);

// ── Privileges ───────────────────────────────────────────────────────────────
const priv = await db.query(`
  select
    has_function_privilege('authenticated', 'public.dodo_topup(text,uuid,numeric,numeric,numeric,text,jsonb)', 'execute') as auth_dodo,
    has_function_privilege('service_role', 'public.dodo_topup(text,uuid,numeric,numeric,numeric,text,jsonb)', 'execute') as svc_dodo,
    has_function_privilege('authenticated', 'public.credit_topup(text,text,text,jsonb)', 'execute') as auth_now,
    has_function_privilege('service_role', 'public.credit_topup(text,text,text,jsonb)', 'execute') as svc_now,
    has_function_privilege('authenticated', 'public.transfer_reserve_to_core(numeric)', 'execute') as auth_core
`);
check(
  'GRANT: Dodo/NOWPayments hanya service_role; transfer untuk authenticated',
  priv.rows[0]?.auth_dodo === false &&
    priv.rows[0]?.svc_dodo === true &&
    priv.rows[0]?.auth_now === false &&
    priv.rows[0]?.svc_now === true &&
    priv.rows[0]?.auth_core === true,
  JSON.stringify(priv.rows[0] ?? {}),
);

// ── Rerun migration after data exists ────────────────────────────────────────
const before = await num(`select vant_reserve from public.treasury where user_id=$1`, [U1]);
try {
  await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
  check('Migrasi selamat dijalankan semula selepas ada data', true);
} catch (err) {
  check('Migrasi selamat dijalankan semula selepas ada data', false, err.message.split('\n')[0]);
}
const after = await num(`select vant_reserve from public.treasury where user_id=$1`, [U1]);
check('Baki tidak berubah selepas migrasi diulang', before === after, `${before} -> ${after}`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
if (failed.length) {
  console.error('FAILED:', failed.map((r) => r.name).join(' | '));
  process.exit(1);
}
