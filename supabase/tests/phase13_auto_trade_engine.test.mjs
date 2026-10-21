/**
 * Ujian migrasi Fasa 13 — Real Auto-Trade Engine.
 *
 * Dijalankan pada Postgres 16 (PGlite) dengan stub auth.uid() dan peranan
 * anon/authenticated/service_role. Menguji:
 *   - langganan $19 (idempotent, sambung tempoh)
 *   - potongan tepat 5 kredit Alpha Vault + ledger + refund
 *   - idempotency signal & posisi
 *   - P&L bersih, performance fee 30% (trader 70%), double-close
 *   - RLS/GRANT kunci Binance (tiada akses klien)
 *
 * Nota: PGlite ialah satu sambungan; ujian ini tidak membuktikan FOR UPDATE
 * di bawah konkurensi sebenar. Jalankan satu ujian staging Postgres untuk itu.
 */

import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATION = fileURLToPath(
  new URL('../migrations/20261020200000_auto_trade_engine.sql', import.meta.url),
);
const GATE_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020230000_autotrade_key_subscription_gate.sql', import.meta.url),
);
const PROFIT_MIGRATION = fileURLToPath(
  new URL('../migrations/20261020250000_autotrade_profit_split_70_30.sql', import.meta.url),
);
const FEE_MIGRATION = fileURLToPath(
  new URL('../migrations/20261021120000_autotrade_fee_receivable.sql', import.meta.url),
);
const HWM_MIGRATION = fileURLToPath(
  new URL('../migrations/20261021150000_autotrade_hwm_fee_fix.sql', import.meta.url),
);
const TRACKER_MIGRATION = fileURLToPath(
  new URL('../migrations/20261021180000_autotrade_tracker_split.sql', import.meta.url),
);

const db = new PGlite();
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

async function expectError(name, q, params, expected) {
  try {
    await db.query(q, params);
    check(name, false, 'tiada ralat dilempar');
  } catch (err) {
    const msg = `${err.message}`;
    const ok = expected ? msg.toLowerCase().includes(expected.toLowerCase()) : true;
    check(name, ok, msg.split('\n')[0].slice(0, 140));
  }
}

const num = async (q, params) => {
  const res = await db.query(q, params);
  const row = res.rows[0] ?? {};
  return Number(Object.values(row)[0] ?? 0);
};

