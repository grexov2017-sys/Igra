CREATE OR REPLACE FUNCTION public.bt_server_tick_all()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_now timestamptz:=clock_timestamp();
  v_count integer:=0;
  v_max_tick bigint:=0;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' THEN
    RAISE EXCEPTION 'server_role_required' USING errcode='42501';
  END IF;
  UPDATE public.black_tide_matches
  SET server_tick=greatest(server_tick,floor(extract(epoch from (v_now-tick_epoch))*tick_rate)::bigint)
  WHERE status='active';
  GET DIAGNOSTICS v_count=ROW_COUNT;
  SELECT coalesce(max(server_tick),0) INTO v_max_tick FROM public.black_tide_matches WHERE status='active';
  RETURN jsonb_build_object('ok',true,'server_time',v_now,'tick_rate',20,'active_matches_touched',v_count,'max_server_tick',v_max_tick);
END;
$function$;
REVOKE ALL ON FUNCTION public.bt_server_tick_all() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_server_tick_all() TO service_role;
