CREATE OR REPLACE FUNCTION private.bt_arms_race_kill_progression()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_mode text;
  v_match_status text;
  v_stage integer;
  v_next_stage integer;
  v_next_weapon text;
  v_magazine integer;
  v_kill_delta integer;
  v_now timestamptz := clock_timestamp();
BEGIN
  v_kill_delta := NEW.kills - OLD.kills;
  IF v_kill_delta <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT m.mode, m.status
  INTO v_mode, v_match_status
  FROM public.black_tide_matches m
  WHERE m.id = NEW.match_id;

  IF v_mode NOT IN ('arms_race', 'arms-race') OR v_match_status <> 'active' THEN
    RETURN NEW;
  END IF;

  v_stage := greatest(1, coalesce((NEW.status_effects->>'arms_race_stage')::integer, 1));
  v_next_stage := least(20, v_stage + v_kill_delta);

  IF v_next_stage >= 20 THEN
    UPDATE public.black_tide_match_players
    SET status_effects = coalesce(status_effects, '{}'::jsonb) ||
      jsonb_build_object('arms_race_stage', 20, 'arms_race_winner', true)
    WHERE match_id = NEW.match_id AND user_id = NEW.user_id;

    UPDATE public.black_tide_matches
    SET status = 'finished',
        winner = NEW.user_id::text,
        finished_at = v_now,
        state = coalesce(state, '{}'::jsonb) || jsonb_build_object(
          'arms_race_winner_user_id', NEW.user_id,
          'arms_race_winning_stage', 20,
          'server_finalized', true
        )
    WHERE id = NEW.match_id
      AND status = 'active'
      AND NOT (coalesce(state, '{}'::jsonb) ? 'arms_race_winner_user_id');

    IF FOUND THEN
      INSERT INTO public.black_tide_leaderboard
        (user_id, player_id, display_name, cups, wins, kills, updated_at)
      VALUES
        (NEW.user_id, NEW.user_id::text, 'Operator', 50, 1, v_kill_delta, v_now)
      ON CONFLICT (user_id) DO UPDATE
        SET cups = public.black_tide_leaderboard.cups + 50,
            wins = public.black_tide_leaderboard.wins + 1,
            kills = public.black_tide_leaderboard.kills + v_kill_delta,
            updated_at = EXCLUDED.updated_at;
    END IF;
    RETURN NEW;
  END IF;

  v_next_weapon := 'BT-AR' || lpad(v_next_stage::text, 2, '0');
  SELECT magazine INTO v_magazine
  FROM public.black_tide_weapon_balance
  WHERE weapon_id = v_next_weapon AND enabled;

  IF v_magazine IS NULL THEN
    RAISE EXCEPTION 'arms_race_weapon_tier_not_configured:%', v_next_weapon;
  END IF;

  UPDATE public.black_tide_match_players
  SET weapon_id = v_next_weapon,
      ammo_in_mag = v_magazine,
      reserve_ammo = greatest(v_magazine * 3, v_magazine),
      reload_until = NULL,
      status_effects = coalesce(status_effects, '{}'::jsonb) ||
        jsonb_build_object('arms_race_stage', v_next_stage, 'arms_race_next_weapon', v_next_weapon)
  WHERE match_id = NEW.match_id AND user_id = NEW.user_id;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_arms_race_kill_progression() FROM PUBLIC, anon, authenticated;
