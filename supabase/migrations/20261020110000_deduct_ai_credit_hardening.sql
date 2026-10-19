-- ============================================================================
-- BlackVant · AI Credit Enforcement (hardening)
-- Fail: supabase/migrations/20261020110000_deduct_ai_credit_hardening.sql
--
-- Fungsi ini adalah SATU-SATUNYA tempat kredit AI dipotong. Frontend/Worker
-- tidak boleh menolak baki sendiri. Ia:
--   1. memerlukan auth.uid() (JWT authenticated),
--   2. mengunci baris treasury (FOR UPDATE),
--   3. menolak baki <= 0 dengan 'insufficient_credits',
--   4. menolak tepat 1 kredit Core Node,
--   5. menulis ledger 'ai_chat' dalam transaksi yang sama.
--
-- Selamat dijalankan berulang.
-- ============================================================================

begin;

create or replace function public.deduct_ai_credit()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select core_node into v_balance
  from public.treasury
  where user_id = v_user
  for update;

  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if v_balance <= 0 then
    raise exception 'insufficient_credits' using errcode = '22000';
  end if;

  update public.treasury
     set core_node = core_node - 1,
         updated_at = now()
   where user_id = v_user
   returning core_node into v_balance;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values (v_user, 'core_node', -1, 'ai_chat', 'AI chat message');

  return v_balance;
end $$;

revoke all on function public.deduct_ai_credit() from public, anon;
grant execute on function public.deduct_ai_credit() to authenticated;

comment on function public.deduct_ai_credit() is
  'Potong 1 kredit Core Node untuk satu mesej AI. Atomik, authenticated sahaja.';

commit;
