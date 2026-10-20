import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FOUNDATION = fileURLToPath(
  new URL('../migrations/20261019120000_phase12_admin_foundation.sql', import.meta.url),
);
const TRANSACTIONS_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020220000_admin_user_transactions.sql', import.meta.url),
);

const foundation = fs
  .readFileSync(FOUNDATION, 'utf8')
  .replace(/create extension if not exists pgcrypto with schema extensions;/i, '');
const transactionsMigration = fs.readFileSync(TRANSACTIONS_MIGRATION, 'utf8');

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function expectError(name, q, params, expected) {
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

  -- Bentuk live public.ledger (7 kolum; amount numeric).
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
  await db.exec(transactionsMigration);
  check('admin transactions migration apply', true);
} catch (err) {
  check('admin transactions migration apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Seed ─────────────────────────────────────────────────────────────────────
const ADMIN = '11111111-1111-1111-1111-111111111111';
const USER1 = '22222222-2222-2222-2222-222222222222';
const USER2 = '33333333-3333-3333-3333-333333333333';
const EMPTY = '44444444-4444-4444-4444-444444444444';
const GHOST = '99999999-9999-9999-9999-999999999999';

await db.query(
  `insert into public.profiles (id, email, display_name) values
     ($1,'admin@bv.test','Admin'), ($2,'u1@bv.test','U1'),
     ($3,'u2@bv.test','U2'), ($4,'empty@bv.test','Empty')`,
  [ADMIN, USER1, USER2, EMPTY],
);
await db.exec(`select set_config('app.role_change_allowed','on',false)`);
await db.query(`update public.profiles set role='admin' where id=$1`, [ADMIN]);
await db.exec(`select set_config('app.role_change_allowed','off',false)`);

// 55 transaksi USER1; created_at menaik supaya baris 55 paling baharu.
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description, created_at)
   select $1, 'core_node', g, 'test_tx', 'tx ' || g,
          timestamptz '2026-01-01 00:00:00+00' + (g || ' minutes')::interval
   from generate_series(1, 55) g`,
  [USER1],
);

// 3 transaksi USER2 + satu baris USD untuk menguji amount perpuluhan.
await db.query(
  `insert into public.ledger (user_id, wallet, amount, type, description, created_at) values
     ($1,'vant_reserve',12.34,'adjustment','admin usd top-up','2026-02-01T00:00:00Z'),
     ($1,'core_node',10,'welcome_bonus','welcome','2026-02-02T00:00:00Z'),
     ($1,'alpha_vault',5,'test_tx',null,'2026-02-03T00:00:00Z')`,
  [USER2],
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
  'anon: admin_user_transactions ditolak',
  `select * from public.admin_user_transactions($1, 50)`,
  [USER1],
  'permission denied',
);
await reset();

// ── User biasa ───────────────────────────────────────────────────────────────
await asUser(USER1);
await expectError(
  'user: admin_user_transactions forbidden',
  `select * from public.admin_user_transactions($1, 50)`,
  [USER1],
  'forbidden',
);
await reset();

// ── Admin: senarai transaksi ─────────────────────────────────────────────────
await asUser(ADMIN);

const limited = await db.query(`select * from public.admin_user_transactions($1, 50)`, [USER1]);
check('admin: tepat 50 baris (bukan 55)', limited.rows.length === 50, `${limited.rows.length} baris`);
check(
  'admin: susunan created_at menurun',
  limited.rows.every(
    (row, i) =>
      i === 0 ||
      new Date(limited.rows[i - 1].ledger_created_at).getTime() >=
        new Date(row.ledger_created_at).getTime(),
  ),
);
check('admin: baris terbaharu dahulu (tx 55)', Number(limited.rows[0].amount) === 55);
check('admin: baris ke-50 ialah tx 6', Number(limited.rows[49].amount) === 6);
check(
  'admin: hanya transaksi pengguna sasaran',
  limited.rows.every((row) => row.target_user_id === USER1),
);
check(
  'admin: medan wallet/type/description betul',
  limited.rows[0].wallet === 'core_node' &&
    limited.rows[0].ledger_type === 'test_tx' &&
    limited.rows[0].description === 'tx 55',
  `${limited.rows[0].wallet}/${limited.rows[0].ledger_type}/${limited.rows[0].description}`,
);
check('admin: ledger_id dipulangkan', Boolean(limited.rows[0].ledger_id));

const defaulted = await db.query(`select * from public.admin_user_transactions($1)`, [USER1]);
check('admin: p_limit lalai = 50', defaulted.rows.length === 50, `${defaulted.rows.length} baris`);

const small = await db.query(`select * from public.admin_user_transactions($1, 5)`, [USER1]);
check('admin: p_limit 5 dihormati', small.rows.length === 5, `${small.rows.length} baris`);
check('admin: p_limit 5 ambil 5 terbaharu', Number(small.rows[0].amount) === 55);

const capped = await db.query(`select * from public.admin_user_transactions($1, 500)`, [USER1]);
check('admin: p_limit 500 dihadkan kepada 50', capped.rows.length === 50, `${capped.rows.length} baris`);

const user2 = await db.query(`select * from public.admin_user_transactions($1, 50)`, [USER2]);
check('admin: pengguna lain dapat baris sendiri', user2.rows.length === 3, `${user2.rows.length} baris`);
check(
  'admin: amount perpuluhan dikekalkan',
  Number(user2.rows.find((r) => r.wallet === 'vant_reserve')?.amount) === 12.34,
  `${user2.rows.find((r) => r.wallet === 'vant_reserve')?.amount}`,
);
check(
  'admin: description null dipulangkan null',
  user2.rows.find((r) => r.wallet === 'alpha_vault')?.description === null,
);

const empty = await db.query(`select * from public.admin_user_transactions($1, 50)`, [EMPTY]);
check('admin: pengguna tanpa transaksi → 0 baris', empty.rows.length === 0);

await expectError(
  'admin: pengguna tiada ditolak',
  `select * from public.admin_user_transactions($1, 50)`,
  [GHOST],
  'user_not_found',
);
await expectError(
  'admin: p_user_id null ditolak',
  `select * from public.admin_user_transactions(null, 50)`,
  [],
  'invalid_user_id',
);
await expectError(
  'admin: p_limit 0 ditolak',
  `select * from public.admin_user_transactions($1, 0)`,
  [USER1],
  'invalid_limit',
);
await reset();

// ── Grant matrix ─────────────────────────────────────────────────────────────
const grants = await db.query(`
  select r.rolname
  from pg_proc p
  cross join (values ('anon'), ('authenticated')) as r(rolname)
  where p.proname = 'admin_user_transactions'
    and has_function_privilege(r.rolname, p.oid, 'execute')
  order by r.rolname
`);
check(
  'grant: anon tiada EXECUTE',
  !grants.rows.some((r) => r.rolname === 'anon'),
  grants.rows.map((r) => r.rolname).join(',') || 'tiada',
);
check(
  'grant: authenticated ada EXECUTE (ditapis is_admin)',
  grants.rows.filter((r) => r.rolname === 'authenticated').length === 1,
  `${grants.rows.filter((r) => r.rolname === 'authenticated').length} grant`,
);

// ── Idempotency & indeks ─────────────────────────────────────────────────────
try {
  await db.exec(transactionsMigration);
  check('migrasi: selamat dijalankan semula', true);
} catch (err) {
  check('migrasi: selamat dijalankan semula', false, err.message.split('\n')[0]);
}

const index = await db.query(`
  select indexname from pg_indexes
  where schemaname = 'public' and tablename = 'ledger'
    and indexname = 'ledger_user_created_idx'
`);
check('indeks: ledger_user_created_idx wujud', index.rows.length === 1);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
