ALTER TABLE public.black_tide_matches ADD COLUMN IF NOT EXISTS tick_worker_counter bigint NOT NULL DEFAULT 0;
ALTER TABLE public.black_tide_matches ADD COLUMN IF NOT EXISTS tick_worker_heartbeat_at timestamptz;
CREATE OR REPLACE FUNCTION public.bt_server_tick_all()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_now timestamptz:=clock_timestamp();
  v_count integer:=0;
  v_max_tick bigint:=0;
  v_grenades integer:=0;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' THEN
    RAISE EXCEPTION 'server_role_required' USING errcode='42501';
  END IF;
  UPDATE public.black_tide_matches
  SET server_tick=greatest(server_tick,floor(extract(epoch from (v_now-tick_epoch))*tick_rate)::bigint),tick_worker_counter=tick_worker_counter+1,tick_worker_heartbeat_at=v_now
  WHERE status='active';
  UPDATE public.black_tide_match_players p
  SET health=greatest(0,p.health-0.1),deaths=p.deaths+CASE WHEN p.health<=0.1 THEN 1 ELSE 0 END
  WHERE p.health>0 AND EXISTS(SELECT 1 FROM public.black_tide_matches m WHERE m.id=p.match_id AND m.status='active')
    AND coalesce((p.status_effects->>'gas_exposure_until')::numeric,0)>extract(epoch from v_now);
  GET DIAGNOSTICS v_count=ROW_COUNT;
  v_grenades:=private.bt_tick_active_grenades(v_now);
  SELECT coalesce(max(server_tick),0) INTO v_max_tick FROM public.black_tide_matches WHERE status='active';
  RETURN jsonb_build_object('ok',true,'server_time',v_now,'tick_rate',20,'active_matches_touched',v_count,'grenades_detonated',v_grenades,'max_server_tick',v_max_tick);
END;
$function$;
REVOKE ALL ON FUNCTION public.bt_server_tick_all() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_server_tick_all() TO service_role;

CREATE OR REPLACE FUNCTION public.bt_match_snapshot(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid(); v_match public.black_tide_matches%rowtype; v_player public.black_tide_match_players%rowtype; v_last_seq bigint; v_players jsonb;
begin
 if v_uid is null then raise exception 'authentication_required' using errcode='42501'; end if;
 select * into v_match from public.black_tide_matches where id=p_match_id for share;
 if not found or not exists(select 1 from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid) then raise exception 'match_membership_required' using errcode='42501'; end if;
 select * into v_player from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid;
 select coalesce(max(client_seq),0) into v_last_seq from public.black_tide_match_commands where match_id=p_match_id and user_id=v_uid;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',p.user_id,'team',p.team,'position',p.position,'rotation',p.rotation,'health',p.health,'armor',p.armor,'weapon_id',p.weapon_id,'animation',p.animation,'ammo_in_mag',p.ammo_in_mag,'reserve_ammo',p.reserve_ammo,'reload_until',p.reload_until,'kills',p.kills,'deaths',p.deaths,'status_effects',p.status_effects) order by p.joined_at),'[]'::jsonb) into v_players from public.black_tide_match_players p where p.match_id=p_match_id;
 return jsonb_build_object('ok',true,'match_id',p_match_id,'status',v_match.status,'map_id',v_match.map_id,'mode',v_match.mode,'state',v_match.state,'blue_score',v_match.blue_score,'red_score',v_match.red_score,'winner',v_match.winner,'server_tick',v_match.server_tick,'tick_rate',v_match.tick_rate,'tick_worker_counter',v_match.tick_worker_counter,'tick_worker_heartbeat_at',v_match.tick_worker_heartbeat_at,'server_time',clock_timestamp(),'last_client_seq',v_last_seq,'self',jsonb_build_object('user_id',v_uid,'position',v_player.position,'rotation',v_player.rotation,'health',v_player.health,'armor',v_player.armor,'weapon_id',v_player.weapon_id,'ammo_in_mag',v_player.ammo_in_mag,'reserve_ammo',v_player.reserve_ammo,'reload_until',v_player.reload_until,'status_effects',v_player.status_effects),'players',v_players);
end;$function$;

revoke all on function public.bt_match_snapshot(uuid) from public,anon;
grant execute on function public.bt_match_snapshot(uuid) to authenticated;
revoke all on function public.bt_match_command(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.bt_match_command(uuid,uuid,bigint,jsonb) to authenticated;
