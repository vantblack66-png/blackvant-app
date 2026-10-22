/**
 * Ujian: bot_start() menerima kesemua 42 pasaran platform.
 *
 * Masalah asal: constraint active_bots.asset sudah menerima 42 simbol, tetapi
 * RPC bot_start() menyimpan whitelist 12 simbol sendiri dan menolak selebihnya
 * dengan `invalid_asset`. Ujian ini memanggil RPC sebenar pada PGlite.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261022140000_bot_start_asset_whitelist_42.sql', import.meta.url),
);
const migration = fs.readFileSync(MIGRATION, 'utf8');

const USER = '11111111-1111-1111-1111-111111111111';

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

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const list = ALL42.map((s) => `'${s}'`).join(',');

const db = new PGlite();

await db.exec(`
  create schema if not exists auth;
  create or replace function auth.uid() returns uuid
    language sql stable as $$ select '${USER}'::uuid $$;

  create role anon;
  create role authenticated;

  create table public.treasury (
    user_id uuid primary key,
    alpha_vault integer not null,
    updated_at timestamptz not null default now()
  );

  create table public.active_bots (
    user_id uuid primary key,
    strategy text not null,
    allocated_credits integer not null,
    entry_price numeric not null,
    asset text not null,
    start_time timestamptz not null default now(),
    current_pnl numeric not null default 0,
    constraint active_bots_asset_check check (asset in (${list}))
  );

  create table public.ledger (
    id bigserial primary key,
    user_id uuid not null,
    wallet text not null,
    amount integer not null,
    type text not null,
    description text
  );
`);

await db.exec(migration);

async function reset() {
  await db.exec(`delete from public.active_bots; update public.treasury set alpha_vault = 1000 where user_id = '${USER}';`);
}

await db.exec(`insert into public.treasury (user_id, alpha_vault) values ('${USER}', 1000);`);

// Setiap aset platform mesti diterima oleh bot_start().
for (const symbol of ALL42) {
  await reset();
  try {
    await db.query(
      `select * from public.bot_start('safe_haven', 10, '${symbol}', 1.23)`,
    );
    const row = (
      await db.query(`select asset, allocated_credits from public.active_bots where user_id = '${USER}'`)
    ).rows[0];
    const treasury = (
      await db.query(`select alpha_vault from public.treasury where user_id = '${USER}'`)
    ).rows[0];
    check(
      `${symbol} diterima & debit treasury`,
      row?.asset === symbol && row?.allocated_credits === 10 && treasury?.alpha_vault === 990,
      JSON.stringify({ row, treasury }),
    );
  } catch (err) {
    check(`${symbol} diterima & debit treasury`, false, `${err.message}`.slice(0, 90));
  }
}

// Aset tidak sah mesti kekal ditolak dengan kod yang dipetakan frontend.
await reset();
try {
  await db.query(`select * from public.bot_start('safe_haven', 10, 'TSLAUSD', 1.23)`);
  check('aset tidak sah ditolak (invalid_asset)', false, 'tiada ralat');
} catch (err) {
  check('aset tidak sah ditolak (invalid_asset)', /invalid_asset/.test(err.message), err.message.slice(0, 90));
}

// Strategi tidak sah kekal ditolak.
await reset();
try {
  await db.query(`select * from public.bot_start('yolo', 10, 'BTCUSD', 1.23)`);
  check('strategi tidak sah ditolak', false, 'tiada ralat');
} catch (err) {
  check('strategi tidak sah ditolak', /invalid_strategy/.test(err.message), err.message.slice(0, 90));
}

// Grant: authenticated boleh, anon tidak.
const grants = (
  await db.query(`
    select has_function_privilege('authenticated', 'public.bot_start(text,integer,text,numeric)', 'execute') as auth_ok,
           has_function_privilege('anon', 'public.bot_start(text,integer,text,numeric)', 'execute') as anon_ok
  `)
).rows[0];
check('grant execute: authenticated ya, anon tidak', grants?.auth_ok === true && grants?.anon_ok === false, JSON.stringify(grants));

// Definisi fungsi mesti menyenaraikan 42 simbol.
const def = (
  await db.query(`
    select pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'bot_start'
  `)
).rows[0]?.def ?? '';
const missing = ALL42.filter((s) => !def.includes(`'${s}'`));
check('definisi bot_start ada 42 simbol', missing.length === 0, missing.join(','));

// Signature dan SECURITY DEFINER mesti kekal.
const meta = (
  await db.query(`
    select p.oid::regprocedure::text as signature, p.prosecdef
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'bot_start'
  `)
).rows[0];
check(
  'signature & SECURITY DEFINER kekal',
  meta?.signature === 'bot_start(text,integer,text,numeric)' && meta?.prosecdef === true,
  JSON.stringify(meta),
);

await db.close();

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
