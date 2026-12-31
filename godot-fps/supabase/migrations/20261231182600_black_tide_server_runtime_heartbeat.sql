CREATE TABLE IF NOT EXISTS public.black_tide_server_runtime (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  tick_calls bigint NOT NULL DEFAULT 0,
  heartbeat_at timestamptz,
  tick_rate integer NOT NULL DEFAULT 20,
  active_matches integer NOT NULL DEFAULT 0,
  last_grenades_detonated integer NOT NULL DEFAULT 0
);
REVOKE ALL ON TABLE public.black_tide_server_runtime FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.black_tide_server_runtime TO service_role;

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
  IF coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' THEN
    RAISE EXCEPTION 'server_role_required' USING errcode='42501';
  END IF;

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
