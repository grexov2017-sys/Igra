CREATE OR REPLACE FUNCTION private.bt_wallet_apply(p_tx_id uuid, p_user_id uuid, p_kind text, p_delta_credits integer, p_delta_gold integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_progress jsonb;
  v_profile jsonb;
  v_credits bigint;
  v_gold bigint;
  v_inserted integer;
begin
  if p_tx_id is null or p_user_id is null or p_kind is null
     or (coalesce(p_delta_credits,0) = 0 and coalesce(p_delta_gold,0) = 0) then
    raise exception 'invalid_wallet_transaction';
  end if;
  if abs(coalesce(p_delta_credits,0)::bigint) > 1000000
     or abs(coalesce(p_delta_gold,0)::bigint) > 1000000 then
    raise exception 'wallet_delta_out_of_range';
  end if;

  insert into public.black_tide_transactions(tx_id,user_id,kind,delta_credits,delta_gold)
  values (p_tx_id,p_user_id,p_kind,coalesce(p_delta_credits,0),coalesce(p_delta_gold,0))
  on conflict (tx_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    if not exists (
      select 1 from public.black_tide_transactions t
      where t.tx_id=p_tx_id and t.user_id=p_user_id and t.kind=p_kind
        and t.delta_credits=coalesce(p_delta_credits,0)
        and t.delta_gold=coalesce(p_delta_gold,0)
    ) then raise exception 'transaction_id_reused_with_different_payload'; end if;
    select coalesce((progress->>'credits')::bigint,0),
           coalesce((progress->>'gold')::bigint,0)
      into v_credits,v_gold from public.black_tide_progress where user_id=p_user_id;
    return jsonb_build_object('ok',true,'duplicate',true,
      'credits',coalesce(v_credits,0),'gold',coalesce(v_gold,0));
  end if;

  select progress,profile into v_progress,v_profile
    from public.black_tide_progress where user_id=p_user_id for update;
  if not found then raise exception 'wallet_profile_not_found'; end if;
  v_credits := coalesce((v_progress->>'credits')::bigint,0) + coalesce(p_delta_credits,0);
  v_gold := coalesce((v_progress->>'gold')::bigint,0) + coalesce(p_delta_gold,0);
  if v_credits < 0 or v_gold < 0 then raise exception 'insufficient_funds'; end if;
  if v_credits > 2147483647 or v_gold > 2147483647 then raise exception 'wallet_balance_overflow'; end if;
  update public.black_tide_progress
    set progress=jsonb_set(jsonb_set(coalesce(progress,'{}'::jsonb),
      '{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),
      profile=jsonb_set(jsonb_set(coalesce(profile,'{}'::jsonb),
      '{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),
      updated_at=now()
    where user_id=p_user_id;
  return jsonb_build_object('ok',true,'duplicate',false,'credits',v_credits,'gold',v_gold);
end;
$function$
;


CREATE OR REPLACE FUNCTION private.bt_initialize_new_user_wallet()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.black_tide_progress(user_id,profile,progress)
  VALUES(NEW.id,
    jsonb_build_object('credits',1200,'gold',50),
    jsonb_build_object('credits',1200,'gold',50,'event_tokens',0,'xp',0,'battle_pass_level',1))
  ON CONFLICT(user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS bt_initialize_new_user_wallet ON auth.users;
CREATE TRIGGER bt_initialize_new_user_wallet
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION private.bt_initialize_new_user_wallet();
REVOKE ALL ON FUNCTION private.bt_initialize_new_user_wallet() FROM PUBLIC,anon,authenticated;
