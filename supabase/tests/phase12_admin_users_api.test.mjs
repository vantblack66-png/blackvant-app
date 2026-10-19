import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FOUNDATION = fileURLToPath(
  new URL('../migrations/20261019120000_phase12_admin_foundation.sql', import.meta.url),
);
const API_MIGRATION = fileURLToPath(
  new URL('../migrations/20261019150000_admin_users_api.sql', import.meta.url),
);

const foundation = fs
  .readFileSync(FOUNDATION, 'utf8')
  .replace(/create extension if not exists pgcrypto with schema extensions;/i, '');
const apiMigration = fs.readFileSync(API_MIGRATION, 'utf8');

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function expectError(name, q, expected) {
  try {
    await db.query(q);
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

  create or replace function extensions.digest(t text, algo text) returns bytea
  language sql immutable as $$ select decode(md5(t), 'hex') $$;

  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  end $$;

  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;

  create table public.profiles (
    id uuid primary key,
    email text unique not null,
    display_name text,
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
`);

// ── Apply migrations ──────────────────────────────────────────────────────────
try {
  await db.exec('begin');
  await db.exec(foundation);
  await db.exec('commit');
  check('foundation migration apply', true);
} catch (err) {
  check('foundation migration apply', false, err.message.split('\n')[0]);
  process.exit(1);
}

try {
  await db.exec(apiMigration);
  check('admin users API migration apply', true);
} catch (err) {
  check('admin users API migration apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Seed ─────────────────────────────────────────────────────────────────────
const ADMIN = '11111111-1111-1111-1111-111111111111';
const USER1 = '22222222-2222-2222-2222-222222222222';
const USER2 = '33333333-3333-3333-3333-333333333333';
const GHOST = '99999999-9999-9999-9999-999999999999';

await db.query(
  `insert into public.profiles (id, email, display_name) values
     ($1,'admin@bv.test','Admin'), ($2,'u1@bv.test','U1'), ($3,'u2@bv.test','U2')`,
  [ADMIN, USER1, USER2],
);
await db.exec(`select set_config('app.role_change_allowed','on',false)`);
await db.query(`update public.profiles set role='admin' where id=$1`, [ADMIN]);
await db.exec(`select set_config('app.role_change_allowed','off',false)`);

await db.query(
  `insert into public.treasury (user_id, vant_reserve, core_node, alpha_vault, settlement_vault)
   values ($1, 100, 50, 25, 5)`,
  [USER1],
);

const asAnon = async () => db.exec(`set role anon`);
const asUser = async (uid) => {
  await db.exec(`set role authenticated`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
};
const reset = async () => db.exec(`reset role`);

// ── Anon ─────────────────────────────────────────────────────────────────────
await asAnon();
await expectError(
  'anon: admin_search_user ditolak',
  `select * from public.admin_search_user('u1@bv.test')`,
  'permission denied',
);
await expectError(
  'anon: admin_add_credits ditolak',
  `select * from public.admin_add_credits('${USER1}', 100, 'cuba')`,
  'permission denied',
);
await reset();

// ── User biasa ───────────────────────────────────────────────────────────────
await asUser(USER1);
await expectError(
  'user: admin_search_user forbidden',
  `select * from public.admin_search_user('u1@bv.test')`,
  'forbidden',
);
await expectError(
  'user: admin_add_credits forbidden',
  `select * from public.admin_add_credits('${USER1}', 100, 'cuba')`,
  'forbidden',
);
await reset();

// ── Admin: carian ────────────────────────────────────────────────────────────
await asUser(ADMIN);

const found = await db.query(`select * from public.admin_search_user('U1@BV.TEST')`);
check('admin: carian tepat tidak sensitif huruf', found.rows.length === 1, `${found.rows.length} baris`);
const u1 = found.rows[0];
check('admin: e-mel & nama betul', u1.email === 'u1@bv.test' && u1.display_name === 'U1');
check('admin: role dipulangkan', u1.role === 'user');
check(
  'admin: baki treasury lengkap',
  Number(u1.vant_reserve) === 100 &&
    Number(u1.core_node) === 50 &&
    Number(u1.alpha_vault) === 25 &&
    Number(u1.settlement_vault) === 5,
  `${u1.vant_reserve}/${u1.core_node}/${u1.alpha_vault}/${u1.settlement_vault}`,
);

const missing = await db.query(`select * from public.admin_search_user('tiada@bv.test')`);
check('admin: e-mel tiada → 0 baris', missing.rows.length === 0);

await expectError('admin: e-mel kosong ditolak', `select * from public.admin_search_user('   ')`, 'invalid_email');
await reset();

// ── Admin: tambah kredit ─────────────────────────────────────────────────────
await asUser(ADMIN);

const credit = await db.query(
  `select * from public.admin_add_credits($1, 250, '  Private round allocation  ')`,
  [USER1],
);
check('kredit: satu baris dipulangkan', credit.rows.length === 1);
const c = credit.rows[0];
check('kredit: baki sebelum 100', Number(c.balance_before) === 100, `${c.balance_before}`);
check('kredit: baki selepas 350', Number(c.balance_after) === 350, `${c.balance_after}`);
check('kredit: treasury dikemas kini', Number(c.out_vant_reserve) === 350, `${c.out_vant_reserve}`);
check('kredit: wallet lain tidak berubah', Number(c.out_core_node) === 50 && Number(c.out_alpha_vault) === 25);
check('kredit: ledger id dipulangkan', Boolean(c.ledger_id));

await reset();
const stored = await db.query(`select * from public.treasury where user_id=$1`, [USER1]);
check('kredit: baki tersimpan di treasury', Number(stored.rows[0].vant_reserve) === 350);

const ledger = await db.query(`select * from public.ledger where user_id=$1 order by created_at desc limit 1`, [USER1]);
check('kredit: entri ledger ditulis', ledger.rows.length === 1 && Number(ledger.rows[0].amount) === 250);
check(
  'kredit: ledger wallet/type/description betul',
  ledger.rows[0].wallet === 'vant_reserve' &&
    ledger.rows[0].type === 'adjustment' &&
    ledger.rows[0].description === 'Private round allocation',
  `${ledger.rows[0].wallet}/${ledger.rows[0].type}/${ledger.rows[0].description}`,
);

const audit = await db.query(`select * from public.admin_audit_log order by id desc limit 1`);
check('kredit: audit ditulis', audit.rows.length === 1 && audit.rows[0].action === 'credits.add');
check(
  'kredit: audit amount/currency/reason betul',
  Number(audit.rows[0].amount) === 250 &&
    audit.rows[0].currency === 'credits' &&
    audit.rows[0].reason === 'Private round allocation',
);
check(
  'kredit: audit before/after betul',
  Number(audit.rows[0].before.vant_reserve) === 100 && Number(audit.rows[0].after.vant_reserve) === 350,
);
check('kredit: audit hash diisi', /^[0-9a-f]{32,64}$/.test(audit.rows[0].row_hash));

// Akaun tanpa baris treasury → dicipta automatik
await asUser(ADMIN);
const credit2 = await db.query(
  `select * from public.admin_add_credits($1, 40, 'Manual top-up')`,
  [USER2],
);
check('kredit: treasury hilang dicipta automatik', Number(credit2.rows[0].out_vant_reserve) === 40);
await reset();

// ── Validasi ─────────────────────────────────────────────────────────────────
await asUser(ADMIN);

await expectError('kredit: amount 0 ditolak', `select * from public.admin_add_credits('${USER1}', 0, 'sah')`, 'invalid_amount');
await expectError('kredit: amount negatif ditolak', `select * from public.admin_add_credits('${USER1}', -5, 'sah')`, 'invalid_amount');
await expectError('kredit: amount perpuluhan ditolak', `select * from public.admin_add_credits('${USER1}', 1.5, 'sah')`, 'invalid_amount');
await expectError('kredit: amount melebihi had ditolak', `select * from public.admin_add_credits('${USER1}', 1000001, 'sah')`, 'amount_too_large');
await expectError('kredit: reason pendek ditolak', `select * from public.admin_add_credits('${USER1}', 10, 'ab')`, 'invalid_reason');
await expectError(
  'kredit: reason >500 aksara ditolak',
  `select * from public.admin_add_credits('${USER1}', 10, '${'x'.repeat(501)}')`,
  'invalid_reason',
);
await expectError('kredit: user tiada ditolak', `select * from public.admin_add_credits('${GHOST}', 10, 'sah')`, 'user_not_found');
await expectError('kredit: user null ditolak', `select * from public.admin_add_credits(null, 10, 'sah')`, 'invalid_user_id');

// Baki tidak berubah selepas semua cubaan gagal
await reset();
const finalBal = await db.query(`select vant_reserve from public.treasury where user_id=$1`, [USER1]);
check('validasi: baki tidak berubah selepas cubaan gagal', Number(finalBal.rows[0].vant_reserve) === 350);

// ── Grant & audit chain ──────────────────────────────────────────────────────
const grants = await db.query(`
  select p.proname, r.rolname
  from pg_proc p
  cross join (values ('anon'), ('authenticated')) as r(rolname)
  where p.proname in ('admin_search_user','admin_add_credits')
    and has_function_privilege(r.rolname, p.oid, 'execute')
  order by p.proname, r.rolname
`);
const anonGrant = grants.rows.some((r) => r.rolname === 'anon');
const authGrant = grants.rows.filter((r) => r.rolname === 'authenticated').length;
check('grant: anon tiada EXECUTE', !anonGrant);
check('grant: authenticated ada EXECUTE (ditapis is_admin)', authGrant === 2, `${authGrant} fungsi`);

const chain = await db.query(`select prev_hash, row_hash from public.admin_audit_log order by id`);
check(
  'audit: rantai masih bersambung',
  chain.rows.length >= 2 && chain.rows.slice(1).every((r, i) => r.prev_hash === chain.rows[i].row_hash),
  `${chain.rows.length} rekod`,
);

// ── Idempotency ──────────────────────────────────────────────────────────────
try {
  await db.exec(apiMigration);
  check('migrasi: selamat dijalankan semula', true);
} catch (err) {
  check('migrasi: selamat dijalankan semula', false, err.message.split('\n')[0]);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
