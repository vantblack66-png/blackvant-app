import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const AI_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020110000_deduct_ai_credit_hardening.sql', import.meta.url),
);
const AFFILIATE_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020120000_affiliate_bonus_100.sql', import.meta.url),
);
const AFFILIATE_TREASURY_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020130000_affiliate_credit_to_treasury.sql', import.meta.url),
);
const AFFILIATE_TIERED_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020140000_affiliate_tiered_rewards.sql', import.meta.url),
);

const aiMigration = fs.readFileSync(AI_MIGRATION, 'utf8');
const affiliateMigration = fs.readFileSync(AFFILIATE_MIGRATION, 'utf8');
const affiliateTreasuryMigration = fs.readFileSync(AFFILIATE_TREASURY_MIGRATION, 'utf8');
const affiliateTieredMigration = fs.readFileSync(AFFILIATE_TIERED_MIGRATION, 'utf8');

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

  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $$;

  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;

  create table public.profiles (
    id uuid primary key,
    email text unique,
    display_name text,
    created_at timestamptz not null default now(),
    referral_code text unique,
    referred_by uuid references public.profiles(id),
    referral_earnings integer not null default 0
  );

  create table public.treasury (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    vant_reserve integer not null default 0,
    core_node integer not null default 0,
    alpha_vault integer not null default 0,
    settlement_vault numeric not null default 0,
    updated_at timestamptz not null default now()
  );

  create table public.ledger (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    wallet text not null,
    amount numeric not null,
    type text not null,
    description text,
    created_at timestamptz not null default now()
  );

  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
`);

// ── Apply migrations + trigger ───────────────────────────────────────────────
try {
  await db.exec(aiMigration);
  await db.exec(affiliateMigration);
  await db.exec(affiliateTreasuryMigration);
  await db.exec(affiliateTieredMigration);
  await db.exec(`
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  `);
  check('migrasi AI + affiliate apply', true);
} catch (err) {
  check('migrasi AI + affiliate apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// ── Seed referrer ────────────────────────────────────────────────────────────
const REF = '11111111-1111-1111-1111-111111111111';
const NEW1 = '22222222-2222-2222-2222-222222222222';
const NEW2 = '33333333-3333-3333-3333-333333333333';
const NEW3 = '44444444-4444-4444-4444-444444444444';

await db.query(
  `insert into public.profiles (id, email, referral_code, referral_earnings)
   values ($1, 'ref@bv.test', 'REF100', 0)`,
  [REF],
);
await db.query(`insert into public.treasury (user_id, core_node) values ($1, 10)`, [REF]);

// ── Pendaftaran dengan referral ──────────────────────────────────────────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new1@bv.test', '{"referral_code":"ref100"}'::jsonb)`,
  [NEW1],
);

const refAfter = await db.query(`select referral_earnings from public.profiles where id=$1`, [REF]);
check('referral: referrer dapat 10 kredit', Number(refAfter.rows[0].referral_earnings) === 10, `${refAfter.rows[0].referral_earnings}`);

const refTreasury = await db.query(`select core_node from public.treasury where user_id=$1`, [REF]);
check('referral: 10 kredit masuk treasury.core_node', Number(refTreasury.rows[0].core_node) === 20, `${refTreasury.rows[0].core_node}`);

const refLedger = await db.query(
  `select wallet, amount, type from public.ledger where user_id=$1 and type='affiliate_signup'`,
  [REF],
);
check('referral: ledger affiliate_signup +10 ditulis', refLedger.rows.length === 1);
check(
  'referral: affiliate_signup wallet/amount betul',
  refLedger.rows[0].wallet === 'core_node' && Number(refLedger.rows[0].amount) === 10,
);

const new1 = await db.query(`select referred_by, referral_code, referral_bonus_claimed from public.profiles where id=$1`, [NEW1]);
check('referral: referred_by diisi', new1.rows[0].referred_by === REF, `${new1.rows[0].referred_by}`);
check('referral: kod sendiri dijana', /^[A-Z0-9]{8}$/.test(new1.rows[0].referral_code));
check('referral: bonus top-up belum claimed', new1.rows[0].referral_bonus_claimed === false);

const new1Treasury = await db.query(`select core_node from public.treasury where user_id=$1`, [NEW1]);
check('welcome: pengguna baru dapat 50 kredit', Number(new1Treasury.rows[0].core_node) === 50, `${new1Treasury.rows[0].core_node}`);

const new1Ledger = await db.query(`select wallet, amount, type from public.ledger where user_id=$1`, [NEW1]);
check('welcome: ledger 50 kredit ditulis', new1Ledger.rows.length === 1);
check(
  'welcome: jenis ledger welcome_bonus',
  new1Ledger.rows[0].wallet === 'core_node' &&
    Number(new1Ledger.rows[0].amount) === 50 &&
    new1Ledger.rows[0].type === 'welcome_bonus',
);

