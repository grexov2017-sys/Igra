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
    v_duplicate boolean := false;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'authentication_required' USING errcode = '42501';
    END IF;

    PERFORM 1
      FROM public.black_tide_match_players
     WHERE match_id = p_match_id AND user_id = v_uid
     FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'match_membership_required' USING errcode = '42501';
    END IF;
    SELECT EXISTS (
        SELECT 1 FROM public.black_tide_match_commands
         WHERE match_id = p_match_id AND user_id = v_uid AND event_id = p_event_id
    ) INTO v_duplicate;

    v_response := private.bt_match_command(p_match_id, p_event_id, p_client_seq, p_event);
    IF NOT v_duplicate
       AND v_response->>'kind' = 'hit'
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
