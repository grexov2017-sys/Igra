-- Guard match finalization with server-owned mode score limits.
-- Host finish requests are accepted only after the authoritative result is complete.
CREATE OR REPLACE FUNCTION private.bt_mode_winner(p_match_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  m public.black_tide_matches%rowtype;
  v_winner text;
  v_blue bigint;
  v_red bigint;
  v_top_kills integer;
BEGIN
  SELECT * INTO m FROM public.black_tide_matches WHERE id=p_match_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'match_not_found'; END IF;

  IF m.mode IN ('ffa','free_for_all') THEN
    SELECT user_id::text,kills INTO v_winner,v_top_kills
    FROM public.black_tide_match_players
    WHERE match_id=p_match_id
    ORDER BY kills DESC,deaths ASC,joined_at ASC
    LIMIT 1;
    IF v_winner IS NULL OR coalesce(v_top_kills,0)<30 THEN
      RAISE EXCEPTION 'match_not_complete:ffa_score_limit_not_reached';
    END IF;
    RETURN v_winner;
  ELSIF m.mode IN ('domination','capture') THEN
    v_blue:=coalesce((m.state->>'blue_control_points')::bigint,m.blue_score);
    v_red:=coalesce((m.state->>'red_control_points')::bigint,m.red_score);
    IF greatest(v_blue,v_red)<100 THEN
      RAISE EXCEPTION 'match_not_complete:capture_score_limit_not_reached';
    END IF;
  ELSIF m.mode='sniper_duel' THEN
    v_blue:=m.blue_score;
    v_red:=m.red_score;
    IF greatest(v_blue,v_red)<25 THEN
      RAISE EXCEPTION 'match_not_complete:sniper_score_limit_not_reached';
    END IF;
  ELSIF m.mode IN ('team_deathmatch','hardcore','tdm') THEN
    v_blue:=m.blue_score;
    v_red:=m.red_score;
    IF greatest(v_blue,v_red)<50 THEN
      RAISE EXCEPTION 'match_not_complete:team_score_limit_not_reached';
    END IF;
  ELSIF m.mode IN ('demolition','bomb','bomb_a','bomb_b','search_destroy') THEN
    v_blue:=coalesce((m.state->>'blue_rounds')::bigint,0);
    v_red:=coalesce((m.state->>'red_rounds')::bigint,0);
    IF greatest(v_blue,v_red)<5 THEN
      RAISE EXCEPTION 'match_not_complete:demolition_round_limit_not_reached';
    END IF;
  ELSIF m.mode IN ('arms_race','arms-race') THEN
    RAISE EXCEPTION 'match_mode_not_server_authoritative:arms_race_progress_missing';
  ELSE
    RAISE EXCEPTION 'unsupported_match_mode_for_server_finalization';
  END IF;

  IF v_blue>v_red THEN RETURN 'blue'; END IF;
  IF v_red>v_blue THEN RETURN 'red'; END IF;
  RETURN 'draw';
END;
$function$;

-- The shared finish handler writes zero-score rows for every FFA participant.
-- This trigger grants the individual winner's reward exactly once at the status transition.
CREATE OR REPLACE FUNCTION private.bt_award_ffa_winner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status='finished'
     AND OLD.status IS DISTINCT FROM NEW.status
     AND NEW.mode IN ('ffa','free_for_all')
     AND NEW.winner IS NOT NULL THEN
    UPDATE public.black_tide_leaderboard
    SET cups=cups+25,wins=wins+1,updated_at=clock_timestamp()
    WHERE user_id::text=NEW.winner;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_award_ffa_winner_after_finish ON public.black_tide_matches;
CREATE TRIGGER bt_award_ffa_winner_after_finish
AFTER UPDATE OF status ON public.black_tide_matches
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status='finished')
EXECUTE FUNCTION private.bt_award_ffa_winner();
