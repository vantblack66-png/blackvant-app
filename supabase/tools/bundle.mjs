// Gabungkan migrasi menjadi SATU fail untuk SQL Editor.
// Penggunaan: node supabase/tools/bundle.mjs
// Output: supabase/apply/20261019_assets_bundle.sql

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const INCLUDE_ADMIN = process.argv.includes('--all');

const files = [
  ...(INCLUDE_ADMIN
    ? [
        'migrations/20261019120000_phase12_admin_foundation.sql',
        'migrations/20261019150000_admin_users_api.sql',
        'migrations/20261020110000_deduct_ai_credit_hardening.sql',
        'migrations/20261020120000_affiliate_bonus_100.sql',
        'migrations/20261020130000_affiliate_credit_to_treasury.sql',
        'migrations/20261020140000_affiliate_tiered_rewards.sql',
        'migrations/20261020150000_affiliate_commission_usd.sql',
        'migrations/20261020160000_founding_affiliate_badge.sql',
        'migrations/20261020170000_affiliate_4tier.sql',
        'migrations/20261020180000_affiliate_cash_tiers.sql',
        'migrations/20261020200000_auto_trade_engine.sql',
        'migrations/20261020210000_vant_reserve_usd.sql',
        'migrations/20261020220000_admin_user_transactions.sql',
        'migrations/20261020230000_autotrade_key_subscription_gate.sql',
        'migrations/20261020240000_active_bots_asset_crypto20.sql',
        'migrations/20261020250000_autotrade_profit_split_70_30.sql',
        'migrations/20261020260000_active_bots_asset_pepe.sql',
      ]
    : []),
  'migrations/20261019130000_active_bots_asset_usdbrl.sql',
  'migrations/20261019140000_active_bots_asset_equities.sql',
];

const outDir = path.join(root, 'apply');
fs.mkdirSync(outDir, { recursive: true });

const parts = [
  '-- ============================================================================',
  INCLUDE_ADMIN
    ? '-- BlackVant · BUNDLE — Fasa 12 §1 (peranan & audit) + aset baharu'
    : '-- BlackVant · BUNDLE — aset baharu pada active_bots (USDBRLUSD, SPY, QQQ, NVDA)',
  '-- Dijana oleh supabase/tools/bundle.mjs — JANGAN edit fail ini secara manual.',
  `-- Dijana: ${new Date().toISOString()}`,
  `-- Kandungan: ${INCLUDE_ADMIN ? 'admin §1 + aset' : 'aset sahaja (guna --all untuk admin §1)'}`,
  '--',
  '-- Semua migrasi idempotent. Jalankan sekali di SQL Editor (peranan postgres).',
  '-- Backup dahulu. Jika mana-mana bahagian gagal, keseluruhan transaksi rollback.',
  '-- ============================================================================',
  '',
];

for (const rel of files) {
  const sql = fs.readFileSync(path.join(root, rel), 'utf8');
  parts.push(
    '-- ────────────────────────────────────────────────────────────────────────────',
    `-- SUMBER: ${rel}`,
    '-- ────────────────────────────────────────────────────────────────────────────',
    sql.trim(),
    '',
    '',
  );
}

const out = path.join(outDir, INCLUDE_ADMIN ? '20261019_full_bundle.sql' : '20261019_assets_bundle.sql');
fs.writeFileSync(out, parts.join('\n'));
console.log(`Bundle: ${out}`);
console.log(`Saiz: ${fs.statSync(out).size} bytes (${files.length} migrasi)`);
