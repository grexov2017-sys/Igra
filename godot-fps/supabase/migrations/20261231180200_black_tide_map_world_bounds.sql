CREATE OR REPLACE FUNCTION private.bt_capsule_path_clear(p_map_id text,p_from jsonb,p_to jsonb,p_radius numeric DEFAULT 0.42,p_height numeric DEFAULT 1.8)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE v_cover jsonb; v_min jsonb; v_max jsonb; v_bound_x numeric; v_bound_z numeric;
BEGIN
  IF jsonb_typeof(p_from)<>'array' OR jsonb_array_length(p_from)<>3 OR jsonb_typeof(p_to)<>'array' OR jsonb_array_length(p_to)<>3 OR p_radius<=0 OR p_height<=p_radius*2 THEN
    RAISE EXCEPTION 'invalid_capsule_path';
  END IF;
  v_bound_x:=CASE WHEN p_map_id='shlyuz' THEN 1200 ELSE 110 END;
  v_bound_z:=CASE WHEN p_map_id='shlyuz' THEN 1050 ELSE 110 END;
  IF (p_from->>0)::numeric < -v_bound_x+p_radius OR (p_from->>0)::numeric > v_bound_x-p_radius
     OR (p_to->>0)::numeric < -v_bound_x+p_radius OR (p_to->>0)::numeric > v_bound_x-p_radius
     OR (p_from->>2)::numeric < -v_bound_z+p_radius OR (p_from->>2)::numeric > v_bound_z-p_radius
     OR (p_to->>2)::numeric < -v_bound_z+p_radius OR (p_to->>2)::numeric > v_bound_z-p_radius
     OR (p_from->>1)::numeric < -1 OR (p_to->>1)::numeric < -1
     OR (p_from->>1)::numeric > 80 OR (p_to->>1)::numeric > 80 THEN
    RETURN false;
  END IF;
  FOR v_cover IN SELECT c.value FROM public.black_tide_map_geometry_manifest m CROSS JOIN LATERAL jsonb_array_elements(m.covers) c(value) WHERE m.map_id=p_map_id AND coalesce((c.value->>'penetrable')::boolean,false)=false LOOP
    v_min:=jsonb_build_array((v_cover->'min'->>0)::numeric-p_radius,(v_cover->'min'->>1)::numeric-p_height,(v_cover->'min'->>2)::numeric-p_radius);
    v_max:=jsonb_build_array((v_cover->'max'->>0)::numeric+p_radius,(v_cover->'max'->>1)::numeric,(v_cover->'max'->>2)::numeric+p_radius);
    IF private.bt_segment_intersects_aabb(p_from,p_to,v_min,v_max) THEN RETURN false; END IF;
  END LOOP;
  RETURN EXISTS(SELECT 1 FROM public.black_tide_map_geometry_manifest WHERE map_id=p_map_id);
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_capsule_path_clear(text,jsonb,jsonb,numeric,numeric) FROM PUBLIC,anon,authenticated;
-- Preserve the event envelope kind while validating the actual grenade catalog ID.