// ── Fixture ───────────────────────────────────────────────────────────────────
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
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    alter role service_role bypassrls;
  end $$;

  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;

  create table public.profiles (
    id uuid primary key,
    email text unique not null,
    display_name text,
    created_at timestamptz not null default now()
  );

  create table public.treasury (
    user_id uuid primary key references public.profiles(id),
    vant_reserve numeric(20,2) not null default 0,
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

try {
  await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(GATE_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(PROFIT_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(FEE_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(HWM_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(TRACKER_MIGRATION, 'utf8'));
  check('migrasi Fasa 13 + gate + profit split + fee + HWM + tracker apply', true);
} catch (err) {
  check('migrasi Fasa 13 + gate + profit split + fee + HWM + tracker apply', false, err.message.split('\n')[0]);
  console.error(err);
  process.exit(1);
}

// Dalam Supabase, service_role mempunyai GRANT penuh (bypass RLS).
// Fixture perlu meniru itu untuk query diagnostik dalam ujian.
await db.exec(`grant all on all tables in schema public to service_role`);
await db.exec(`grant all on all sequences in schema public to service_role`);

// Migrasi mesti selamat dijalankan semula (drop/create fungsi, IF NOT EXISTS).
// Migrasi gate + profit split mesti selamat dijalankan semula.
// Migrasi Fasa 13 asal tidak diulang selepas return type close RPC berubah.
try {
  await db.exec(fs.readFileSync(GATE_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(PROFIT_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(FEE_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(HWM_MIGRATION, 'utf8'));
  await db.exec(fs.readFileSync(TRACKER_MIGRATION, 'utf8'));
  check('migrasi gate + profit + fee + HWM + tracker idempotent (run kedua)', true);
} catch (err) {
  check('migrasi gate + profit + fee + HWM + tracker idempotent (run kedua)', false, err.message.split('\n')[0]);
  process.exit(1);
}

// ── Seed ──────────────────────────────────────────────────────────────────────
const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';

await db.query(
  `insert into public.profiles (id, email, display_name)
   values ($1,'u1@bv.test','U1'), ($2,'u2@bv.test','U2')`,
  [U1, U2],
);
await db.query(
  `insert into public.treasury (user_id, alpha_vault) values ($1, 25), ($2, 3)`,
  [U1, U2],
);

const asService = async () => {
  await db.exec(`set role service_role`);
  await db.query(`select set_config('request.jwt.claim.role','service_role',false)`);
  await db.query(`select set_config('request.jwt.claim.sub','',false)`);
};
const asUser = async (uid) => {
  await db.exec(`set role authenticated`);
  await db.query(`select set_config('request.jwt.claim.role','authenticated',false)`);
  await db.query(`select set_config('request.jwt.claim.sub',$1,false)`, [uid]);
};
const asAnon = async () => {
  await db.exec(`set role anon`);
  await db.query(`select set_config('request.jwt.claim.role','anon',false)`);
  await db.query(`select set_config('request.jwt.claim.sub','',false)`);
};
const reset = async () => {
  await db.exec(`reset role`);
  await db.query(`select set_config('request.jwt.claim.role','',false)`);
  await db.query(`select set_config('request.jwt.claim.sub','',false)`);
};

const charge = (signalId, uid = U1, source = 'radar', action = 'BUY', symbol = 'BTCUSDT') =>
  db.query(
    `select * from public.auto_trade_charge_signal($1,$2,$3,$4,$5,'{}'::jsonb)`,
    [uid, signalId, source, action, symbol],
  );

const refund = (signalId, reason = 'exchange_rejected') =>
  db.query(`select * from public.auto_trade_refund_signal($1,$2)`, [signalId, reason]);

const open = (signalId, opts = {}) =>
  db.query(
    `select * from public.auto_trade_open_position($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      opts.userId ?? U1,
      signalId,
      opts.symbol ?? 'BTCUSDT',
      opts.entry ?? 100,
      opts.qty ?? 2,
      opts.allocated ?? 100,
      opts.fee ?? 0.2,
      opts.orderId ?? 'ORDER-1',
      opts.feeIncomplete ?? false,
    ],
  );

const close = (positionId, opts = {}) =>
  db.query(
    `select * from public.auto_trade_close_position($1,$2,$3,$4,$5,$6)`,
    [
      opts.userId ?? U1,
      positionId,
      opts.exit ?? 110,
      opts.reason ?? 'user_stop',
      opts.fee ?? 0.3,
      opts.feeIncomplete ?? false,
    ],
  );

// ── 1. Anon tidak boleh caj ───────────────────────────────────────────────────
await asAnon();
await expectError(
  'anon: charge signal ditolak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-ANON-001','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U1],
  'permission denied',
);
await expectError(
  'anon: kunci Binance tidak boleh dibaca',
  `select * from public.binance_api_keys`,
  [],
  'permission denied',
);

// ── 2. Langganan ─────────────────────────────────────────────────────────────
await asService();
const sub1 = await db.query(
  `select * from public.activate_auto_trade_subscription($1,'pay_001',30,19.00,'{}'::jsonb)`,
  [U1],
);
check('langganan: aktif kali pertama', sub1.rows[0].out_activated === true);
const exp1 = new Date(sub1.rows[0].out_expires_at).getTime();
check('langganan: luput ~30 hari', Math.abs(exp1 - (Date.now() + 30 * 864e5)) < 60_000);

const sub1b = await db.query(
  `select * from public.activate_auto_trade_subscription($1,'pay_001',30,19.00,'{}'::jsonb)`,
  [U1],
);
check('langganan: payment_id sama idempotent', sub1b.rows[0].out_activated === false);
check(
  'langganan: idempotent tidak panjangkan tempoh',
  new Date(sub1b.rows[0].out_expires_at).getTime() === exp1,
);

const sub2 = await db.query(
  `select * from public.activate_auto_trade_subscription($1,'pay_002',30,19.00,'{}'::jsonb)`,
  [U1],
);
const exp2 = new Date(sub2.rows[0].out_expires_at).getTime();
check('langganan: bayaran kedua menyambung dari expiry', exp2 > exp1 + 29 * 864e5);

await asUser(U1);
await expectError(
  'langganan: pengguna biasa tidak boleh aktifkan sendiri',
  `select * from public.activate_auto_trade_subscription($1,'pay_hack',30,19.00,'{}'::jsonb)`,
  [U1],
  'permission denied',
);

// ── 3. Status ────────────────────────────────────────────────────────────────
const status1 = await db.query(`select * from public.get_auto_trade_status()`);
check('status: akses aktif', status1.rows[0].out_has_access === true);
check('status: kunci belum connected', status1.rows[0].out_key_connected === false);
check('status: alpha_vault 25', Number(status1.rows[0].out_alpha_vault) === 25);
check('status: kos 5 kredit', Number(status1.rows[0].out_credits_per_signal) === 5);

// ── 4. Potongan kredit ───────────────────────────────────────────────────────
await asService();
const c1 = await charge('SIGNAL-0001');
check('kredit: caj pertama 5', Number(c1.rows[0].out_credits) === 5);
check('kredit: baki 25 → 20', Number(c1.rows[0].out_balance_after) === 20);
check('kredit: bukan already_charged', c1.rows[0].out_already_charged === false);

const c1b = await charge('SIGNAL-0001');
check('kredit: signal sama idempotent', c1b.rows[0].out_already_charged === true);
check('kredit: baki kekal 20', Number(c1b.rows[0].out_balance_after) === 20);
await expectError(
  'kredit: signal milik pengguna lain ditolak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-0001','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U2],
  'signal_owner_mismatch',
);
check(
  'kredit: hanya satu baris ledger -5',
  (await num(`select count(*) from public.ledger where amount = -5 and wallet = 'alpha_vault'`)) === 1,
);

const c2 = await charge('SIGNAL-0002');
check('kredit: caj kedua 20 → 15', Number(c2.rows[0].out_balance_after) === 15);

const r2 = await refund('SIGNAL-0002');
check('refund: berjaya', r2.rows[0].out_refunded === true);
check('refund: baki 15 → 20', Number(r2.rows[0].out_balance_after) === 20);
const r2b = await refund('SIGNAL-0002');
check('refund: idempotent', r2b.rows[0].out_refunded === false);
check('refund: baki kekal 20', Number(r2b.rows[0].out_balance_after) === 20);
await expectError(
  'refund: signal yang sudah direfund tidak boleh dicaj semula',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-0002','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U1],
  'signal_already_refunded',
);

// ── 5. Buka posisi ───────────────────────────────────────────────────────────
const p1 = await open('SIGNAL-0001');
check('posisi: dibuka', p1.rows[0].out_status === 'open');
const pos1 = p1.rows[0].out_position_id;
const p1b = await open('SIGNAL-0001');
check('posisi: open idempotent', p1b.rows[0].out_already_open === true);
check('posisi: id sama', p1b.rows[0].out_position_id === pos1);

const c7 = await charge('SIGNAL-0007');
check('kredit: caj untuk cubaan posisi kedua (20 → 15)', Number(c7.rows[0].out_balance_after) === 15);
await expectError(
  'posisi: satu posisi terbuka per simbol',
  `select * from public.auto_trade_open_position($1,'SIGNAL-0007','BTCUSDT',100,1,0,0,'ORDER-7')`,
  [U1],
  'position_already_open',
);
const r7 = await refund('SIGNAL-0007', 'position_already_open');
check('posisi: caj dikembalikan selepas ditolak', r7.rows[0].out_refunded === true);

const c8 = await charge('SIGNAL-0008');
check('kredit: caj posisi kedua (20 → 15)', Number(c8.rows[0].out_balance_after) === 15);

// ── 6. Tutup posisi & performance fee ────────────────────────────────────────
// Klien TIDAK boleh memanggil RPC tutup secara terus (harga exit palsu).
await asUser(U1);
await expectError(
  'tutup: klien tidak boleh panggil RPC',
  `select * from public.auto_trade_close_position($1,$2,110,'user_stop',0.3)`,
  [U1, pos1],
  'permission denied',
);

await asService();
await expectError(
  'tutup: p_user_id salah → posisi tidak dijumpai',
  `select * from public.auto_trade_close_position($1,$2,110,'user_stop',0.3)`,
  [U2, pos1],
  'position_not_found',
);

const close1 = await close(pos1);
const cr = close1.rows[0];
check('P&L: gross 20', Number(cr.out_gross_pnl_usd) === 20);
check('P&L: net 19.5 (tolak fee entry+exit)', Number(cr.out_net_pnl_usd) === 19.5);
check('fee: 30% daripada net = 5.85', Number(cr.out_performance_fee_usd) === 5.85);
check('trader: 70% daripada net = 13.65', Number(cr.out_trader_share_usd) === 13.65);
check('vault platform: tiada cash lagi (fee belum dibayar)', Number(cr.out_platform_balance_usd) === 0);
check('vault trader: tracker 19.50 (100% net)', Number(cr.out_trader_balance_usd) === 19.5);
check('tutup: status closed', cr.out_status === 'closed');

const feeReceivable = await db.query(
  `select amount_usd, status from public.auto_trade_fee_charges where position_id=$1`,
  [pos1],
);
check('fee: receivable 5.85 direkod', Number(feeReceivable.rows[0]?.amount_usd) === 5.85);
check('fee: status unpaid', feeReceivable.rows[0]?.status === 'unpaid');

const posRow = await db.query(
  `select fee_rate, trader_share_usd from public.auto_trade_positions where id=$1`,
  [pos1],
);
check('posisi: fee_rate 0.3000 disimpan', Number(posRow.rows[0].fee_rate) === 0.3);
check('posisi: trader_share_usd 13.65 disimpan', Number(posRow.rows[0].trader_share_usd) === 13.65);

const profitLedger = await db.query(
  `select wallet, amount, type from public.ledger where type='auto_trade_profit'`,
);
check('profit ledger: satu baris ditulis', profitLedger.rows.length === 1);
check(
  'profit ledger: auto_trade_tracker 19.50',
  profitLedger.rows[0]?.wallet === 'auto_trade_tracker' &&
    Number(profitLedger.rows[0]?.amount) === 19.5,
  `${profitLedger.rows[0]?.wallet}/${profitLedger.rows[0]?.amount}`,
);
check(
  'tracker berasingan: settlement_vault kekal 0',
  Number(await num(`select settlement_vault from public.treasury where user_id=$1`, [U1])) === 0,
);

const close1b = await close(pos1);
check('tutup: idempotent', close1b.rows[0].out_already_closed === true);
check('tutup: fee tidak berganda', Number(close1b.rows[0].out_platform_balance_usd) === 0);
check('tutup: trader share tidak berganda', Number(close1b.rows[0].out_trader_balance_usd) === 19.5);

await asService();
check(
  'tutup: hanya satu platform ledger',
  (await num(`select count(*) from public.platform_ledger where entry_type='performance_fee'`)) === 1,
);
check(
  'tutup: hanya satu profit ledger',
  (await num(`select count(*) from public.ledger where type='auto_trade_profit'`)) === 1,
);

// ── 6b. Fee tertunggak: gate trading + bayar dari VANT Reserve ───────────────
await asService();
await expectError(
  'gate: BUY disekat semasa fee tertunggak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-BLOCKED','radar','BUY','ETHUSDT','{}'::jsonb)`,
  [U1],
  'unpaid_auto_trade_fee',
);

// Top-up VANT Reserve -> trigger auto-settle hutang fee (all-or-nothing).
await db.query(`update public.treasury set vant_reserve = 10 where user_id=$1`, [U1]);
check(
  'auto-settle: platform vault terima cash 5.85',
  (await num(`select balance_usd from public.platform_settlement_vault where id='blackvant'`)) === 5.85,
);
check(
  'auto-settle: charge jadi settled',
  (await num(`select count(*) from public.auto_trade_fee_charges where status='settled'`)) === 1,
);
check(
  'auto-settle: baki VANT Reserve 4.15',
  (await num(`select vant_reserve from public.treasury where user_id=$1`, [U1])) === 4.15,
);
check(
  'auto-settle: ledger VANT Reserve -5.85',
  (await num(
    `select count(*) from public.ledger where wallet='vant_reserve' and type='adjustment' and amount=-5.85`,
  )) === 1,
);

await asUser(U1);
const pay = await db.query(`select * from public.pay_auto_trade_fees()`);
check('bayar manual: tiada baki (auto-settle sudah jalan)', Number(pay.rows[0].out_paid_usd) === 0);
check('bayar manual: VANT Reserve 4.15', Number(pay.rows[0].out_vant_reserve) === 4.15);

await asService();
const afterPay = await charge('SIGNAL-AFTER-PAY');
check('gate: BUY dibenarkan selepas bayar', Number(afterPay.rows[0].out_balance_after) === 10);
const refundAfterPay = await refund('SIGNAL-AFTER-PAY', 'test_cleanup');
check('gate: refund pulihkan baki 15', Number(refundAfterPay.rows[0].out_balance_after) === 15);
const closedRow = await db.query(`select * from public.get_position($1)`, [pos1]);
check('get_position: pulangkan net P&L', Number(closedRow.rows[0].out_net_pnl_usd) === 19.5);
check('get_position: pulangkan fee', Number(closedRow.rows[0].out_performance_fee_usd) === 5.85);

// ── 7. Rugi: tiada fee ───────────────────────────────────────────────────────
const p2 = await open('SIGNAL-0008', { entry: 100, qty: 1, fee: 0, orderId: 'ORDER-8' });
const pos2 = p2.rows[0].out_position_id;
const close2 = await close(pos2, { exit: 90, fee: 0, reason: 'ai_take_profit' });
check('rugi: gross -10', Number(close2.rows[0].out_gross_pnl_usd) === -10);
check('rugi: net -10', Number(close2.rows[0].out_net_pnl_usd) === -10);
check('rugi: fee 0', Number(close2.rows[0].out_performance_fee_usd) === 0);
check('rugi: trader share 0', Number(close2.rows[0].out_trader_share_usd) === 0);
check('rugi: vault platform kekal 5.85', Number(close2.rows[0].out_platform_balance_usd) === 5.85);
check('rugi: tracker 9.50 (19.50 - 10)', Number(close2.rows[0].out_trader_balance_usd) === 9.5);

// ── 8. Harga tidak sah (NaN) ─────────────────────────────────────────────────
await expectError(
  'harga: NaN ditolak',
  `select * from public.auto_trade_close_position($1,$2,'NaN','user_stop',0)`,
  [U1, pos2],
  'invalid_exit_price',
);

// ── 9. Akses & baki ─────────────────────────────────────────────────────────
await asService();
const c10 = await charge('SIGNAL-0010');
check('signal gagal: caj 15 → 10', Number(c10.rows[0].out_balance_after) === 10);
await db.query(`select public.auto_trade_fail_signal('SIGNAL-0010','exchange:-2010')`);
const failed = await db.query(
  `select status, error_code from public.auto_trade_signals where signal_id='SIGNAL-0010'`,
);
check('signal gagal: status failed', failed.rows[0].status === 'failed');
check('signal gagal: error_code disanitasi', failed.rows[0].error_code === 'exchange:-2010');
const r10 = await refund('SIGNAL-0010', 'exchange_insufficient_balance');
check('signal gagal: refund 10 → 15', Number(r10.rows[0].out_balance_after) === 15);

// Fee tidak lengkap: jangan anggar performance fee.
const c9 = await charge('SIGNAL-0009');
check('fee tidak lengkap: caj 15 → 10', Number(c9.rows[0].out_balance_after) === 10);
const p3 = await open('SIGNAL-0009', {
  entry: 100,
  qty: 1,
  fee: 0,
  orderId: 'ORDER-9',
  feeIncomplete: true,
});
const close3 = await close(p3.rows[0].out_position_id, {
  exit: 110,
  fee: 0.5,
  reason: 'ai_take_profit',
  feeIncomplete: true,
});
check('fee tidak lengkap: gross 10', Number(close3.rows[0].out_gross_pnl_usd) === 10);
check('fee tidak lengkap: net 9.4 (fee dianggarkan)', Number(close3.rows[0].out_net_pnl_usd) === 9.4);
check('fee tidak lengkap: performance fee 0 (bawah HWM)', Number(close3.rows[0].out_performance_fee_usd) === 0);
check('fee tidak lengkap: trader share 9.4 (tiada fee)', Number(close3.rows[0].out_trader_share_usd) === 9.4);
check('fee tidak lengkap: flag true', close3.rows[0].out_fee_incomplete === true);
const estRow = await db.query(`select fee_estimated from public.auto_trade_positions where id=$1`, [
  p3.rows[0].out_position_id,
]);
check('fee tidak lengkap: fee_estimated true', estRow.rows[0]?.fee_estimated === true);
check('fee tidak lengkap: vault platform kekal 5.85', Number(close3.rows[0].out_platform_balance_usd) === 5.85);
check('fee tidak lengkap: tracker 18.90', Number(close3.rows[0].out_trader_balance_usd) === 18.9);

// Luput langganan
await db.query(`update public.profiles set subscription_expires_at = now() - interval '1 day' where id=$1`, [U1]);
await expectError(
  'akses: langganan luput ditolak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-0011','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U1],
  'auto_trade_access_required',
);

// Tiada langganan untuk U2
await expectError(
  'akses: tiada langganan ditolak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-0012','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U2],
  'auto_trade_access_required',
);

// Langganan aktif tetapi baki tidak cukup
await db.query(
  `update public.profiles set has_auto_trade_access=true, subscription_expires_at=now()+interval '30 days' where id=$1`,
  [U2],
);
await expectError(
  'baki: kurang daripada 5 kredit ditolak',
  `select * from public.auto_trade_charge_signal($1,'SIGNAL-0013','radar','BUY','BTCUSDT','{}'::jsonb)`,
  [U2],
  'insufficient_alpha_vault',
);

// ── 10. Kunci Binance & RLS ─────────────────────────────────────────────────
const fp = 'a'.repeat(32);

// Langganan U1 masih luput di sini: simpan kunci mesti ditolak di DB.
await expectError(
  'kunci: langganan luput tidak boleh simpan',
  `select public.save_binance_api_key($1,$2,$3,1,'abcd',$4,'{"read":true,"trade":true,"withdraw":false}'::jsonb)`,
  [U1, 'A'.repeat(48), 'B'.repeat(16), fp],
  'auto_trade_access_required',
);

// Aktifkan semula sebelum ujian simpan kunci yang sah.
await db.query(
  `update public.profiles set has_auto_trade_access=true, subscription_expires_at=now()+interval '30 days' where id=$1`,
  [U1],
);

await db.query(
  `select public.save_binance_api_key($1,$2,$3,1,'abcd',$4,'{"read":true,"trade":true,"withdraw":false}'::jsonb)`,
  [U1, 'A'.repeat(48), 'B'.repeat(16), fp],
);
const keyRow = await db.query(`select * from public.get_binance_api_key($1)`, [U1]);
check('kunci: ciphertext disimpan', keyRow.rows[0].out_ciphertext === 'A'.repeat(48));
check('kunci: fingerprint betul', keyRow.rows[0].out_fingerprint === fp);
check('kunci: hint betul', keyRow.rows[0].out_key_hint === 'abcd');

await asUser(U1);
await expectError(
  'kunci: klien tidak boleh baca jadual terus',
  `select * from public.binance_api_keys`,
  [],
  'permission denied',
);
await expectError(
  'kunci: klien tidak boleh panggil save',
  `select public.save_binance_api_key($1,'x','y',1,'ab',$2,'{}'::jsonb)`,
  [U1, fp],
  'permission denied',
);
await expectError(
  'kunci: klien tidak boleh panggil get',
  `select * from public.get_binance_api_key($1)`,
  [U1],
  'permission denied',
);
const status2 = await db.query(`select * from public.get_auto_trade_status()`);
check('status: key_connected true', status2.rows[0].out_key_connected === true);
check('status: hint dipaparkan', status2.rows[0].out_key_hint === 'abcd');
check('status: unpaid fee 0 selepas bayar', Number(status2.rows[0].out_unpaid_fee_usd) === 0);
check('status: can_open_trade true', status2.rows[0].out_can_open_trade === true);
check('status: VANT Reserve 4.15', Number(status2.rows[0].out_vant_reserve) === 4.15);
check('status: tracker 18.90', Number(status2.rows[0].out_auto_trade_tracker_usd) === 18.9);
check('status: settlement_vault (affiliate) 0', Number(status2.rows[0].out_settlement_vault) === 0);
check('status: HWM 19.50', Number(status2.rows[0].out_high_water_mark_usd) === 19.5);

const ownPositions = await db.query(`select count(*)::int as n from public.auto_trade_positions`);
check('RLS: U1 nampak 3 posisi sendiri', Number(ownPositions.rows[0].n) === 3);

await asUser(U2);
const otherPositions = await db.query(`select count(*)::int as n from public.auto_trade_positions`);
check('RLS: U2 nampak 0 posisi U1', Number(otherPositions.rows[0].n) === 0);

// ── 11. Revoke ──────────────────────────────────────────────────────────────
await asService();
const revoked = await db.query(`select public.revoke_binance_api_key($1) as ok`, [U1]);
check('kunci: revoke berjaya', revoked.rows[0].ok === true);
const keyRow2 = await db.query(`select * from public.get_binance_api_key($1)`, [U1]);
check('kunci: ciphertext dikosongkan', keyRow2.rows[0].out_ciphertext === null);
check('kunci: revoked_at diisi', keyRow2.rows[0].out_revoked_at !== null);

await asUser(U1);
const status3 = await db.query(`select * from public.get_auto_trade_status()`);
check('status: key_connected false selepas revoke', status3.rows[0].out_key_connected === false);

// ── 12. Singleton & audit ───────────────────────────────────────────────────
await reset();
check(
  'vault: hanya satu baris blackvant',
  (await num(`select count(*) from public.platform_settlement_vault where id='blackvant'`)) === 1,
);
check(
  'audit: key_saved + key_revoked direkod',
  (await num(
    `select count(*) from public.auto_trade_security_log where action in ('key_saved','key_revoked')`,
  )) === 2,
);
check(
  'audit: tiada ciphertext dalam security log',
  (await num(
    `select count(*) from public.auto_trade_security_log where metadata::text like '%AAAA%'`,
  )) === 0,
);

// ── 13. HWM + fee_incomplete: akaun baru tanpa sejarah ─────────────────────
const U3 = '33333333-3333-3333-3333-333333333333';
await reset();
await db.query(`insert into public.profiles (id, email, display_name) values ($1,'u3@bv.test','U3')`, [U3]);
await db.query(`insert into public.treasury (user_id, alpha_vault) values ($1, 30)`, [U3]);
await db.query(
  `update public.profiles set has_auto_trade_access=true, subscription_expires_at=now()+interval '30 days' where id=$1`,
  [U3],
);

await asService();
await charge('SIGNAL-U3-1', U3);
const u3p1 = await open('SIGNAL-U3-1', {
  userId: U3, entry: 100, qty: 1, fee: 0, orderId: 'ORDER-U3-1', feeIncomplete: true,
});
const u3c1 = await close(u3p1.rows[0].out_position_id, {
  userId: U3, exit: 110, fee: 0, reason: 'ai_take_profit', feeIncomplete: true,
});
check(
  'U3 fee fix: net 9.79 (fee exchange dianggarkan)',
  Math.abs(Number(u3c1.rows[0].out_net_pnl_usd) - 9.79) < 1e-6,
  String(u3c1.rows[0].out_net_pnl_usd),
);
check('U3 fee fix: fee 2.94 (bukan 0)', Number(u3c1.rows[0].out_performance_fee_usd) === 2.94);
check('U3 fee fix: charge 2.94 direkod', Number(await num(
  `select amount_usd from public.auto_trade_fee_charges where position_id=$1`,
  [u3p1.rows[0].out_position_id],
)) === 2.94);

// Top-up selesaikan hutang U3 (trigger auto-settle).
await db.query(`update public.treasury set vant_reserve = 5 where user_id=$1`, [U3]);
check('U3 auto-settle: hutang 0', (await num(
  `select count(*) from public.auto_trade_fee_charges where user_id=$1 and status='unpaid'`, [U3],
)) === 0);

// Rugi 10: HWM kekal 9.79, tiada fee.
await charge('SIGNAL-U3-2', U3);
const u3p2 = await open('SIGNAL-U3-2', {
  userId: U3, entry: 100, qty: 1, fee: 0, orderId: 'ORDER-U3-2',
});
const u3c2 = await close(u3p2.rows[0].out_position_id, {
  userId: U3, exit: 90, fee: 0, reason: 'ai_take_profit',
});
check('U3 rugi: fee 0', Number(u3c2.rows[0].out_performance_fee_usd) === 0);
check(
  'U3 rugi: equity -0.21',
  Math.abs(Number(await num(
    `select realized_pnl_usd from public.auto_trade_accounts where user_id=$1`, [U3],
  )) + 0.21) < 1e-6,
);

// Pulih ke 9.79 (sama dengan HWM): tiada fee.
await charge('SIGNAL-U3-3', U3);
const u3p3 = await open('SIGNAL-U3-3', {
  userId: U3, entry: 100, qty: 1, fee: 0, orderId: 'ORDER-U3-3',
});
const u3c3 = await close(u3p3.rows[0].out_position_id, {
  userId: U3, exit: 110, fee: 0, reason: 'ai_take_profit',
});
check('U3 recovery: net 10', Number(u3c3.rows[0].out_net_pnl_usd) === 10);
check('U3 recovery: fee 0 (kembali ke HWM)', Number(u3c3.rows[0].out_performance_fee_usd) === 0);

await asUser(U3);
const u3status = await db.query(`select * from public.get_auto_trade_status()`);
check('U3 status: tracker 9.79', Math.abs(Number(u3status.rows[0].out_auto_trade_tracker_usd) - 9.79) < 1e-6,
  String(u3status.rows[0].out_auto_trade_tracker_usd));
check('U3 status: HWM 9.79', Math.abs(Number(u3status.rows[0].out_high_water_mark_usd) - 9.79) < 1e-6,
  String(u3status.rows[0].out_high_water_mark_usd));
check('U3 status: can_open_trade true', u3status.rows[0].out_can_open_trade === true);

// ── Ringkasan ───────────────────────────────────────────────────────────────
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} ujian lulus`);
if (passed !== results.length) {
  console.error('UJIAN GAGAL');
  process.exit(1);
}
