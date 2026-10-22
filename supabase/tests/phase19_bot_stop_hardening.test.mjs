/**
 * Ujian K1: hardening bot_stop().
 *
 * Kontrak yang diuji:
 *  - modal dipulangkan tepat sekali (tiada double credit)
 *  - P&L positif dihadkan oleh had seumur hidup (profiles.simulation_profit_credited)
 *  - kerugian dikenakan penuh tetapi tidak melebihi modal
 *  - jumlah baris ledger = perubahan treasury
 *  - panggilan kedua pada bot yang sama gagal (no_active_bot / bot_already_settled)
 *  - anon tidak boleh EXECUTE; authenticated boleh
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261023100000_bot_stop_hardening.sql', import.meta.url),
);
const migration = fs.readFileSync(MIGRATION, 'utf8');

const USER = '22222222-2222-2222-2222-222222222222';
const CAP = 500;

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

  create table public.profiles (
    id uuid primary key,
    email text
  );

  create table public.treasury (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    alpha_vault integer not null default 0,
    updated_at timestamptz not null default now()
  );

  create table public.active_bots (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    strategy text not null,
    allocated_credits integer not null,
    entry_price numeric not null,
    asset text not null default 'BTCUSD',
    start_time timestamptz not null default now(),
    current_pnl numeric not null default 0
  );

  create table public.ledger (
    id bigserial primary key,
    user_id uuid not null references public.profiles(id) on delete cascade,
    wallet text not null,
    amount integer not null,
    type text not null,
    description text,
    created_at timestamptz not null default now()
  );

  insert into public.profiles (id, email) values ('${USER}', 'bot-stop@test.local');
  insert into public.treasury (user_id, alpha_vault) values ('${USER}', 900);
`);

await db.exec(migration);

// ── Helper ───────────────────────────────────────────────────────────────────
let clock = 0;
async function reset({ allocated = 100, entry = 100, asset = 'BTCUSD', counter = 0 } = {}) {
  clock += 1;
  await db.exec(`
    delete from public.active_bots;
    delete from public.bot_settlements;
    delete from public.ledger;
    update public.treasury set alpha_vault = 900 where user_id = '${USER}';
    update public.profiles set simulation_profit_credited = ${counter} where id = '${USER}';
    insert into public.active_bots
      (user_id, strategy, allocated_credits, entry_price, asset, start_time)
    values
      ('${USER}', 'momentum_scalper', ${allocated}, ${entry}, '${asset}',
       now() + interval '${clock} seconds');
  `);
}

const q = async (sql) => (await db.query(sql)).rows;

async function treasury() {
  return num((await q(`select alpha_vault from public.treasury where user_id = '${USER}'`))[0]?.alpha_vault);
}
async function ledgerSum() {
  return num((await q(`select coalesce(sum(amount),0) as s from public.ledger where user_id = '${USER}'`))[0]?.s);
}
async function counter() {
  return num((await q(`select simulation_profit_credited from public.profiles where id = '${USER}'`))[0]?.simulation_profit_credited);
}

// ── 1. Untung biasa: modal + P&L - fee, ledger seimbang ─────────────────────
await reset({ allocated: 100, entry: 100 });
let out;
try {
  out = (await q(`select * from public.bot_stop(110)`))[0];
  const t = await treasury();
  const l = await ledgerSum();
  const s = (await q(`select * from public.bot_settlements where user_id = '${USER}'`))[0];
  check('untung: P&L 10, fee 2, pulangan 108',
    num(out.pnl) === 10 && num(out.fee) === 2 && num(out.returned) === 108 && num(out.allocated) === 100,
    JSON.stringify(out));
  check('untung: treasury 900 + 108 = 1008', t === 1008, `treasury=${t}`);
  check('untung: jumlah ledger = 108 (tiada double credit)', l === 108, `ledger=${l}`);
  check('untung: settlement direkod', num(s?.reported_pnl) === 10 && s?.returned_credits === 108 && s?.cap_hit === false,
    JSON.stringify(s));
  check('untung: bot dipadam', (await q(`select count(*)::int c from public.active_bots`))[0].c === 0);
  check('untung: kounter had +10', (await counter()) === 10);
} catch (err) {
  check('untung: P&L 10, fee 2, pulangan 108', false, err.message);
}

// ── 2. Panggilan kedua tidak boleh mengkredit lagi ──────────────────────────
const before = await treasury();
try {
  await db.query(`select * from public.bot_stop(110)`);
  check('panggilan kedua ditolak', false, 'tiada ralat');
} catch (err) {
  check('panggilan kedua ditolak', /no_active_bot|bot_already_settled/.test(err.message), err.message.slice(0, 80));
}
check('panggilan kedua: baki tidak berubah', (await treasury()) === before, `treasury=${await treasury()}`);

// ── 3. Harga palsu melampau: profit dihadkan pada had seumur hidup ──────────
await reset({ allocated: 100, entry: 1 });
try {
  out = (await q(`select * from public.bot_stop(1000000)`))[0];
  const t = await treasury();
  const s = (await q(`select * from public.bot_settlements where user_id = '${USER}'`))[0];
  check('harga melampau: profit dikreditkan = 500 (had)', num(out.pnl) === CAP, JSON.stringify(out));
  check('harga melampau: fee 100, pulangan 500', num(out.fee) === 100 && num(out.returned) === 500, JSON.stringify(out));
  check('harga melampau: treasury +500 = 1400', t === 1400, `treasury=${t}`);
  check('harga melampau: reported_pnl besar tetapi applied 500',
    num(s?.reported_pnl) > 1_000_000 && s?.applied_pnl === 500 && s?.cap_hit === true,
    JSON.stringify({ reported: s?.reported_pnl, applied: s?.applied_pnl, cap: s?.cap_hit }));
  check('harga melampau: kounter = 500', (await counter()) === CAP);
} catch (err) {
  check('harga melampau: profit dikreditkan = 500 (had)', false, err.message);
}

// ── 4. Had sudah habis: untung seterusnya tidak dikreditkan ─────────────────
await reset({ allocated: 100, entry: 100, counter: CAP });
try {
  out = (await q(`select * from public.bot_stop(150)`))[0];
  const t = await treasury();
  check('had habis: profit = 0, tiada fee', num(out.pnl) === 0 && num(out.fee) === 0, JSON.stringify(out));
  check('had habis: modal penuh dipulangkan (100) & treasury 1000',
    num(out.returned) === 100 && t === 1000, `returned=${out.returned} treasury=${t}`);
} catch (err) {
  check('had habis: profit = 0, tiada fee', false, err.message);
}

// ── 5. Kerugian dikenakan penuh ─────────────────────────────────────────────
await reset({ allocated: 100, entry: 100 });
try {
  out = (await q(`select * from public.bot_stop(90)`))[0];
  const t = await treasury();
  const l = await ledgerSum();
  check('rugi: P&L -10, pulangan 90', num(out.pnl) === -10 && num(out.returned) === 90, JSON.stringify(out));
  // 900 ialah baki selepas modal 100 didebitkan; pulangan 90 = modal - rugi 10.
  check('rugi: treasury 900 + 90 = 990', t === 990, `treasury=${t}`);
  check('rugi: jumlah ledger = +90 (modal 100 - rugi 10)', l === 90, `ledger=${l}`);
  check('rugi: tiada fee', num(out.fee) === 0);
} catch (err) {
  check('rugi: P&L -10, pulangan 90', false, err.message);
}

// ── 6. Kerugian melebihi modal tidak boleh menjadikan baki negatif ──────────
await reset({ allocated: 100, entry: 100 });
try {
  out = (await q(`select * from public.bot_stop(0.01)`))[0];
  const t = await treasury();
  check('rugi melampau: pulangan 0, bukan negatif', num(out.returned) === 0, JSON.stringify(out));
  check('rugi melampau: treasury kekal 900 (tiada pulangan)', t === 900, `treasury=${t}`);
} catch (err) {
  check('rugi melampau: pulangan 0, bukan negatif', false, err.message);
}

// ── 7. Harga tidak sah ditolak sebelum apa-apa perubahan ────────────────────
await reset();
const t0 = await treasury();
try {
  await db.query(`select * from public.bot_stop(0)`);
  check('harga 0 ditolak', false, 'tiada ralat');
} catch (err) {
  check('harga 0 ditolak', /invalid_price/.test(err.message), err.message.slice(0, 60));
}
check('harga 0: tiada perubahan baki', (await treasury()) === t0);

// ── 8. Grant & metadata fungsi ──────────────────────────────────────────────
const grants = (await q(`
  select has_function_privilege('authenticated', 'public.bot_stop(numeric)', 'execute') as auth_ok,
         has_function_privilege('anon', 'public.bot_stop(numeric)', 'execute') as anon_ok,
         has_table_privilege('authenticated', 'public.bot_settlements', 'select') as sett_sel,
         has_table_privilege('authenticated', 'public.bot_settlements', 'insert') as sett_ins
`))[0];
check('grant: authenticated ya, anon tidak',
  grants?.auth_ok === true && grants?.anon_ok === false, JSON.stringify(grants));
check('bot_settlements: klien tiada akses',
  grants?.sett_sel === false && grants?.sett_ins === false, JSON.stringify(grants));

const meta = (await q(`
  select p.prosecdef, array_to_string(p.proconfig, ',') as cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'bot_stop'
`))[0];
check('bot_stop: SECURITY DEFINER + search_path selamat',
  meta?.prosecdef === true && String(meta?.cfg || '').includes('pg_temp'), JSON.stringify(meta));

await db.close();

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
