CREATE OR REPLACE FUNCTION private.bt_demolition_stamp_state()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_now timestamptz:=clock_timestamp(); v_fuse double precision;
BEGIN
  IF NEW.state ? 'bomb_plant' AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_plant') OR NEW.state->'bomb_plant' IS DISTINCT FROM OLD.state->'bomb_plant') THEN
    NEW.state:=jsonb_set(NEW.state,'{bomb_plant,server_planted_at}',to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state:=jsonb_set(NEW.state,'{bomb_plant,server_fuse_expires_at}',to_jsonb(extract(epoch FROM (v_now+interval '40 seconds'))),true);
  END IF;
  IF NEW.state ? 'bomb_defuse' AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_defuse') OR NEW.state->'bomb_defuse' IS DISTINCT FROM OLD.state->'bomb_defuse') THEN
    IF NOT (NEW.state ? 'bomb_plant') THEN RAISE EXCEPTION 'demolition_bomb_not_planted'; END IF;
    v_fuse:=(NEW.state->'bomb_plant'->>'server_fuse_expires_at')::double precision;
    IF extract(epoch FROM v_now)>=v_fuse THEN RAISE EXCEPTION 'demolition_bomb_fuse_elapsed'; END IF;
    NEW.state:=jsonb_set(NEW.state,'{bomb_defuse,server_defuse_started_at}',to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state:=jsonb_set(NEW.state,'{bomb_defuse,server_defuse_completes_at}',to_jsonb(extract(epoch FROM (v_now+interval '5 seconds'))),true);
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION private.bt_demolition_initialize_round()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_now timestamptz:=clock_timestamp();
BEGIN
  IF NEW.status='active' AND OLD.status='waiting'
     AND NEW.mode IN ('demolition','bomb','bomb_a','bomb_b','search_destroy') THEN
    NEW.state:=coalesce(NEW.state,'{}'::jsonb)||jsonb_build_object(
      'blue_rounds',0,'red_rounds',0,'demolition_round',1,
      'demolition_round_started_at',extract(epoch FROM v_now),
      'demolition_round_deadline_at',extract(epoch FROM (v_now+interval '90 seconds'))
    );
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION private.bt_demolition_tick_rounds()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_match record; v_now timestamptz:=clock_timestamp(); v_fuse double precision; v_reason text;
  v_defuse_complete double precision; v_winner text; v_blue_rounds integer; v_red_rounds integer; v_round integer;
  v_player record; v_spawns jsonb; v_spawn record; v_offset record;
  v_pos jsonb; v_spawn_found boolean; v_magazine integer;
BEGIN
  IF NEW.heartbeat_at IS NOT DISTINCT FROM OLD.heartbeat_at THEN RETURN NEW; END IF;
  FOR v_match IN
    SELECT id,state,map_id FROM public.black_tide_matches
    WHERE status='active' AND mode IN ('demolition','bomb','bomb_a','bomb_b','search_destroy') AND (state ? 'bomb_plant' OR state ? 'demolition_round_deadline_at')
    ORDER BY id FOR UPDATE SKIP LOCKED
  LOOP
    v_winner:=NULL;
    v_reason:=NULL;
    IF v_match.state ? 'bomb_plant' THEN
      v_fuse:=(v_match.state->'bomb_plant'->>'server_fuse_expires_at')::double precision;
      v_defuse_complete:=CASE WHEN v_match.state ? 'bomb_defuse' THEN (v_match.state->'bomb_defuse'->>'server_defuse_completes_at')::double precision ELSE NULL END;
      IF v_defuse_complete IS NOT NULL AND v_defuse_complete<=v_fuse AND extract(epoch FROM v_now)>=v_defuse_complete THEN
        v_winner:='blue'; v_reason:='bomb_defused';
      ELSIF extract(epoch FROM v_now)>=v_fuse THEN
        v_winner:='red'; v_reason:='bomb_exploded';
      END IF;
    ELSE
      v_fuse:=(v_match.state->>'demolition_round_deadline_at')::double precision;
      IF v_fuse IS NOT NULL AND extract(epoch FROM v_now)>=v_fuse THEN
        v_winner:='blue'; v_reason:='plant_timeout';
      END IF;
    END IF;
    IF v_winner IS NULL THEN CONTINUE; END IF;
    v_blue_rounds:=coalesce((v_match.state->>'blue_rounds')::integer,0)+CASE WHEN v_winner='blue' THEN 1 ELSE 0 END;
    v_red_rounds:=coalesce((v_match.state->>'red_rounds')::integer,0)+CASE WHEN v_winner='red' THEN 1 ELSE 0 END;
    v_round:=coalesce((v_match.state->>'demolition_round')::integer,0)+1;
    IF greatest(v_blue_rounds,v_red_rounds)>=5 THEN
      UPDATE public.black_tide_matches SET status='finished',winner=v_winner,finished_at=v_now,blue_score=v_blue_rounds,red_score=v_red_rounds,
        state=(state-'bomb_plant'-'bomb_defuse'-'demolition_round_started_at'-'demolition_round_deadline_at')||jsonb_build_object('blue_rounds',v_blue_rounds,'red_rounds',v_red_rounds,'demolition_round',v_round,
          'last_round',jsonb_build_object('winner',v_winner,'reason',v_reason,'resolved_at',extract(epoch FROM v_now)),'server_finalized',true)
      WHERE id=v_match.id AND status='active';
      IF FOUND THEN
        INSERT INTO public.black_tide_leaderboard(user_id,player_id,display_name,cups,wins,kills,updated_at)
        SELECT p.user_id,p.user_id::text,'Operator',CASE WHEN p.team=v_winner THEN 25 ELSE 0 END,CASE WHEN p.team=v_winner THEN 1 ELSE 0 END,p.kills,v_now
        FROM public.black_tide_match_players p WHERE p.match_id=v_match.id
        ON CONFLICT(user_id) DO UPDATE SET cups=public.black_tide_leaderboard.cups+EXCLUDED.cups,wins=public.black_tide_leaderboard.wins+EXCLUDED.wins,kills=public.black_tide_leaderboard.kills+EXCLUDED.kills,updated_at=EXCLUDED.updated_at;
      END IF;
    ELSE
      UPDATE public.black_tide_matches SET blue_score=v_blue_rounds,red_score=v_red_rounds,
        state=(state-'bomb_plant'-'bomb_defuse')||jsonb_build_object('blue_rounds',v_blue_rounds,'red_rounds',v_red_rounds,'demolition_round',v_round,'demolition_round_started_at',extract(epoch FROM v_now),'demolition_round_deadline_at',extract(epoch FROM (v_now+interval '90 seconds')),
          'last_round',jsonb_build_object('winner',v_winner,'reason',CASE WHEN v_winner='blue' THEN 'bomb_defused' ELSE 'bomb_exploded' END,'resolved_at',extract(epoch FROM v_now)))
      WHERE id=v_match.id AND status='active';
      SELECT spawns INTO v_spawns FROM public.black_tide_map_geometry_manifest WHERE map_id=v_match.map_id;
      IF jsonb_typeof(v_spawns)<>'array' OR jsonb_array_length(v_spawns)=0 THEN
        RAISE EXCEPTION 'demolition_round_spawn_manifest_missing:%',v_match.map_id;
      END IF;

      UPDATE public.black_tide_match_players
      SET position='[10000,0,10000]'::jsonb,position_initialized=false
      WHERE match_id=v_match.id;

      FOR v_player IN
        SELECT user_id,team,weapon_id FROM public.black_tide_match_players
        WHERE match_id=v_match.id ORDER BY CASE WHEN team='red' THEN 0 ELSE 1 END,user_id
      LOOP
        v_spawn_found:=false;
        FOR v_spawn IN
          SELECT value,ordinality FROM jsonb_array_elements(v_spawns) WITH ORDINALITY AS s(value,ordinality)
          ORDER BY CASE WHEN v_player.team='red' AND ordinality<=2 THEN 0
                        WHEN v_player.team='blue' AND ordinality>2 THEN 0 ELSE 1 END,ordinality
        LOOP
          FOR v_offset IN
            SELECT dx,dz FROM (VALUES
              (0.0,0.0),(1.2,0.0),(-1.2,0.0),(0.0,1.2),(0.0,-1.2),
              (1.2,1.2),(-1.2,1.2),(1.2,-1.2),(-1.2,-1.2),
              (2.4,0.0),(-2.4,0.0),(0.0,2.4),(0.0,-2.4)
            ) AS offsets(dx,dz)
          LOOP
            v_pos:=jsonb_build_array((v_spawn.value->>0)::numeric+v_offset.dx,2.0,(v_spawn.value->>2)::numeric+v_offset.dz);
            IF private.bt_capsule_path_clear(v_match.map_id,v_pos,v_pos,0.42,1.8)
               AND private.bt_player_capsules_clear(v_match.id,v_player.user_id,v_pos,v_pos,0.42,1.8) THEN
              v_spawn_found:=true;
              EXIT;
            END IF;
          END LOOP;
          EXIT WHEN v_spawn_found;
        END LOOP;
        IF NOT v_spawn_found THEN RAISE EXCEPTION 'demolition_round_no_safe_spawn:%',v_player.user_id; END IF;
        SELECT magazine INTO v_magazine FROM public.black_tide_weapon_balance
        WHERE weapon_id=v_player.weapon_id AND enabled;
        IF v_magazine IS NULL THEN RAISE EXCEPTION 'demolition_round_weapon_balance_missing:%',v_player.weapon_id; END IF;
        UPDATE public.black_tide_match_players
        SET position=v_pos,position_initialized=true,health=100,armor=100,
            ammo_in_mag=v_magazine,reserve_ammo=v_magazine*3,reload_until=NULL,
            last_event_at=v_now,last_shot_at=NULL,last_hit_at=NULL,last_shot_tick=0,
            last_shot_origin=NULL,last_shot_direction=NULL,status_effects='{}'::jsonb,animation='idle'
        WHERE match_id=v_match.id AND user_id=v_player.user_id;
      END LOOP;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$
;
