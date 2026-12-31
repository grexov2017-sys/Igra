CREATE OR REPLACE FUNCTION private.bt_demolition_stamp_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_fuse double precision;
BEGIN
  IF NEW.state ? 'bomb_plant'
     AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_plant')
          OR NEW.state->'bomb_plant' IS DISTINCT FROM OLD.state->'bomb_plant') THEN
    NEW.state := jsonb_set(NEW.state,'{bomb_plant,server_planted_at}',
      to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state := jsonb_set(NEW.state,'{bomb_plant,server_fuse_expires_at}',
      to_jsonb(extract(epoch FROM (v_now + interval '40 seconds'))),true);
  END IF;

  IF NEW.state ? 'bomb_defuse'
     AND (NOT (coalesce(OLD.state,'{}'::jsonb) ? 'bomb_defuse')
          OR NEW.state->'bomb_defuse' IS DISTINCT FROM OLD.state->'bomb_defuse') THEN
    IF NOT (NEW.state ? 'bomb_plant') THEN
      RAISE EXCEPTION 'demolition_bomb_not_planted';
    END IF;
    v_fuse := (NEW.state->'bomb_plant'->>'server_fuse_expires_at')::double precision;
    IF extract(epoch FROM v_now) >= v_fuse THEN
      RAISE EXCEPTION 'demolition_bomb_fuse_elapsed';
    END IF;
    NEW.state := jsonb_set(NEW.state,'{bomb_defuse,server_defuse_started_at}',
      to_jsonb(extract(epoch FROM v_now)),true);
    NEW.state := jsonb_set(NEW.state,'{bomb_defuse,server_defuse_completes_at}',
      to_jsonb(extract(epoch FROM (v_now + interval '5 seconds'))),true);
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_demolition_stamp_state ON public.black_tide_matches;
CREATE TRIGGER bt_demolition_stamp_state
BEFORE UPDATE OF state ON public.black_tide_matches
FOR EACH ROW EXECUTE FUNCTION private.bt_demolition_stamp_state();

CREATE OR REPLACE FUNCTION private.bt_demolition_tick_rounds()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_match record;
  v_now timestamptz := clock_timestamp();
  v_fuse double precision;
  v_defuse_complete double precision;
  v_winner text;
  v_blue_rounds integer;
  v_red_rounds integer;
  v_round integer;
BEGIN
  IF NEW.heartbeat_at IS NOT DISTINCT FROM OLD.heartbeat_at THEN RETURN NEW; END IF;

  FOR v_match IN
    SELECT id,state,map_id
    FROM public.black_tide_matches
    WHERE status='active'
      AND mode IN ('demolition','bomb','bomb_a','bomb_b','search_destroy')
      AND state ? 'bomb_plant'
    ORDER BY id
    FOR UPDATE SKIP LOCKED
  LOOP
    v_fuse := (v_match.state->'bomb_plant'->>'server_fuse_expires_at')::double precision;
    v_defuse_complete := CASE
      WHEN v_match.state ? 'bomb_defuse'
      THEN (v_match.state->'bomb_defuse'->>'server_defuse_completes_at')::double precision
      ELSE NULL
    END;
    v_winner := NULL;
    IF v_defuse_complete IS NOT NULL AND v_defuse_complete <= v_fuse
       AND extract(epoch FROM v_now) >= v_defuse_complete THEN
      v_winner := 'blue';
    ELSIF extract(epoch FROM v_now) >= v_fuse THEN
      v_winner := 'red';
    END IF;
    IF v_winner IS NULL THEN CONTINUE; END IF;

    v_blue_rounds := coalesce((v_match.state->>'blue_rounds')::integer,0)
      + CASE WHEN v_winner='blue' THEN 1 ELSE 0 END;
    v_red_rounds := coalesce((v_match.state->>'red_rounds')::integer,0)
      + CASE WHEN v_winner='red' THEN 1 ELSE 0 END;
    v_round := coalesce((v_match.state->>'demolition_round')::integer,0)+1;

    IF greatest(v_blue_rounds,v_red_rounds) >= 5 THEN
      UPDATE public.black_tide_matches
      SET status='finished',winner=v_winner,finished_at=v_now,
          blue_score=v_blue_rounds,red_score=v_red_rounds,
          state=(state-'bomb_plant'-'bomb_defuse')||jsonb_build_object(
            'blue_rounds',v_blue_rounds,'red_rounds',v_red_rounds,
            'demolition_round',v_round,
            'last_round',jsonb_build_object('winner',v_winner,
              'reason',CASE WHEN v_winner='blue' THEN 'bomb_defused' ELSE 'bomb_exploded' END,
              'resolved_at',extract(epoch FROM v_now)),
            'server_finalized',true)
      WHERE id=v_match.id AND status='active';
      IF FOUND THEN
        INSERT INTO public.black_tide_leaderboard(user_id,player_id,display_name,cups,wins,kills,updated_at)
        SELECT p.user_id,p.user_id::text,'Operator',
          CASE WHEN p.team=v_winner THEN 25 ELSE 0 END,
          CASE WHEN p.team=v_winner THEN 1 ELSE 0 END,
          p.kills,v_now
        FROM public.black_tide_match_players p WHERE p.match_id=v_match.id
        ON CONFLICT(user_id) DO UPDATE SET
          cups=public.black_tide_leaderboard.cups+EXCLUDED.cups,
          wins=public.black_tide_leaderboard.wins+EXCLUDED.wins,
          kills=public.black_tide_leaderboard.kills+EXCLUDED.kills,
          updated_at=EXCLUDED.updated_at;
      END IF;
    ELSE
      UPDATE public.black_tide_matches
      SET blue_score=v_blue_rounds,red_score=v_red_rounds,
          state=(state-'bomb_plant'-'bomb_defuse')||jsonb_build_object(
            'blue_rounds',v_blue_rounds,'red_rounds',v_red_rounds,
            'demolition_round',v_round,
            'last_round',jsonb_build_object('winner',v_winner,
              'reason',CASE WHEN v_winner='blue' THEN 'bomb_defused' ELSE 'bomb_exploded' END,
              'resolved_at',extract(epoch FROM v_now)))
      WHERE id=v_match.id AND status='active';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_demolition_tick_rounds ON public.black_tide_server_runtime;
CREATE TRIGGER bt_demolition_tick_rounds
AFTER UPDATE OF heartbeat_at ON public.black_tide_server_runtime
FOR EACH ROW EXECUTE FUNCTION private.bt_demolition_tick_rounds();

REVOKE ALL ON FUNCTION private.bt_demolition_stamp_state() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.bt_demolition_tick_rounds() FROM PUBLIC,anon,authenticated;
