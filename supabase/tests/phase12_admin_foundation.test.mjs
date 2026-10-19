import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION =
  process.argv[2] ??
  fileURLToPath(new URL('../migrations/20261019120000_phase12_admin_foundation.sql', import.meta.url));
const raw = fs.readFileSync(MIGRATION, 'utf8');

// PGlite tiada pgcrypto; ganti dengan stub digest() untuk ujian logik.
const migration = raw.replace(/create extension if not exists pgcrypto with schema extensions;/i, '');

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function sql(q, params) {
  return db.query(q, params);
}

async function expectError(name, q, expected) {
  try {
    await db.exec(q);
    check(name, false, 'tiada ralat dilempar');
  } catch (err) {
    const msg = `${err.message}`;
    const ok = expected ? msg.toLowerCase().includes(expected.toLowerCase()) : true;
    check(name, ok, msg.split('\n')[0].slice(0, 110));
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
    vant_reserve numeric not null default 0,
    core_node numeric not null default 0,
    alpha_vault numeric not null default 0,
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

// ── Apply migration ───────────────────────────────────────────────────────────
try {
  await db.exec('begin');
  await db.exec(migration);
  await db.exec('commit');
  check('migrasi apply tanpa ralat', true);
} catch (err) {
  check('migrasi apply tanpa ralat', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Seed ─────────────────────────────────────────────────────────────────────
const ADMIN = '11111111-1111-1111-1111-111111111111';
const USER1 = '22222222-2222-2222-2222-222222222222';
const USER2 = '33333333-3333-3333-3333-333333333333';

await db.query(
  `insert into public.profiles (id, email, display_name) values
     ($1,'admin@bv.test','Admin'), ($2,'u1@bv.test','U1'), ($3,'u2@bv.test','U2')`,
  [ADMIN, USER1, USER2],
);
await db.exec(`select set_config('app.role_change_allowed','on',false)`);
await db.query(`update public.profiles set role='admin' where id=$1`, [ADMIN]);
await db.exec(`select set_config('app.role_change_allowed','off',false)`);

const roleOf = async (id) =>
  (await db.query(`select role from public.profiles where id=$1`, [id])).rows[0].role;

check('seed: admin@bv = admin', (await roleOf(ADMIN)) === 'admin');
check('seed: u1 = user', (await roleOf(USER1)) === 'user');

// ── Sebagai anon ─────────────────────────────────────────────────────────────
await db.exec(`set role anon`);
await expectError('anon: select profiles ditolak', `select * from public.profiles`, 'permission denied');
await db.exec(`reset role`);

// ── Sebagai user biasa ───────────────────────────────────────────────────────
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [USER1]);

const own = await db.query(`select email from public.profiles`);
check('user: nampak baris sendiri sahaja', own.rows.length === 1 && own.rows[0].email === 'u1@bv.test', `${own.rows.length} baris`);

const others = await db.query(`select email from public.profiles where id=$1`, [USER2]);
check('user: tidak nampak profil orang lain', others.rows.length === 0);

await expectError('user: update role sendiri ditolak', `update public.profiles set role='admin' where id='${USER1}'`, 'permission denied');
await expectError('user: admin_set_role ditolak', `select public.admin_set_role('${USER2}','admin',null)`, 'forbidden');
await expectError('user: admin_list_audit ditolak', `select * from public.admin_list_audit(10,0,null,null)`, 'forbidden');

const upd = await db.query(`update public.profiles set display_name='U1 baru' where id=$1 returning display_name`, [USER1]);
check('user: boleh update display_name sendiri', upd.rows.length === 1 && upd.rows[0].display_name === 'U1 baru');
await db.exec(`reset role`);

// ── Sebagai admin ────────────────────────────────────────────────────────────
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [ADMIN]);

const vis = await db.query(`select count(*)::int as n from public.profiles`);
check('admin: nampak semua profil', vis.rows[0].n === 3, `${vis.rows[0].n} baris`);

await expectError('admin: tidak boleh ubah role sendiri', `select public.admin_set_role('${ADMIN}','user','cuba')`, 'cannot_change_own_role');

await db.query(`select public.admin_set_role('${USER2}','admin','promosi')`);
check('admin: promosi u2 berjaya', (await roleOf(USER2)) === 'admin');

// idempotent
await db.query(`select public.admin_set_role('${USER2}','admin',null)`);
await db.exec(`reset role`);
const auditAfterPromote = await db.query(`select count(*)::int as n from public.admin_audit_log`);
check('idempotent: tiada audit berganda', auditAfterPromote.rows[0].n === 1, `${auditAfterPromote.rows[0].n} rekod`);
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [ADMIN]);

// demote u2 balik (admin masih 2 → dibenarkan)
await db.query(`select public.admin_set_role('${USER2}','user','demote ujian')`);
check('admin: demote u2 berjaya', (await roleOf(USER2)) === 'user');

// audit chain (superuser: klien tiada GRANT)
await db.exec(`reset role`);
const audit = await db.query(
  `select action, actor_email, target_id, prev_hash, row_hash, before, after from public.admin_audit_log order by id`,
);
check('audit: 2 rekod (promote + demote, idempotent tiada rekod)', audit.rows.length === 2, `${audit.rows.length}`);
// stub digest = md5 (32 hex); pgcrypto sha256 = 64 hex
check('audit: row_hash hex (32-64)', /^[0-9a-f]{32,64}$/.test(audit.rows[0].row_hash), `${audit.rows[0].row_hash.length} aksara`);
check('audit: genesis prev_hash = 0…0', audit.rows[0].prev_hash === '0'.repeat(64));
check(
  'audit: rantai bersambung',
  audit.rows.slice(1).every((r, i) => r.prev_hash === audit.rows[i].row_hash),
);
check('audit: before/after direkod', Boolean(audit.rows[0].before?.role) && Boolean(audit.rows[0].after?.role));

// audit tidak boleh diubah
await expectError('audit: UPDATE ditolak', `update public.admin_audit_log set reason='x'`, 'append_only');
await expectError('audit: DELETE ditolak', `delete from public.admin_audit_log`, 'append_only');

// admin_list_audit berfungsi
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [ADMIN]);
const list = await db.query(`select * from public.admin_list_audit(10,0,null,null)`);
check('admin_list_audit: pulangkan rekod', list.rows.length === 2, `${list.rows.length}`);

await db.exec(`reset role`);

// ── Semakan struktur ─────────────────────────────────────────────────────────
const policies = await db.query(
  `select policyname from pg_policies where schemaname='public' and tablename='profiles' order by 1`,
);
check('RLS: 2 polisi profiles', policies.rows.length === 2, policies.rows.map((r) => r.policyname).join(','));

const grants = await db.query(
  `select privilege_type, column_name from information_schema.column_privileges
    where table_schema='public' and table_name='profiles' and grantee='authenticated'`,
);
const hasRoleUpdate = grants.rows.some((r) => r.privilege_type === 'UPDATE' && r.column_name === 'role');
check('GRANT: authenticated tiada UPDATE role', !hasRoleUpdate);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
