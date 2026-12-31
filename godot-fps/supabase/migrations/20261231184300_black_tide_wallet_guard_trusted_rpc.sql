CREATE OR REPLACE FUNCTION private.bt_guard_wallet_progress()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_role text:=coalesce(current_setting('request.jwt.claim.role',true),'');
BEGIN
  IF v_role='service_role' OR (current_setting('black_tide.wallet_apply',true)='true' AND current_user IN ('postgres','supabase_admin')) THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL AND current_user IN ('postgres','supabase_admin') THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR NEW.user_id<>auth.uid() THEN
    RAISE EXCEPTION 'wallet_profile_owner_required' USING errcode='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    NEW.progress:=jsonb_set(jsonb_set(coalesce(NEW.progress,'{}'::jsonb),'{credits}','0'::jsonb,true),'{gold}','0'::jsonb,true);
  ELSE
    NEW.progress:=jsonb_set(
      jsonb_set(coalesce(NEW.progress,'{}'::jsonb),'{credits}',coalesce(OLD.progress->'credits','0'::jsonb),true),
      '{gold}',coalesce(OLD.progress->'gold','0'::jsonb),true
    );
    NEW.profile:=jsonb_set(
      jsonb_set(coalesce(NEW.profile,'{}'::jsonb),'{credits}',coalesce(OLD.profile->'credits','0'::jsonb),true),
      '{gold}',coalesce(OLD.profile->'gold','0'::jsonb),true
    );
  END IF;
  RETURN NEW;
END;
$function$
;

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
  perform pg_catalog.set_config('black_tide.wallet_apply','true',true);
  update public.black_tide_progress
    set progress=jsonb_set(jsonb_set(coalesce(progress,'{}'::jsonb),
      '{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),
      profile=jsonb_set(jsonb_set(coalesce(profile,'{}'::jsonb),
      '{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),
      updated_at=now()
    where user_id=p_user_id;
  perform pg_catalog.set_config('black_tide.wallet_apply','false',true);
  return jsonb_build_object('ok',true,'duplicate',false,'credits',v_credits,'gold',v_gold);
end;
$function$
;