// ── Pendaftaran tanpa referral ───────────────────────────────────────────────
await db.query(
  `insert into auth.users (id, email, raw_user_meta_data)
   values ($1, 'new2@bv.test', '{}'::jsonb)`,
  [NEW2],
);
const refAfter2 = await db.query(`select referral_earnings from public.profiles where id=$1`, [REF]);
check('referral: tiada kod → earnings tidak berubah', Number(refAfter2.rows[0].referral_earnings) === 10);
const new2 = await db.query(`select referred_by from public.profiles where id=$1`, [NEW2]);
check('referral: tiada kod → referred_by null', new2.rows[0].referred_by === null);

// ── deduct_ai_credit: authenticated, baki > 0 ────────────────────────────────
// Tetapkan baseline supaya ujian AI tidak bergantung pada bonus affiliate.
await db.query(`update public.treasury set core_node=10 where user_id=$1`, [REF]);

await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [REF]);

const d1 = await db.query(`select public.deduct_ai_credit() as balance`);
check('AI: potong 1 → baki 9', Number(d1.rows[0].balance) === 9, `${d1.rows[0].balance}`);
// authenticated tiada SELECT grant pada treasury dalam stub — semak sebagai postgres.
await db.exec(`reset role`);
const t1b = await db.query(`select core_node, vant_reserve from public.treasury where user_id=$1`, [REF]);
check('AI: core_node berkurang 1', Number(t1b.rows[0].core_node) === 9, `${t1b.rows[0].core_node}`);
check('AI: vant_reserve tidak disentuh', Number(t1b.rows[0].vant_reserve) === 0);

const aiLedger = await db.query(
  `select wallet, amount, type from public.ledger where user_id=$1 and type='ai_chat'`,
  [REF],
);
check('AI: ledger -1 ai_chat ditulis', aiLedger.rows.length === 1);
check(
  'AI: ledger amount/type betul',
  aiLedger.rows[0].wallet === 'core_node' &&
    Number(aiLedger.rows[0].amount) === -1 &&
    aiLedger.rows[0].type === 'ai_chat',
);

// Baki 0 → insufficient
await db.query(`update public.treasury set core_node=0 where user_id=$1`, [REF]);
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [REF]);
await expectError('AI: baki 0 → insufficient_credits', `select public.deduct_ai_credit()`, 'insufficient_credits');

// Baki negatif juga ditolak
await db.exec(`reset role`);
await db.query(`update public.treasury set core_node=-5 where user_id=$1`, [REF]);
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [REF]);
await expectError('AI: baki negatif → insufficient_credits', `select public.deduct_ai_credit()`, 'insufficient_credits');

// Tidak authenticated
await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
await expectError('AI: tanpa auth.uid → not_authenticated', `select public.deduct_ai_credit()`, 'not_authenticated');

// Treasury tiada
await db.exec(`reset role`);
await db.query(
  `insert into public.profiles (id, email, referral_code) values ($1, 'new3@bv.test', 'NEW3CODE')`,
  [NEW3],
);
await db.exec(`set role authenticated`);
await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [NEW3]);
await expectError('AI: treasury tiada → treasury_not_found', `select public.deduct_ai_credit()`, 'treasury_not_found');

// ── Grant ────────────────────────────────────────────────────────────────────
await db.exec(`reset role`);
const grants = await db.query(`
  select r.rolname, has_function_privilege(r.rolname, 'public.deduct_ai_credit()', 'execute') as can_exec
  from (values ('anon'), ('authenticated')) as r(rolname)
`);
const anon = grants.rows.find((r) => r.rolname === 'anon');
const auth = grants.rows.find((r) => r.rolname === 'authenticated');
check('grant: anon tiada EXECUTE', anon.can_exec === false);
check('grant: authenticated ada EXECUTE', auth.can_exec === true);

await db.exec(`set role anon`);
await expectError('anon: deduct_ai_credit ditolak', `select public.deduct_ai_credit()`, 'permission denied');
await db.exec(`reset role`);

// ── Idempotency ──────────────────────────────────────────────────────────────
try {
  await db.exec(affiliateMigration);
  await db.exec(affiliateTreasuryMigration);
  await db.exec(affiliateTieredMigration);
  check('affiliate: migrasi selamat dijalankan semula', true);
} catch (err) {
  check('affiliate: migrasi selamat dijalankan semula', false, err.message.split('\n')[0]);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lulus`);
process.exit(failed.length === 0 ? 0 : 1);
