-- ============================================================================
-- BlackVant · K3: Alpha Vault tidak boleh ditukar kepada nilai sebenar
-- Fail: supabase/migrations/20261023120000_block_vault_to_reserve.sql
--
-- Masalah asal:
--   treasury_transfer() membenarkan (alpha_vault → vant_reserve) pada kadar
--   50 kredit = $1. Digabungkan dengan bot_stop(p_exit_price) yang menerima
--   harga daripada klien, mana-mana pengguna boleh mencetak kredit Alpha Vault
--   kemudian menukarnya menjadi USD (VANT Reserve).
--
-- Pembetulan:
--   1. Alpha Vault ialah dompet simulasi. Ia TIDAK mempunyai sebarang laluan
--      keluar: alpha_vault → vant_reserve DAN alpha_vault → core_node kedua-duanya
--      ditolak dengan `transfer_not_allowed` (errcode 42501 → HTTP 403).
--   2. Hanya VANT Reserve boleh menjadi sumber pindahan:
--        vant_reserve → core_node   (beli kredit AI, minimum $5)
--        vant_reserve → alpha_vault (beli kredit simulasi, minimum $10)
--      Ini satu hala: USD boleh masuk ke dompet kredit, tetapi kredit tidak
--      boleh kembali menjadi USD atau menjadi kredit AI.
--   3. Signature, return type dan kadar $1 = 50 kredit tidak berubah, jadi
--      klien lama tidak perlu diubah. `transfer_vault_to_reserve()` kekal
--      wujud dan kini memulangkan ralat yang dipetakan UI kepada
--      `transfer_not_allowed`.
-- ============================================================================

begin;

create or replace function public.treasury_transfer(p_from text, p_to text, p_amount numeric)
returns treasury
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user    uuid := auth.uid();
  v_row     public.treasury;
  v_usd     numeric(20, 2);
  v_credits integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  -- K3: Alpha Vault ialah dompet simulasi — tiada laluan keluar.
  -- Termasuk alpha_vault → vant_reserve dan alpha_vault → core_node.
  if p_from = 'alpha_vault' then
    raise exception 'transfer_not_allowed: Alpha Vault credits are non-transferable'
      using errcode = '42501',
            hint = 'Kredit Alpha Vault hanya untuk simulasi dan tidak boleh ditukar kepada USD atau kredit AI.';
  end if;

  -- Hanya VANT Reserve boleh menjadi sumber.
  if not (
    p_from = 'vant_reserve' and p_to in ('core_node', 'alpha_vault')
  ) then
    raise exception 'transfer_not_allowed' using errcode = '42501';
  end if;

  -- Input USD, maksimum 2 perpuluhan.
  if p_amount <> round(p_amount, 2) then
    raise exception 'invalid_amount: Amount must have at most 2 decimal places' using errcode = '22023';
  end if;

  if p_to = 'core_node' and p_amount < 5.00 then
    raise exception 'minimum_core_transfer: Minimum transfer to Core Node is 250 credits ($5.00)' using errcode = '22023';
  end if;

  if p_to = 'alpha_vault' and p_amount < 10.00 then
    raise exception 'minimum_vault_transfer: Minimum transfer to Alpha Vault is 500 credits ($10.00)' using errcode = '22023';
  end if;

  -- $1 = 50 kredit. Jumlah USD mesti menghasilkan kredit bulat.
  if (p_amount * 50) <> trunc(p_amount * 50) then
    raise exception 'invalid_amount: Amount must convert to whole credits (multiples of $0.02)' using errcode = '22023';
  end if;

  v_usd := p_amount;
  v_credits := (p_amount * 50)::integer;

  select * into v_row from public.treasury where user_id = v_user for update;
  if not found then
    raise exception 'treasury_not_found' using errcode = 'P0002';
  end if;

  if v_row.vant_reserve < v_usd then
    raise exception 'insufficient_funds' using errcode = '22000';
  end if;

  update public.treasury
    set vant_reserve = vant_reserve - v_usd,
        core_node = core_node
          + case when p_to = 'core_node' then v_credits else 0 end,
        alpha_vault = alpha_vault
          + case when p_to = 'alpha_vault' then v_credits else 0 end,
        updated_at = now()
    where user_id = v_user
    returning * into v_row;

  insert into public.ledger (user_id, wallet, amount, type, description)
  values
    (v_user, 'vant_reserve', -v_usd, 'transfer_out',
     'Transfer to ' || p_to || ' (' || v_credits || ' credits @ $1 = 50)'),
    (v_user, p_to, v_credits, 'transfer_in',
     'Transfer from vant_reserve (' || v_credits || ' credits)');

  return v_row;
end;
$function$;

revoke all on function public.treasury_transfer(text, text, numeric) from public;
revoke all on function public.treasury_transfer(text, text, numeric) from anon;
grant execute on function public.treasury_transfer(text, text, numeric) to authenticated, service_role;

comment on function public.treasury_transfer(text, text, numeric) is
  'Pindahan satu hala: hanya VANT Reserve (USD) boleh ke core_node/alpha_vault. Alpha Vault tidak boleh ditukar kepada USD.';

commit;
