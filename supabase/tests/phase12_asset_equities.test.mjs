/**
 * Ujian: tambah aset Indeks & Saham (SPYUSD, QQQUSD, NVDAUSD).
 *
 * A. CHECK constraint lama (8 aset) — tambah 4 (termasuk USDBRLUSD) sekali gus.
 * B. Constraint yang sudah ada USDBRLUSD — hanya 3 ditambah, tiada duplikasi.
 * C. ENUM — semua nilai ditambah, idempotent.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION =
  process.argv[2] ??
  fileURLToPath(new URL('../migrations/20261019140000_active_bots_asset_equities.sql', import.meta.url));

const migration = fs.readFileSync(MIGRATION, 'utf8').replace(/^\s*begin;|^\s*commit;/gim, '');

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function expectError(name, db, q, expected) {
  try {
    await db.exec(q);
    check(name, false, 'tiada ralat dilempar');
  } catch (err) {
    const msg = `${err.message}`.toLowerCase();
    check(name, expected ? msg.includes(expected.toLowerCase()) : true, `${err.message}`.slice(0, 90));
  }
}

const DDL = (list) => `
  create table public.active_bots (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    strategy text not null,
    allocated_credits numeric not null,
    entry_price numeric not null,
    asset text not null,
    current_pnl numeric not null default 0,
    start_time timestamptz not null default now(),
    constraint active_bots_asset_check check (asset in (${list}))
  );
  insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
  values ('11111111-1111-1111-1111-111111111111','safe_haven',100,67000,'BTCUSD');
`;

const BASE8 = `'BTCUSD','ETHUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD'`;
const BASE9 = `${BASE8},'USDBRLUSD'`;

const insertAsset = (sym) => `
  insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
  values ('11111111-1111-1111-1111-111111111111','safe_haven',10,100,'${sym}')
`;

const constraintDef = async (db) =>
  (
    await db.query(
      `select pg_get_constraintdef(oid) as def from pg_constraint
        where conrelid='public.active_bots'::regclass and conname='active_bots_asset_check'`,
    )
  ).rows[0]?.def ?? '';

// ── A. CHECK lama (8 aset) ───────────────────────────────────────────────────
{
  const db = new PGlite();
  await db.exec(DDL(BASE8));

  await expectError('A. sebelum: SPYUSD ditolak', db, insertAsset('SPYUSD'), 'active_bots_asset_check');

  await db.exec(migration);
  check('A. migrasi apply tanpa ralat', true);

  for (const sym of ['SPYUSD', 'QQQUSD', 'NVDAUSD', 'USDBRLUSD']) {
    const r = await db.query(insertAsset(sym) + ' returning asset');
    check(`A. ${sym} diterima`, r.rows[0]?.asset === sym);
  }

  const def = await constraintDef(db);
  const expected = [
    'BTCUSD','ETHUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD',
    'USDBRLUSD','SPYUSD','QQQUSD','NVDAUSD',
  ];
  const missing = expected.filter((a) => !def.includes(`'${a}'`));
  check('A. 12 aset ada dalam constraint', missing.length === 0, missing.join(','));
  check('A. nama constraint asal dikekalkan', def.includes('USDBRLUSD'));

  await expectError('A. aset tidak sah (TSLAUSD) ditolak', db, insertAsset('TSLAUSD'), 'active_bots_asset_check');

  await db.exec(migration);
  const def2 = await constraintDef(db);
  const spyCount = (def2.match(/'SPYUSD'/g) ?? []).length;
  check('A. idempotent: SPYUSD muncul sekali', spyCount === 1, `${spyCount}x`);

  const n = await db.query(
    `select count(*)::int as n from pg_constraint where conrelid='public.active_bots'::regclass and contype='c'`,
  );
  check('A. idempotent: masih 1 constraint', n.rows[0].n === 1, `${n.rows[0].n}`);

  await db.close();
}

// ── B. Constraint sudah ada USDBRLUSD ───────────────────────────────────────
{
  const db = new PGlite();
  await db.exec(DDL(BASE9));

  await db.exec(migration);

  const def = await constraintDef(db);
  const count = (def.match(/'USDBRLUSD'/g) ?? []).length;
  check('B. tiada duplikasi USDBRLUSD', count === 1, `${count}x`);

  for (const sym of ['SPYUSD', 'QQQUSD', 'NVDAUSD']) {
    const r = await db.query(insertAsset(sym) + ' returning asset');
    check(`B. ${sym} diterima`, r.rows[0]?.asset === sym);
  }

  await db.close();
}

// ── C. ENUM ─────────────────────────────────────────────────────────────────
{
  const db = new PGlite();
  await db.exec(`
    create type public.bot_asset as enum ('BTCUSD','ETHUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD');
    create table public.active_bots (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null,
      strategy text not null,
      allocated_credits numeric not null,
      entry_price numeric not null,
      asset public.bot_asset not null,
      current_pnl numeric not null default 0,
      start_time timestamptz not null default now()
    );
  `);

  await expectError('C. sebelum: NVDAUSD ditolak enum', db, insertAsset('NVDAUSD'), 'invalid input value for enum');

  await db.exec(migration);

  for (const sym of ['SPYUSD', 'QQQUSD', 'NVDAUSD', 'USDBRLUSD']) {
    const r = await db.query(insertAsset(sym) + ' returning asset');
    check(`C. ${sym} diterima (enum)`, r.rows[0]?.asset === sym);
  }

  const labels = await db.query(
    `select count(*)::int as n from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='bot_asset'`,
  );
  check('C. enum ada 12 nilai', labels.rows[0].n === 12, `${labels.rows[0].n}`);

  await db.exec(migration);
  const labels2 = await db.query(
    `select count(*)::int as n from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='bot_asset'`,
  );
  check('C. idempotent: enum kekal 12', labels2.rows[0].n === 12, `${labels2.rows[0].n}`);

  await db.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
