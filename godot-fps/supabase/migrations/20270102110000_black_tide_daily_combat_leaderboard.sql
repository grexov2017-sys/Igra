-- Daily combat leaders are derived only from server-confirmed elimination awards.
CREATE TABLE IF NOT EXISTS public.black_tide_daily_combat_leaderboard (
    day date NOT NULL,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    player_id text NOT NULL,
    display_name text NOT NULL DEFAULT 'Operator',
    kills integer NOT NULL DEFAULT 0 CHECK (kills >= 0),
    headshots integer NOT NULL DEFAULT 0 CHECK (headshots >= 0),
    assists integer NOT NULL DEFAULT 0 CHECK (assists >= 0),
    dominations integer NOT NULL DEFAULT 0 CHECK (dominations >= 0),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (day, user_id)
);

CREATE INDEX IF NOT EXISTS bt_daily_combat_kills_idx
    ON public.black_tide_daily_combat_leaderboard (day, kills DESC);
CREATE INDEX IF NOT EXISTS bt_daily_combat_headshots_idx
    ON public.black_tide_daily_combat_leaderboard (day, headshots DESC);
CREATE INDEX IF NOT EXISTS bt_daily_combat_assists_idx
    ON public.black_tide_daily_combat_leaderboard (day, assists DESC);
CREATE INDEX IF NOT EXISTS bt_daily_combat_dominations_idx
    ON public.black_tide_daily_combat_leaderboard (day, dominations DESC);

ALTER TABLE public.black_tide_daily_combat_leaderboard ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS black_tide_daily_combat_leaderboard_read
    ON public.black_tide_daily_combat_leaderboard;
CREATE POLICY black_tide_daily_combat_leaderboard_read
    ON public.black_tide_daily_combat_leaderboard
    FOR SELECT TO authenticated
    USING (true);
REVOKE ALL ON public.black_tide_daily_combat_leaderboard FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.black_tide_daily_combat_leaderboard TO authenticated;

CREATE OR REPLACE FUNCTION private.bt_daily_combat_award_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_assist_text text;
    v_assist_id uuid;
    v_headshot boolean := current_setting('black_tide.hitbox', true) = 'head';
    v_day date := timezone('utc', clock_timestamp())::date;
BEGIN
    INSERT INTO public.black_tide_daily_combat_leaderboard
        (day, user_id, player_id, display_name, kills, headshots, dominations, updated_at)
    VALUES
        (v_day, NEW.killer_id, NEW.killer_id::text, 'Operator', 1,
         CASE WHEN v_headshot THEN 1 ELSE 0 END,
         CASE WHEN NEW.domination THEN 1 ELSE 0 END, clock_timestamp())
    ON CONFLICT (day, user_id) DO UPDATE SET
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
        INSERT INTO public.black_tide_daily_combat_leaderboard
            (day, user_id, player_id, display_name, assists, updated_at)
        VALUES (v_day, v_assist_id, v_assist_id::text, 'Operator', 1, clock_timestamp())
        ON CONFLICT (day, user_id) DO UPDATE SET
            assists = public.black_tide_daily_combat_leaderboard.assists + 1,
            updated_at = EXCLUDED.updated_at;
    END LOOP;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_daily_combat_award_insert
    ON private.black_tide_elimination_awards;
CREATE TRIGGER bt_daily_combat_award_insert
    AFTER INSERT ON private.black_tide_elimination_awards
    FOR EACH ROW EXECUTE FUNCTION private.bt_daily_combat_award_insert();

CREATE OR REPLACE FUNCTION public.bt_host_event(p_match_id uuid, p_event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_response jsonb;
    v_victim_id uuid;
    v_award record;
    v_affected jsonb := '[]'::jsonb;
    v_item jsonb;
BEGIN
    PERFORM set_config('black_tide.event_source', 'host_event', true);
    PERFORM set_config('black_tide.hitbox', coalesce(p_event->>'hitbox', ''), true);
    v_response := private.bt_host_event(p_match_id, p_event);
    PERFORM set_config('black_tide.event_source', '', true);
    PERFORM set_config('black_tide.hitbox', '', true);

    IF v_response->>'kind' = 'hit' AND coalesce((v_response->>'killed')::boolean, false) THEN
        v_victim_id := nullif(v_response->>'target_id','')::uuid;
        SELECT a.assist_ids, a.domination INTO v_award
          FROM private.black_tide_elimination_awards a
         WHERE a.match_id = p_match_id AND a.victim_id = v_victim_id AND a.killer_id = auth.uid()
         ORDER BY a.created_at DESC LIMIT 1;
        IF FOUND THEN
            v_response := v_response || jsonb_build_object(
                'assist_ids', coalesce(v_award.assist_ids, '[]'::jsonb),
                'domination', coalesce(v_award.domination, false)
            );
        END IF;
    ELSIF v_response->>'kind' = 'grenade' AND v_response->>'stage' = 'detonated' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(v_response->'affected', '[]'::jsonb))
        LOOP
            IF coalesce((v_item->>'killed')::boolean, false) THEN
                v_victim_id := nullif(v_item->>'user_id','')::uuid;
                SELECT a.assist_ids, a.domination INTO v_award
                  FROM private.black_tide_elimination_awards a
                 WHERE a.match_id = p_match_id AND a.victim_id = v_victim_id AND a.killer_id = auth.uid()
                 ORDER BY a.created_at DESC LIMIT 1;
                IF FOUND THEN
                    v_item := v_item || jsonb_build_object(
                        'assist_ids', coalesce(v_award.assist_ids, '[]'::jsonb),
                        'domination', coalesce(v_award.domination, false)
                    );
                END IF;
            END IF;
            v_affected := v_affected || jsonb_build_array(v_item);
        END LOOP;
        v_response := jsonb_set(v_response, '{affected}', v_affected, true);
    END IF;
    RETURN v_response;
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_daily_combat_award_insert() FROM PUBLIC, anon, authenticated;
