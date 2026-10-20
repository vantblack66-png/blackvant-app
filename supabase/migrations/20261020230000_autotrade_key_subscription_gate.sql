-- ============================================================================
-- BlackVant · Fasa 13b — Gate langganan untuk simpan API Key Binance
-- Fail: supabase/migrations/20261020230000_autotrade_key_subscription_gate.sql
--
-- Perubahan:
--   save_binance_api_key(...) kini menolak pengguna yang tiada langganan
--   auto-trade aktif (has_auto_trade_access = true DAN
--   subscription_expires_at > now()).
--
-- Mengapa di DB, bukan hanya di Worker:
--   Worker sudah menyemak status sebelum memanggil Binance/encrypt, tetapi RPC
--   ini service_role sahaja dan boleh dipanggil terus. Semakan di DB memastikan
--   tiada key boleh disimpan untuk akaun yang langganannya luput, walaupun
--   worker mempunyai bug atau dipanggil dengan service role.
--
-- Nota:
--   • revoke_binance_api_key() TIDAK digate — pengguna yang langganannya luput
--     masih boleh memadam kunci mereka.
--   • get_binance_api_key() kekal service_role sahaja; charge signal sudah
--     menyemak langganan sebelum menggunakan kunci.
--   • Selamat dijalankan berulang (create or replace).
-- ============================================================================

begin;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'has_auto_trade_access'
  ) then
    raise exception 'auto_trade_engine_missing'
      using hint = 'Apply 20261020200000_auto_trade_engine.sql dahulu.';
  end if;
end $$;

create or replace function public.save_binance_api_key(
  p_user_id     uuid,
  p_ciphertext  text,
  p_iv          text,
  p_key_version integer,
  p_key_hint    text,
  p_fingerprint text,
  p_permissions jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role       text := public.request_role();
  v_has_access boolean;
  v_expires    timestamptz;
begin
  if v_role is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'invalid_user_id' using errcode = '22023';
  end if;

  select
    coalesce(p.has_auto_trade_access, false),
    p.subscription_expires_at
  into v_has_access, v_expires
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  -- Langganan mesti aktif pada masa simpan, bukan hanya pernah membeli.
  if not v_has_access or v_expires is null or v_expires <= now() then
    raise exception 'auto_trade_access_required'
      using errcode = '42501',
            hint = 'Langganan auto-trade $19/bulan diperlukan untuk menyambung API Key.';
  end if;

  insert into public.binance_api_keys (
    user_id, ciphertext, iv, key_version, key_hint,
    api_key_fingerprint, permissions, created_at, updated_at, revoked_at
  ) values (
    p_user_id, p_ciphertext, p_iv, coalesce(p_key_version, 1), p_key_hint,
    p_fingerprint, coalesce(p_permissions, '{}'::jsonb), now(), now(), null
  )
  on conflict (user_id) do update
     set ciphertext = excluded.ciphertext,
         iv = excluded.iv,
         key_version = excluded.key_version,
         key_hint = excluded.key_hint,
         api_key_fingerprint = excluded.api_key_fingerprint,
         permissions = excluded.permissions,
         updated_at = now(),
         revoked_at = null;

  insert into public.auto_trade_security_log (user_id, action, fingerprint, metadata)
  values (p_user_id, 'key_saved', p_fingerprint, jsonb_build_object('key_version', coalesce(p_key_version, 1)));

  return true;
end $$;

revoke all on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb)
  to service_role;

comment on function public.save_binance_api_key(uuid, text, text, integer, text, text, jsonb) is
  'Service role sahaja: simpan ciphertext API Key Binance untuk pengguna dengan langganan aktif.';

commit;

-- ============================================================================
-- SEMAKAN SELEPAS APPLY
-- ============================================================================
-- select has_function_privilege('authenticated',
--   'public.save_binance_api_key(uuid,text,text,integer,text,text,jsonb)', 'execute');
-- -- mesti false
-- select has_function_privilege('service_role',
--   'public.save_binance_api_key(uuid,text,text,integer,text,text,jsonb)', 'execute');
-- -- mesti true
