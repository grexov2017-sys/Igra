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
  SET server_tick=greatest(server_tick,floor(extract(epoch from (v_now-tick_epoch))*tick_rate)::bigint),tick_worker_counter=tick_worker_counter+greatest(1,least(40,floor(extract(epoch from (v_now-coalesce(tick_worker_heartbeat_at,v_now-interval '50 milliseconds')))*tick_rate)::bigint)),tick_worker_heartbeat_at=v_now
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

CREATE OR REPLACE FUNCTION private.bt_tick_active_grenades(p_now timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  g record; target record; owner_team text;
  steps integer; step_no integer; age numeric; fuse numeric;
  x numeric; y numeric; z numeric; vx numeric; vy numeric; vz numeric;
  nx numeric; ny numeric; nz numeric; dist numeric; radius numeric; base_damage numeric;
  damage numeric; armor_hit numeric; health_hit numeric; killed boolean;
  affected jsonb; result jsonb; event_payload jsonb; effect_until timestamptz;
  detonated_count integer:=0;
BEGIN
  FOR g IN
    SELECT gs.*,mm.map_id,mm.server_tick
    FROM public.black_tide_grenade_states gs
    JOIN public.black_tide_matches mm ON mm.id=gs.match_id
    WHERE gs.status='flying' AND mm.status='active'
    ORDER BY gs.thrown_at
    FOR UPDATE OF gs SKIP LOCKED
  LOOP
    SELECT team INTO owner_team FROM public.black_tide_match_players WHERE match_id=g.match_id AND user_id=g.owner_user_id;
    IF owner_team IS NULL THEN
      UPDATE public.black_tide_grenade_states SET status='expired' WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
      CONTINUE;
    END IF;
    steps:=least(20,greatest(0,floor(extract(epoch from (p_now-g.last_simulated_at))*20)::integer));
    x:=(g.position->>0)::numeric; y:=(g.position->>1)::numeric; z:=(g.position->>2)::numeric;
    vx:=(g.velocity->>0)::numeric; vy:=(g.velocity->>1)::numeric; vz:=(g.velocity->>2)::numeric;
    FOR step_no IN 1..steps LOOP
      nx:=x+vx*0.05; ny:=y+vy*0.05-0.0225; nz:=z+vz*0.05;
      vy:=vy-0.9;
      IF ny<=0.12 THEN
        ny:=0.12; vy:=abs(vy)*0.42; vx:=vx*0.72; vz:=vz*0.72;
        IF abs(vy)<0.7 THEN vy:=0; vx:=vx*0.75; vz:=vz*0.75; END IF;
      ELSIF NOT private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array(nx,ny,nz)) THEN
        nx:=x; ny:=y; nz:=z; vx:=-vx*0.48; vy:=abs(vy)*0.35; vz:=-vz*0.48;
      END IF;
      x:=nx; y:=ny; z:=nz;
    END LOOP;
    UPDATE public.black_tide_grenade_states
      SET position=jsonb_build_array(x,y,z),velocity=jsonb_build_array(vx,vy,vz),last_simulated_at=g.last_simulated_at+(steps*interval '50 milliseconds')
      WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
    age:=greatest(0,extract(epoch from (p_now-g.thrown_at)));
    fuse:=CASE g.grenade_type WHEN 'V40' THEN 1.2 WHEN 'Flashbang' THEN 2.5 WHEN 'C4' THEN 1e9 WHEN 'Claymore' THEN 1e9 ELSE 3.0 END;
    IF age<fuse THEN CONTINUE; END IF;
    affected:='[]'::jsonb;
    IF g.grenade_type IN ('M67-T','V40','Thermite') THEN
      radius:=CASE WHEN g.grenade_type='Thermite' THEN 5.0 ELSE 7.0 END;
      base_damage:=CASE WHEN g.grenade_type='Thermite' THEN 24.0 ELSE 30.0 END;
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 FOR UPDATE LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=radius AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          damage:=base_damage*greatest(0,1-dist/radius);
          armor_hit:=least(target.armor,damage*0.65);
          health_hit:=damage*0.35+greatest(0,damage*0.65-armor_hit);
          killed:=target.health-health_hit<=0;
          UPDATE public.black_tide_match_players SET armor=greatest(0,armor-armor_hit),health=greatest(0,health-health_hit),deaths=deaths+CASE WHEN killed THEN 1 ELSE 0 END WHERE match_id=g.match_id AND user_id=target.user_id;
          IF killed THEN
            UPDATE public.black_tide_match_players SET kills=kills+1 WHERE match_id=g.match_id AND user_id=g.owner_user_id;
            UPDATE public.black_tide_matches SET blue_score=blue_score+CASE WHEN owner_team='blue' THEN 1 ELSE 0 END,red_score=red_score+CASE WHEN owner_team='red' THEN 1 ELSE 0 END WHERE id=g.match_id;
          END IF;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'damage',health_hit,'armor_damage',armor_hit,'killed',killed));
        END IF;
      END LOOP;
    ELSIF g.grenade_type='Flashbang' THEN
      effect_until:=p_now+interval '2500 milliseconds';
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=12 AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          UPDATE public.black_tide_match_players SET status_effects=coalesce(status_effects,'{}'::jsonb)||jsonb_build_object('flash_blind_until',extract(epoch from effect_until)) WHERE match_id=g.match_id AND user_id=target.user_id;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'effect','flash','until',extract(epoch from effect_until)));
        END IF;
      END LOOP;
    ELSIF g.grenade_type IN ('Cryo','Tear Gas') THEN
      effect_until:=p_now+interval '6 seconds';
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=5 AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          UPDATE public.black_tide_match_players SET status_effects=coalesce(status_effects,'{}'::jsonb)||CASE WHEN g.grenade_type='Cryo' THEN jsonb_build_object('cryo_slow_until',extract(epoch from effect_until)) ELSE jsonb_build_object('gas_exposure_until',extract(epoch from effect_until)) END WHERE match_id=g.match_id AND user_id=target.user_id;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'effect',lower(g.grenade_type),'until',extract(epoch from effect_until)));
        END IF;
      END LOOP;
    END IF;
    UPDATE public.black_tide_grenade_states SET status='detonated',position=jsonb_build_array(x,y,z),detonated_at=p_now WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
    result:=jsonb_build_object('ok',true,'kind','grenade','stage','detonated','id',g.grenade_id,'grenade_type',g.grenade_type,'position',jsonb_build_array(x,y,z),'affected',affected,'server_tick',g.server_tick,'attacker_team',owner_team);
    event_payload:=jsonb_build_object('kind','grenade','stage','detonated','id',g.grenade_id,'grenade_type',g.grenade_type,'player_id',g.owner_user_id);
    UPDATE public.black_tide_matches SET state=state||jsonb_build_object('last_grenade',result) WHERE id=g.match_id;
    PERFORM realtime.send(jsonb_build_object('kind','server_result','event',event_payload,'result',result),'server_result','bt_room_'||g.match_id::text,true);
    detonated_count:=detonated_count+1;
  END LOOP;
  RETURN detonated_count;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_tick_active_grenades(timestamptz) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.bt_player_capsules_clear(p_match_id uuid,p_user_id uuid,p_from jsonb,p_to jsonb,p_radius numeric DEFAULT 0.42,p_height numeric DEFAULT 1.8)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_player record;
  x0 numeric; z0 numeric; x1 numeric; z1 numeric;
  dx numeric; dz numeric; denom numeric; t numeric;
  closest_x numeric; closest_z numeric; horizontal_sq numeric;
  path_min_y numeric; path_max_y numeric;
