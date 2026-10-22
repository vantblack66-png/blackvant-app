/**
 * Ujian K3: Alpha Vault tidak boleh ditukar kepada VANT Reserve / core_node.
 *
 * Kontrak:
 *  - alpha_vault → vant_reserve  : ditolak (transfer_not_allowed, 42501)
 *  - alpha_vault → core_node     : ditolak
 *  - wrapper UI transfer_vault_to_reserve() juga ditolak
 *  - hanya vant_reserve boleh menjadi sumber (satu hala)
 *  - tiada baris ledger ditulis apabila pindahan ditolak
 *  - anon tiada EXECUTE
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261023120000_block_vault_to_reserve.sql', import.meta.url),
);
const migration = fs.readFileSync(MIGRATION, 'utf8');

const USER = '33333333-3333-3333-3333-333333333333';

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
    language sql stable as $$ select '${USER}'::uuid $$;

  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $$;
  grant usage on schema public to anon, authenticated, service_role;

  create table public.profiles (id uuid primary key, email text);

  create table public.treasury (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    vant_reserve numeric(20,2) not null default 0,
    core_node integer not null default 0,
    alpha_vault integer not null default 0,
    settlement_vault numeric not null default 0,
    updated_at timestamptz not null default now()
  );

  create table public.ledger (
    id bigserial primary key,
    user_id uuid not null references public.profiles(id) on delete cascade,
    wallet text not null,
    amount numeric not null,
    type text not null,
    description text,
    created_at timestamptz not null default now()
  );

  insert into public.profiles (id, email) values ('${USER}', 'k3@test.local');
`);

await db.exec(migration);

// Wrapper produksi (SECURITY INVOKER) — dipanggil oleh UI.
await db.exec(`
  create or replace function public.transfer_reserve_to_core(p_amount numeric)
  returns treasury language sql set search_path to 'public'
  as $$ select public.treasury_transfer('vant_reserve', 'core_node', p_amount); $$;

  create or replace function public.transfer_reserve_to_vault(p_amount numeric)
  returns treasury language sql set search_path to 'public'
  as $$ select public.treasury_transfer('vant_reserve', 'alpha_vault', p_amount); $$;

  create or replace function public.transfer_vault_to_reserve(p_amount integer)
  returns treasury language sql set search_path to 'public'
  as $$ select public.treasury_transfer('alpha_vault', 'vant_reserve', p_amount::numeric); $$;
`);

const q = async (sql) => (await db.query(sql)).rows;

async function reset() {
  await db.exec(`
    delete from public.treasury where user_id = '${USER}';
    delete from public.ledger where user_id = '${USER}';
    insert into public.treasury (user_id, vant_reserve, core_node, alpha_vault, settlement_vault)
    values ('${USER}', 10.00, 0, 1000, 0);
  `);
}
const treasury = async () => (await q(
  `select vant_reserve, core_node, alpha_vault from public.treasury where user_id = '${USER}'`,
))[0];
const ledgerCount = async () => num((await q(
  `select count(*)::int c from public.ledger where user_id = '${USER}'`,
))[0].c);

async function expectError(sql, pattern) {
  try {
    await db.query(sql);
    return { ok: false, message: 'tiada ralat' };
  } catch (err) {
    return { ok: pattern.test(err.message), message: err.message.slice(0, 90) };
  }
}

// ── 1. Alpha Vault → VANT Reserve ditolak ──────────────────────────────────
await reset();
let r = await expectError(
  `select * from public.treasury_transfer('alpha_vault','vant_reserve',500)`,
  /transfer_not_allowed/,
);
check('alpha_vault → vant_reserve ditolak', r.ok, r.message);
let t = await treasury();
check('baki tidak berubah selepas penolakan',
  num(t.vant_reserve) === 10 && num(t.alpha_vault) === 1000, JSON.stringify(t));
check('tiada ledger ditulis selepas penolakan', (await ledgerCount()) === 0);

// ── 2. Alpha Vault → core_node juga ditolak ────────────────────────────────
r = await expectError(
  `select * from public.treasury_transfer('alpha_vault','core_node',500)`,
  /transfer_not_allowed/,
);
check('alpha_vault → core_node ditolak', r.ok, r.message);
t = await treasury();
check('core_node kekal 0', num(t.core_node) === 0, JSON.stringify(t));

// ── 3. Wrapper UI (transfer_vault_to_reserve) ditolak ──────────────────────
r = await expectError(`select * from public.transfer_vault_to_reserve(500)`, /transfer_not_allowed/);
check('wrapper UI transfer_vault_to_reserve ditolak', r.ok, r.message);
check('wrapper: tiada ledger', (await ledgerCount()) === 0);

// ── 4. Laluan sah: VANT Reserve → core_node ────────────────────────────────
await reset();
const okCore = (await q(`select * from public.transfer_reserve_to_core(5.00)`))[0];
t = await treasury();
check('vant_reserve → core_node $5 berjaya',
  num(t.vant_reserve) === 5 && num(t.core_node) === 250, JSON.stringify(t));
check('nilai pulangan: baki baru dikembalikan',
  num(okCore?.vant_reserve) === 5 && num(okCore?.core_node) === 250, JSON.stringify(okCore));
const rows4 = await q(`select wallet, amount, type from public.ledger where user_id = '${USER}' order by id`);
check('ledger: -$5 dan +250 kredit',
  rows4.length === 2 && num(rows4[0].amount) === -5 && num(rows4[1].amount) === 250
  && rows4[0].wallet === 'vant_reserve' && rows4[1].wallet === 'core_node',
  JSON.stringify(rows4));

// ── 5. Laluan sah: VANT Reserve → alpha_vault ──────────────────────────────
await reset();
const okVault = (await q(`select * from public.transfer_reserve_to_vault(10.00)`))[0];
t = await treasury();
check('vant_reserve → alpha_vault $10 berjaya',
  num(t.vant_reserve) === 0 && num(t.alpha_vault) === 1500, JSON.stringify(t));
check('alpha_vault bertambah 500 kredit', num(okVault?.alpha_vault) === 1500, JSON.stringify(okVault));

// ── 6. Had minimum & ketepatan ─────────────────────────────────────────────
await reset();
r = await expectError(`select * from public.transfer_reserve_to_core(4.99)`, /minimum_core_transfer/);
check('core_node bawah $5 ditolak', r.ok, r.message);
r = await expectError(`select * from public.transfer_reserve_to_vault(9.99)`, /minimum_vault_transfer/);
check('alpha_vault bawah $10 ditolak', r.ok, r.message);
r = await expectError(`select * from public.transfer_reserve_to_core(5.01)`, /invalid_amount/);
check('jumlah bukan gandaan $0.02 ditolak', r.ok, r.message);
r = await expectError(`select * from public.treasury_transfer('vant_reserve','core_node',0)`, /invalid_amount/);
check('jumlah 0 ditolak', r.ok, r.message);
t = await treasury();
check('semua penolakan: baki kekal', num(t.vant_reserve) === 10 && num(t.alpha_vault) === 1000, JSON.stringify(t));

// ── 7. Pasangan dompet lain ditolak ────────────────────────────────────────
await reset();
for (const [from, to] of [
  ['core_node', 'vant_reserve'],
  ['core_node', 'alpha_vault'],
  ['vant_reserve', 'settlement_vault'],
  ['settlement_vault', 'vant_reserve'],
]) {
  r = await expectError(
    `select * from public.treasury_transfer('${from}','${to}',5)`,
    /transfer_not_allowed/,
  );
  check(`${from} → ${to} ditolak`, r.ok, r.message);
}
check('tiada ledger untuk pasangan tidak sah', (await ledgerCount()) === 0);

// ── 8. Metadata & grant ────────────────────────────────────────────────────
const meta = (await q(`
  select p.prosecdef, array_to_string(p.proconfig, ',') as cfg,
         p.prorettype::regtype::text as ret
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'treasury_transfer'
`))[0];
check('treasury_transfer: SECURITY DEFINER + search_path selamat',
  meta?.prosecdef === true && String(meta?.cfg).includes('pg_temp'), JSON.stringify(meta));
check('treasury_transfer: masih memulangkan treasury', meta?.ret === 'treasury', String(meta?.ret));

const grants = (await q(`
  select has_function_privilege('authenticated','public.treasury_transfer(text,text,numeric)','execute') as auth_ok,
         has_function_privilege('anon','public.treasury_transfer(text,text,numeric)','execute') as anon_ok
`))[0];
check('grant: authenticated ya, anon tidak',
  grants?.auth_ok === true && grants?.anon_ok === false, JSON.stringify(grants));

await db.close();

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
