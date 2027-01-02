-- Keep host-authoritative elimination awards in the repository migration history.
-- The live database already applied this version; this file makes clean deploys reproducible.
CREATE OR REPLACE FUNCTION private.bt_capture_host_event_damage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_attacker_id uuid := auth.uid();
    v_attacker_team text;
    v_mode text;
    v_damage numeric;
    v_kill_count integer := 0;
    v_assist_ids jsonb := '[]'::jsonb;
BEGIN
    IF current_setting('black_tide.event_source', true) IS DISTINCT FROM 'host_event' THEN
        RETURN NEW;
    END IF;
    IF v_attacker_id IS NULL OR v_attacker_id = NEW.user_id OR NEW.health >= OLD.health THEN
        RETURN NEW;
    END IF;
    SELECT m.mode, p.team INTO v_mode, v_attacker_team
      FROM public.black_tide_matches m
      JOIN public.black_tide_match_players p ON p.match_id = m.id AND p.user_id = v_attacker_id
     WHERE m.id = NEW.match_id AND m.status = 'active';
    IF NOT FOUND THEN RETURN NEW; END IF;
    IF v_mode NOT IN ('free_for_all','arms_race') AND v_attacker_team = NEW.team THEN
        RETURN NEW;
    END IF;
    v_damage := greatest(0, OLD.health - NEW.health) + greatest(0, OLD.armor - NEW.armor);
    IF v_damage <= 0 THEN RETURN NEW; END IF;
    INSERT INTO private.black_tide_damage_contributions(match_id, victim_id, attacker_id, damage, last_hit_at)
    VALUES (NEW.match_id, NEW.user_id, v_attacker_id, v_damage, clock_timestamp())
    ON CONFLICT (match_id, victim_id, attacker_id)
    DO UPDATE SET damage = private.black_tide_damage_contributions.damage + EXCLUDED.damage,
                  last_hit_at = EXCLUDED.last_hit_at;
    IF OLD.health > 0 AND NEW.health <= 0 THEN
        INSERT INTO private.black_tide_player_rivalries(match_id, attacker_id, victim_id, kill_count, updated_at)
        VALUES (NEW.match_id, v_attacker_id, NEW.user_id, 1, clock_timestamp())
        ON CONFLICT (match_id, attacker_id, victim_id)
        DO UPDATE SET kill_count = private.black_tide_player_rivalries.kill_count + 1,
                      updated_at = EXCLUDED.updated_at
        RETURNING kill_count INTO v_kill_count;
        SELECT coalesce(jsonb_agg(c.attacker_id::text ORDER BY c.damage DESC), '[]'::jsonb)
          INTO v_assist_ids
          FROM private.black_tide_damage_contributions c
         WHERE c.match_id = NEW.match_id
           AND c.victim_id = NEW.user_id
           AND c.attacker_id <> v_attacker_id
           AND c.damage >= 15
           AND c.last_hit_at >= clock_timestamp() - interval '15 seconds';
        INSERT INTO private.black_tide_elimination_awards(match_id, victim_id, killer_id, assist_ids, domination, created_at)
        VALUES (NEW.match_id, NEW.user_id, v_attacker_id, v_assist_ids, v_kill_count >= 3, clock_timestamp());
        DELETE FROM private.black_tide_damage_contributions
         WHERE match_id = NEW.match_id AND victim_id = NEW.user_id;
    END IF;
    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_capture_host_event_damage() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS bt_capture_host_event_damage ON public.black_tide_match_players;
CREATE TRIGGER bt_capture_host_event_damage
AFTER UPDATE OF health ON public.black_tide_match_players
FOR EACH ROW
WHEN (NEW.health < OLD.health)
EXECUTE FUNCTION private.bt_capture_host_event_damage();

CREATE OR REPLACE FUNCTION public.bt_host_event(p_match_id uuid, p_event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_response jsonb;
    v_victim_id uuid;
    v_award record;
    v_affected jsonb := '[]'::jsonb;
    v_item jsonb;
BEGIN
    PERFORM set_config('black_tide.event_source', 'host_event', true);
    v_response := private.bt_host_event(p_match_id, p_event);
    PERFORM set_config('black_tide.event_source', '', true);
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

REVOKE ALL ON FUNCTION public.bt_host_event(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bt_host_event(uuid, jsonb) TO authenticated;
