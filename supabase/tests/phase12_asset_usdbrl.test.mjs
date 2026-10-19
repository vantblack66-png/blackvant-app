/**
 * Ujian migrasi: tambah USDBRLUSD pada active_bots.
 *
 * Senario A — kolum `asset` TEXT + CHECK constraint (kes biasa).
 * Senario B — kolum `asset` ENUM (jika skema guna enum).
 *
 * Setiap senario guna instance PGlite berasingan supaya tidak bercampur.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION =
  process.argv[2] ??
  fileURLToPath(new URL('../migrations/20261019130000_active_bots_asset_usdbrl.sql', import.meta.url));

const raw = fs.readFileSync(MIGRATION, 'utf8');
const migration = raw.replace(/^\s*begin;|^\s*commit;/gim, '');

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
    check(name, expected ? msg.includes(expected.toLowerCase()) : true, `${err.message}`.slice(0, 100));
  }
}

const BASE_DDL = `
  create table public.active_bots (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    strategy text not null,
    allocated_credits numeric not null,
    entry_price numeric not null,
    asset text not null,
    current_pnl numeric not null default 0,
    start_time timestamptz not null default now(),
    constraint active_bots_asset_check check (
      asset in ('BTCUSD','ETHUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD')
    )
  );
  insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
  values ('11111111-1111-1111-1111-111111111111','safe_haven',100,67000,'BTCUSD'),
         ('11111111-1111-1111-1111-111111111111','degen_alpha',50,2400,'XPTUSD');
`;

// ── Senario A: CHECK constraint ───────────────────────────────────────────────
{
  const db = new PGlite();
  await db.exec(`create schema if not exists public;`);
  await db.exec(BASE_DDL);

  // sebelum: USDBRLUSD ditolak
  await expectError(
    'A. sebelum: USDBRLUSD ditolak constraint lama',
    db,
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,5.4,'USDBRLUSD')`,
    'active_bots_asset_check',
  );

  await db.exec(migration);
  check('A. migrasi apply tanpa ralat', true);

  // selepas: USDBRLUSD diterima
  const ins = await db.query(
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,5.42,'USDBRLUSD')
     returning asset`,
  );
  check('A. selepas: USDBRLUSD diterima', ins.rows[0].asset === 'USDBRLUSD');

  // aset lama masih sah
  const old = await db.query(
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,67000,'BTCUSD') returning asset`,
  );
  check('A. aset lama (BTCUSD) masih diterima', old.rows[0].asset === 'BTCUSD');

  // aset tidak sah masih ditolak (senarai tidak dilonggarkan)
  await expectError(
    'A. aset tidak sah (SOLUSD) masih ditolak',
    db,
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,150,'SOLUSD')`,
    'active_bots_asset_check',
  );

  // senarai constraint mengandungi semua asal + baharu
  const def = await db.query(
    `select pg_get_constraintdef(oid) as def from pg_constraint
      where conrelid='public.active_bots'::regclass and conname='active_bots_asset_check'`,
  );
  const defText = def.rows[0].def;
  const expected = ['BTCUSD','ETHUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD','USDBRLUSD'];
  const missing = expected.filter((a) => !defText.includes(`'${a}'`));
  check('A. semua 8 aset asal + USDBRLUSD ada dalam constraint', missing.length === 0, missing.join(','));

  // nama constraint asal dikekalkan
  check('A. nama constraint asal dikekalkan', defText.length > 0 && defText.includes('USDBRLUSD'));

  // idempotent
  await db.exec(migration);
  const again = await db.query(
    `select count(*)::int as n from pg_constraint
      where conrelid='public.active_bots'::regclass and contype='c'
        and pg_get_constraintdef(oid) ilike '%USDBRLUSD%'`,
  );
  check('A. idempotent: masih 1 constraint selepas run kedua', again.rows[0].n === 1, `${again.rows[0].n}`);

  // tiada baris sedia ada terjejas
  const count = await db.query(`select count(*)::int as n from public.active_bots`);
  check('A. data sedia ada tidak hilang', count.rows[0].n >= 2, `${count.rows[0].n} baris`);

  await db.close();
}

// ── Senario B: ENUM ──────────────────────────────────────────────────────────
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
    insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
    values ('11111111-1111-1111-1111-111111111111','safe_haven',100,67000,'BTCUSD');
  `);

  await expectError(
    'B. sebelum: USDBRLUSD ditolak enum',
    db,
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,5.4,'USDBRLUSD')`,
    'invalid input value for enum',
  );

  await db.exec(migration);

  const ins = await db.query(
    `insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
     values ('11111111-1111-1111-1111-111111111111','safe_haven',10,5.42,'USDBRLUSD') returning asset`,
  );
  check('B. selepas: USDBRLUSD diterima (enum)', ins.rows[0].asset === 'USDBRLUSD');

  const labels = await db.query(
    `select enumlabel from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='bot_asset' order by enumsortorder`,
  );
  check(
    'B. enum kini ada 9 nilai',
    labels.rows.length === 9,
    labels.rows.map((r) => r.enumlabel).join(','),
  );

  await db.exec(migration);
  const labels2 = await db.query(
    `select count(*)::int as n from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='bot_asset'`,
  );
  check('B. idempotent: enum kekal 9 nilai', labels2.rows[0].n === 9, `${labels2.rows[0].n}`);

  await db.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
