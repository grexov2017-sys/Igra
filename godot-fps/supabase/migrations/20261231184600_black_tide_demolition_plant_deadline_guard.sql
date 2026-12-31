CREATE OR REPLACE FUNCTION private.bt_demolition_stamp_state()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz:=clock_timestamp();
  v_fuse double precision;
  v_deadline double precision;
BEGIN
  IF NEW.state ? 'bomb_plant'
     AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_plant')
          OR NEW.state->'bomb_plant' IS DISTINCT FROM OLD.state->'bomb_plant') THEN
    v_deadline:=(coalesce(OLD.state,'{}'::jsonb)->>'demolition_round_deadline_at')::double precision;
    IF v_deadline IS NOT NULL AND extract(epoch FROM v_now)>=v_deadline THEN
      RAISE EXCEPTION 'demolition_plant_deadline_elapsed';
    END IF;
    NEW.state:=jsonb_set(NEW.state,'{bomb_plant,server_planted_at}',to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state:=jsonb_set(NEW.state,'{bomb_plant,server_fuse_expires_at}',to_jsonb(extract(epoch FROM (v_now+interval '40 seconds'))),true);
  END IF;
  IF NEW.state ? 'bomb_defuse'
     AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_defuse')
          OR NEW.state->'bomb_defuse' IS DISTINCT FROM OLD.state->'bomb_defuse') THEN
    IF NOT (NEW.state ? 'bomb_plant') THEN RAISE EXCEPTION 'demolition_bomb_not_planted'; END IF;
    v_fuse:=(NEW.state->'bomb_plant'->>'server_fuse_expires_at')::double precision;
    IF extract(epoch FROM v_now)>=v_fuse THEN RAISE EXCEPTION 'demolition_bomb_fuse_elapsed'; END IF;
    NEW.state:=jsonb_set(NEW.state,'{bomb_defuse,server_defuse_started_at}',to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state:=jsonb_set(NEW.state,'{bomb_defuse,server_defuse_completes_at}',to_jsonb(extract(epoch FROM (v_now+interval '5 seconds'))),true);
  END IF;
  RETURN NEW;
END;
$function$;
