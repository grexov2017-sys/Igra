CREATE OR REPLACE FUNCTION public.bt_join_match(p_room_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_match public.black_tide_matches%rowtype;
  v_blue integer;
  v_red integer;
  v_team text;
  v_spawns jsonb;
  v_spawn record;
  v_offset record;
  v_pos jsonb;
  v_spawn_found boolean:=false;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO v_match
  FROM public.black_tide_matches
  WHERE room_code=trim(p_room_code) AND status='waiting'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'room_unavailable'; END IF;
  IF EXISTS(SELECT 1 FROM public.black_tide_match_players WHERE match_id=v_match.id AND user_id=auth.uid()) THEN
    RETURN v_match.id;
  END IF;
  SELECT count(*) FILTER(WHERE team='blue'),count(*) FILTER(WHERE team='red')
  INTO v_blue,v_red
  FROM public.black_tide_match_players
  WHERE match_id=v_match.id;
  IF v_blue>=5 AND v_red>=5 THEN RAISE EXCEPTION 'room_full'; END IF;
  v_team:=CASE WHEN v_blue<=v_red AND v_blue<5 THEN 'blue' ELSE 'red' END;
  SELECT spawns INTO v_spawns
  FROM public.black_tide_map_geometry_manifest
  WHERE map_id=v_match.map_id;
  IF jsonb_typeof(v_spawns)<>'array' OR jsonb_array_length(v_spawns)=0 THEN
    RAISE EXCEPTION 'map_spawn_manifest_missing';
  END IF;
  FOR v_spawn IN
    SELECT value,ordinality
    FROM jsonb_array_elements(v_spawns) WITH ORDINALITY AS s(value,ordinality)
    ORDER BY CASE WHEN v_team='red' AND ordinality<=2 THEN 0 WHEN v_team='blue' AND ordinality>2 THEN 0 ELSE 1 END,ordinality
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
         AND private.bt_player_capsules_clear(v_match.id,auth.uid(),v_pos,v_pos,0.42,1.8) THEN
        v_spawn_found:=true;
        EXIT;
      END IF;
    END LOOP;
    EXIT WHEN v_spawn_found;
  END LOOP;
  IF NOT v_spawn_found THEN RAISE EXCEPTION 'no_safe_join_spawn'; END IF;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,position,position_initialized)
  VALUES(v_match.id,auth.uid(),v_team,v_pos,true);
  RETURN v_match.id;
END;
$function$;
REVOKE ALL ON FUNCTION public.bt_join_match(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bt_join_match(text) TO authenticated;
