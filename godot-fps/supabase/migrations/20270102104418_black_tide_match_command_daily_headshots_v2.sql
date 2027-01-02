CREATE OR REPLACE FUNCTION private.bt_daily_combat_award_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_assist_text text;
    v_assist_id uuid;
    v_headshot boolean := false;
    v_day date := timezone('utc', clock_timestamp())::date;
    v_player_id text;
    v_display_name text;
BEGIN
    SELECT coalesce(nullif(l.player_id, ''), NEW.killer_id::text),
           coalesce(nullif(btrim(l.display_name), ''), 'Operator')
      INTO v_player_id, v_display_name
      FROM public.black_tide_leaderboard AS l
     WHERE l.user_id = NEW.killer_id
     LIMIT 1;
    IF NOT FOUND THEN
        v_player_id := NEW.killer_id::text;
        v_display_name := 'Operator';
    END IF;

    INSERT INTO public.black_tide_daily_combat_leaderboard
        (day, user_id, player_id, display_name, kills, headshots, dominations, updated_at)
    VALUES
        (v_day, NEW.killer_id, v_player_id, v_display_name, 1,
         CASE WHEN v_headshot THEN 1 ELSE 0 END,
         CASE WHEN NEW.domination THEN 1 ELSE 0 END, clock_timestamp())
    ON CONFLICT (day, user_id) DO UPDATE SET
        player_id = EXCLUDED.player_id,
        display_name = EXCLUDED.display_name,
        kills = public.black_tide_daily_combat_leaderboard.kills + 1,
        headshots = public.black_tide_daily_combat_leaderboard.headshots + EXCLUDED.headshots,
        dominations = public.black_tide_daily_combat_leaderboard.dominations + EXCLUDED.dominations,
        updated_at = EXCLUDED.updated_at;

    FOR v_assist_text IN
        SELECT value FROM jsonb_array_elements_text(coalesce(NEW.assist_ids, '[]'::jsonb))
    LOOP
        BEGIN
            v_assist_id := v_assist_text::uuid;
        EXCEPTION WHEN invalid_text_representation THEN
            CONTINUE;
        END;
        IF v_assist_id IS NULL OR v_assist_id = NEW.killer_id THEN
            CONTINUE;
        END IF;

        SELECT coalesce(l.player_id, v_assist_id::text),
               coalesce(nullif(btrim(l.display_name), ''), 'Operator')
          INTO v_player_id, v_display_name
          FROM public.black_tide_leaderboard AS l
         WHERE l.user_id = v_assist_id
         LIMIT 1;
        IF NOT FOUND THEN
            v_player_id := v_assist_id::text;
            v_display_name := 'Operator';
        END IF;

        INSERT INTO public.black_tide_daily_combat_leaderboard
            (day, user_id, player_id, display_name, assists, updated_at)
        VALUES (v_day, v_assist_id, v_player_id, v_display_name, 1, clock_timestamp())
        ON CONFLICT (day, user_id) DO UPDATE SET
            player_id = EXCLUDED.player_id,
            display_name = EXCLUDED.display_name,
            assists = public.black_tide_daily_combat_leaderboard.assists + 1,
            updated_at = EXCLUDED.updated_at;
    END LOOP;
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.bt_match_command(p_match_id uuid, p_event_id uuid, p_client_seq bigint, p_event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_response jsonb;
    v_stored_response jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'authentication_required' USING errcode = '42501';
    END IF;

    v_response := private.bt_match_command(p_match_id, p_event_id, p_client_seq, p_event);
    IF v_response->>'kind' = 'hit'
       AND coalesce((v_response->>'killed')::boolean, false)
       AND v_response->>'hitbox' = 'head'
       AND NOT coalesce((v_response->>'duplicate')::boolean, false) THEN
        UPDATE public.black_tide_daily_combat_leaderboard
           SET headshots = headshots + 1,
               updated_at = clock_timestamp()
         WHERE day = timezone('utc', clock_timestamp())::date
           AND user_id = v_uid;
    END IF;

    SELECT c.response
      INTO v_stored_response
      FROM public.black_tide_match_commands AS c
     WHERE c.match_id = p_match_id
       AND c.user_id = v_uid
       AND c.event_id = p_event_id;

    RETURN coalesce(v_stored_response, v_response);
END;
$function$
;
