/**
 * Ujian: TONUSD & GBPJPY pada active_bots.asset (42 pasaran).
 *
 * Fixture bermula dengan 40 aset platform (21 kripto + 8 Forex major +
 * 11 logam/tenaga/indeks). Migrasi mesti menambah TONUSD (kripto) dan
 * GBPJPY (Forex) tanpa mengecilkan senarai sedia ada.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261022130000_active_bots_asset_tonusd_gbpjpy.sql', import.meta.url),
);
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
    check(name, expected ? msg.includes(expected.toLowerCase()) : true, `${err.message}`.slice(0, 100));
  }
}

const BASE40 = `'XAUUSD','XAGUSD','XPTUSD','XPDUSD','COPPERUSD','WTIUSD','BRENTUSD','NATGASUSD','USDBRLUSD','EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','USDCHF','NZDUSD','SPYUSD','QQQUSD','NVDAUSD','BTCUSD','ETHUSD','SOLUSD','BNBUSD','XRPUSD','ADAUSD','DOGEUSD','LINKUSD','AVAXUSD','DOTUSD','TRXUSD','LTCUSD','BCHUSD','NEARUSD','APTUSD','SUIUSD','ARBUSD','OPUSD','ATOMUSD','INJUSD','PEPEUSD'`;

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
`;

const insertAsset = (sym) => `
  insert into public.active_bots (user_id, strategy, allocated_credits, entry_price, asset)
  values ('11111111-1111-1111-1111-111111111111','safe_haven',10,1.12,'${sym}')
  returning asset
`;

const constraintDef = async (db) =>
  (
    await db.query(
      `select pg_get_constraintdef(oid) as def from pg_constraint
        where conrelid='public.active_bots'::regclass and conname='active_bots_asset_check'`,
    )
  ).rows[0]?.def ?? '';

const NEW_ASSETS = ['TONUSD', 'GBPJPY'];

const ALL42 = [
  'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'COPPERUSD',
  'WTIUSD', 'BRENTUSD', 'NATGASUSD',
  'USDBRLUSD',
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'GBPJPY',
  'SPYUSD', 'QQQUSD', 'NVDAUSD',
  'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD',
  'AVAXUSD', 'DOTUSD', 'TRXUSD', 'LTCUSD', 'BCHUSD', 'NEARUSD',
  'APTUSD', 'SUIUSD', 'ARBUSD', 'OPUSD', 'ATOMUSD', 'INJUSD',
  'PEPEUSD', 'TONUSD',
];

const db = new PGlite();
await db.exec(DDL(BASE40));

await expectError('sebelum: TONUSD ditolak', db, insertAsset('TONUSD'), 'active_bots_asset_check');
await expectError('sebelum: GBPJPY ditolak', db, insertAsset('GBPJPY'), 'active_bots_asset_check');

await db.exec(migration);
check('migrasi apply tanpa ralat', true);

for (const symbol of NEW_ASSETS) {
  const r = await db.query(insertAsset(symbol));
  check(`${symbol} diterima`, r.rows[0]?.asset === symbol);
}

// Aset lama mesti kekal sah.
for (const symbol of ['BTCUSD', 'PEPEUSD', 'GBPUSD', 'NZDUSD']) {
  const r = await db.query(insertAsset(symbol));
  check(`aset lama (${symbol}) masih diterima`, r.rows[0]?.asset === symbol);
}

const def = await constraintDef(db);
const missing = ALL42.filter((a) => !def.includes(`'${a}'`));
check('42 aset ada dalam constraint', missing.length === 0, missing.join(','));

await expectError('aset tidak sah (TSLAUSD) ditolak', db, insertAsset('TSLAUSD'), 'active_bots_asset_check');
await expectError('aset tidak sah (TONUSDT) ditolak', db, insertAsset('TONUSDT'), 'active_bots_asset_check');
await expectError('aset tidak sah (GBP/JPY) ditolak', db, insertAsset('GBP/JPY'), 'active_bots_asset_check');

await db.exec(migration);
const def2 = await constraintDef(db);
const tonCount = (def2.match(/'TONUSD'/g) ?? []).length;
const gbpJpyCount = (def2.match(/'GBPJPY'/g) ?? []).length;
check('idempotent: TONUSD muncul sekali', tonCount === 1, `${tonCount}x`);
check('idempotent: GBPJPY muncul sekali', gbpJpyCount === 1, `${gbpJpyCount}x`);

const n = await db.query(
  `select count(*)::int as n from pg_constraint where conrelid='public.active_bots'::regclass and contype='c'`,
);
check('idempotent: masih 1 constraint', n.rows[0].n === 1, `${n.rows[0].n}`);

await db.close();

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
