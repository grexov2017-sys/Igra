CREATE OR REPLACE FUNCTION private.bt_wallet_apply(p_tx_id uuid, p_user_id uuid, p_kind text, p_delta_credits integer, p_delta_gold integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_progress jsonb;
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

  select progress into v_progress
    from public.black_tide_progress where user_id=p_user_id for update;
  if not found then raise exception 'wallet_profile_not_found'; end if;
  v_credits := coalesce((v_progress->>'credits')::bigint,0) + coalesce(p_delta_credits,0);
  v_gold := coalesce((v_progress->>'gold')::bigint,0) + coalesce(p_delta_gold,0);
  if v_credits < 0 or v_gold < 0 then raise exception 'insufficient_funds'; end if;
  if v_credits > 2147483647 or v_gold > 2147483647 then raise exception 'wallet_balance_overflow'; end if;
  update public.black_tide_progress
    set progress=jsonb_set(jsonb_set(coalesce(progress,'{}'::jsonb),
      '{credits}',to_jsonb(v_credits),true),'{gold}',to_jsonb(v_gold),true),
      updated_at=now()
    where user_id=p_user_id;
  return jsonb_build_object('ok',true,'duplicate',false,'credits',v_credits,'gold',v_gold);
end;
$function$

;
CREATE OR REPLACE FUNCTION private.bt_iap_apply_verified(p_user_id uuid, p_platform text, p_purchase_id text, p_product_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_gold integer;
  v_inserted integer;
  v_receipt_id uuid;
  v_existing public.black_tide_store_receipts%rowtype;
  v_wallet jsonb;
BEGIN
  IF p_user_id IS NULL OR p_platform NOT IN ('RuStore','Google Play','AppGallery','Huawei AppGallery','Galaxy Store','Samsung Galaxy Store') OR length(coalesce(p_purchase_id,''))<8 OR p_product_id NOT IN ('gold_100','gold_550','gold_1200','gold_3000') THEN
    RAISE EXCEPTION 'invalid_verified_purchase';
  END IF;
  v_gold:=CASE p_product_id WHEN 'gold_100' THEN 100 WHEN 'gold_550' THEN 550 WHEN 'gold_1200' THEN 1200 WHEN 'gold_3000' THEN 3000 ELSE 0 END;
  INSERT INTO public.black_tide_store_receipts(user_id,platform,purchase_id,product_id,gold_amount)
  VALUES(p_user_id,p_platform,p_purchase_id,p_product_id,v_gold)
  ON CONFLICT(platform,purchase_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted=ROW_COUNT;
  IF v_inserted=0 THEN
    SELECT * INTO v_existing FROM public.black_tide_store_receipts WHERE platform=p_platform AND purchase_id=p_purchase_id;
    IF v_existing.user_id<>p_user_id OR v_existing.product_id<>p_product_id OR v_existing.gold_amount<>v_gold THEN
      RAISE EXCEPTION 'purchase_receipt_already_claimed_or_mismatched';
    END IF;
    SELECT jsonb_build_object('ok',true,'duplicate',true,'credits',coalesce((progress->>'credits')::bigint,0),'gold',coalesce((progress->>'gold')::bigint,0))
      INTO v_wallet FROM public.black_tide_progress WHERE user_id=p_user_id;
    RETURN coalesce(v_wallet,'{}'::jsonb)||jsonb_build_object('receipt_id',v_existing.id);
  END IF;
  v_wallet:=private.bt_wallet_apply(gen_random_uuid(),p_user_id,'verified_iap',0,v_gold);
  UPDATE public.black_tide_store_receipts SET verified_at=clock_timestamp() WHERE platform=p_platform AND purchase_id=p_purchase_id RETURNING id INTO v_receipt_id;
  RETURN v_wallet||jsonb_build_object('receipt_id',v_receipt_id,'product_id',p_product_id,'gold_added',v_gold);
END;
$function$

;
CREATE OR REPLACE FUNCTION public.bt_server_tick_all()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz:=clock_timestamp();
  v_match record;
  v_elapsed_ticks integer;
  v_gas_players integer:=0;
  v_matches_touched integer:=0;
  v_max_tick bigint:=0;
  v_grenades integer:=0;
BEGIN

  FOR v_match IN
    SELECT id,tick_rate,tick_epoch,tick_worker_heartbeat_at
    FROM public.black_tide_matches
    WHERE status='active'
    ORDER BY id
    FOR UPDATE SKIP LOCKED
  LOOP
    v_elapsed_ticks:=greatest(1,least(40,
      floor(extract(epoch from (v_now-coalesce(v_match.tick_worker_heartbeat_at,v_now-interval '50 milliseconds')))*v_match.tick_rate)::integer
    ));

    UPDATE public.black_tide_matches
    SET server_tick=greatest(server_tick,floor(extract(epoch from (v_now-tick_epoch))*tick_rate)::bigint),
        tick_worker_counter=tick_worker_counter+v_elapsed_ticks,
        tick_worker_heartbeat_at=v_now
    WHERE id=v_match.id;

    UPDATE public.black_tide_match_players p
    SET health=greatest(0,p.health-(0.1*v_elapsed_ticks)),
        deaths=p.deaths+CASE WHEN p.health<=0.1*v_elapsed_ticks THEN 1 ELSE 0 END
    WHERE p.match_id=v_match.id
      AND p.health>0
      AND coalesce((p.status_effects->>'gas_exposure_until')::numeric,0)>extract(epoch from v_now);
    GET DIAGNOSTICS v_elapsed_ticks=ROW_COUNT;
    v_gas_players:=v_gas_players+v_elapsed_ticks;
    v_matches_touched:=v_matches_touched+1;
  END LOOP;

  v_grenades:=private.bt_tick_active_grenades(v_now);
  INSERT INTO public.black_tide_server_runtime(id,tick_calls,heartbeat_at,tick_rate,active_matches,last_grenades_detonated)
  VALUES(true,1,v_now,20,v_matches_touched,v_grenades)
  ON CONFLICT(id) DO UPDATE
    SET tick_calls=public.black_tide_server_runtime.tick_calls+1,
        heartbeat_at=EXCLUDED.heartbeat_at,
        tick_rate=20,
        active_matches=EXCLUDED.active_matches,
        last_grenades_detonated=EXCLUDED.last_grenades_detonated;
  SELECT coalesce(max(server_tick),0) INTO v_max_tick
  FROM public.black_tide_matches WHERE status='active';

  RETURN jsonb_build_object(
    'ok',true,
    'server_time',v_now,
    'tick_rate',20,
    'active_matches_touched',v_matches_touched,
    'gas_players_damaged',v_gas_players,
    'grenades_detonated',v_grenades,
    'max_server_tick',v_max_tick
  );
END;
$function$

;
REVOKE ALL ON FUNCTION public.bt_server_tick_all() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_server_tick_all() TO service_role;
REVOKE ALL ON FUNCTION private.bt_wallet_apply(uuid,uuid,text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.bt_wallet_apply(uuid,uuid,text,integer,integer) TO service_role;
REVOKE ALL ON FUNCTION private.bt_iap_apply_verified(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.bt_iap_apply_verified(uuid,text,text,text) TO service_role;
