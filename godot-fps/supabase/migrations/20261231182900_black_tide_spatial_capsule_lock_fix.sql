CREATE OR REPLACE FUNCTION private.bt_lock_capsule_path_cells(p_match_id uuid, p_from jsonb, p_to jsonb, p_radius numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_min_x integer;
  v_max_x integer;
  v_min_z integer;
  v_max_z integer;
  v_cell_x integer;
  v_cell_z integer;
BEGIN
  IF p_match_id IS NULL OR jsonb_typeof(p_from)<>'array' OR jsonb_typeof(p_to)<>'array'
    OR jsonb_array_length(p_from)<3 OR jsonb_array_length(p_to)<3
    OR p_radius<=0 OR p_radius>2 THEN
    RAISE EXCEPTION 'invalid_capsule_path_lock';
  END IF;
  v_min_x:=pg_catalog.floor(LEAST((p_from->>0)::numeric,(p_to->>0)::numeric)-p_radius)::integer;
  v_max_x:=pg_catalog.floor(GREATEST((p_from->>0)::numeric,(p_to->>0)::numeric)+p_radius)::integer;
  v_min_z:=pg_catalog.floor(LEAST((p_from->>2)::numeric,(p_to->>2)::numeric)-p_radius)::integer;
  v_max_z:=pg_catalog.floor(GREATEST((p_from->>2)::numeric,(p_to->>2)::numeric)+p_radius)::integer;
  FOR v_cell_x IN v_min_x..v_max_x LOOP
    FOR v_cell_z IN v_min_z..v_max_z LOOP
      PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(p_match_id::text||':'||v_cell_x::text||':'||v_cell_z::text,0)
      );
    END LOOP;
  END LOOP;
END;
$function$
;
REVOKE ALL ON FUNCTION private.bt_lock_capsule_path_cells(uuid,jsonb,jsonb,numeric) FROM PUBLIC,anon,authenticated;
