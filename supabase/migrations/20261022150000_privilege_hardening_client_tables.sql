-- ============================================================================
-- BlackVant · Had privileges klien pada jadual kewangan
-- Fail: supabase/migrations/20261022150000_privilege_hardening_client_tables.sql
--
-- Keadaan sebelum: `anon` dan `authenticated` mempunyai INSERT/UPDATE/DELETE
-- pada treasury, ledger, active_bots, payment_intents dan payments. RLS
-- menyekat operasi itu (tiada policy DML), tetapi grant yang luas menjadi
-- risiko jika policy ditambah/diubah kemudian.
--
-- Selepas: klien hanya boleh BACA baris sendiri (RLS) pada treasury, ledger
-- dan active_bots. Tiada akses langsung kepada payment_intents/payments.
-- Semua penulisan melalui RPC SECURITY DEFINER atau service_role worker.
--
-- Tidak mengubah: profiles (SELECT + UPDATE display_name), auto_trade_*
-- (SELECT own), service_role, atau mana-mana fungsi/RPC.
-- ============================================================================

begin;

-- Treasury: baca sendiri sahaja; tiada tulis langsung.
revoke insert, update, delete, truncate on public.treasury from anon, authenticated;
revoke select on public.treasury from anon;

-- Ledger: baca sendiri sahaja; tiada tulis langsung.
revoke insert, update, delete, truncate on public.ledger from anon, authenticated;
revoke select on public.ledger from anon;

-- Active bots: baca sendiri sahaja; bot_start/bot_stop menguruskan tulisan.
revoke insert, update, delete, truncate on public.active_bots from anon, authenticated;
revoke select on public.active_bots from anon;

-- Payment records: worker service_role sahaja.
revoke all on public.payment_intents from anon, authenticated;
revoke all on public.payments from anon, authenticated;

commit;

-- ============================================================================
-- SEMAKAN
-- ============================================================================
-- select
--   has_table_privilege('authenticated','public.treasury','select') as auth_read_treasury,
--   has_table_privilege('authenticated','public.treasury','insert') as auth_write_treasury,
--   has_table_privilege('anon','public.treasury','select') as anon_read_treasury,
--   has_table_privilege('authenticated','public.payment_intents','select') as auth_read_intents;