BEGIN
  IF jsonb_typeof(p_from)<>'array' OR jsonb_array_length(p_from)<>3 OR jsonb_typeof(p_to)<>'array' OR jsonb_array_length(p_to)<>3 OR p_radius<=0 OR p_height<=p_radius*2 THEN
    RAISE EXCEPTION 'invalid_player_capsule_path';
  END IF;
  x0:=(p_from->>0)::numeric; z0:=(p_from->>2)::numeric;
  x1:=(p_to->>0)::numeric; z1:=(p_to->>2)::numeric;
  dx:=x1-x0; dz:=z1-z0; denom:=dx*dx+dz*dz;
  path_min_y:=least((p_from->>1)::numeric,(p_to->>1)::numeric);
  path_max_y:=greatest((p_from->>1)::numeric,(p_to->>1)::numeric)+p_height;
  FOR v_player IN SELECT user_id,position FROM public.black_tide_match_players WHERE match_id=p_match_id AND user_id<>p_user_id AND health>0 LOOP
    IF path_min_y < (v_player.position->>1)::numeric+p_height AND path_max_y > (v_player.position->>1)::numeric THEN
      IF denom<0.000001 THEN
        t:=0;
      ELSE
        t:=greatest(0,least(1,(((v_player.position->>0)::numeric-x0)*dx+((v_player.position->>2)::numeric-z0)*dz)/denom));
      END IF;
      closest_x:=x0+t*dx; closest_z:=z0+t*dz;
      horizontal_sq:=power((v_player.position->>0)::numeric-closest_x,2)+power((v_player.position->>2)::numeric-closest_z,2);
      IF horizontal_sq < power(p_radius*2,2) THEN RETURN false; END IF;
    END IF;
  END LOOP;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_player_capsules_clear(uuid,uuid,jsonb,jsonb,numeric,numeric) FROM PUBLIC,anon,authenticated;
