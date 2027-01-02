-- Server-authoritative assists and domination for confirmed hit and grenade eliminations.
-- Damage contributions are written only by the trusted match-command transaction.
CREATE TABLE IF NOT EXISTS private.black_tide_damage_contributions (
    match_id uuid NOT NULL,
    victim_id uuid NOT NULL,
    attacker_id uuid NOT NULL,
    damage numeric NOT NULL DEFAULT 0 CHECK (damage >= 0),
    last_hit_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (match_id, victim_id, attacker_id),
    CHECK (victim_id <> attacker_id)
);

CREATE TABLE IF NOT EXISTS private.black_tide_player_rivalries (
    match_id uuid NOT NULL,
    attacker_id uuid NOT NULL,
    victim_id uuid NOT NULL,
    kill_count integer NOT NULL DEFAULT 0 CHECK (kill_count >= 0),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (match_id, attacker_id, victim_id),
    CHECK (attacker_id <> victim_id)
);

CREATE TABLE IF NOT EXISTS private.black_tide_elimination_awards (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id uuid NOT NULL,
    victim_id uuid NOT NULL,
    killer_id uuid NOT NULL,
    assist_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
    domination boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS black_tide_elimination_awards_lookup
    ON private.black_tide_elimination_awards (match_id, victim_id, killer_id, created_at DESC);

ALTER TABLE private.black_tide_damage_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.black_tide_player_rivalries ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.black_tide_elimination_awards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.black_tide_damage_contributions,
    private.black_tide_player_rivalries,
    private.black_tide_elimination_awards FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.bt_capture_combat_contribution()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_attacker_id uuid;
    v_damage numeric;
    v_assist_ids jsonb := '[]'::jsonb;
    v_kill_count integer := 0;
    v_domination boolean := false;
BEGIN
    IF NEW.health >= OLD.health OR OLD.health <= 0 THEN
        RETURN NEW;
    END IF;

    -- The current trusted command is inserted before the server applies health damage.
    SELECT c.user_id
      INTO v_attacker_id
      FROM public.black_tide_match_commands AS c
     WHERE c.match_id = NEW.match_id
       AND c.user_id <> NEW.user_id
       AND c.payload->>'kind' IN ('hit', 'grenade')
       AND c.created_at >= clock_timestamp() - interval '30 seconds'
     ORDER BY c.created_at DESC, c.client_seq DESC
     LIMIT 1;

    IF v_attacker_id IS NULL THEN
        RETURN NEW;
    END IF;

    v_damage := greatest(0, OLD.health - NEW.health);
    IF v_damage > 0 THEN
        INSERT INTO private.black_tide_damage_contributions
            (match_id, victim_id, attacker_id, damage, last_hit_at)
        VALUES
            (NEW.match_id, NEW.user_id, v_attacker_id, v_damage, clock_timestamp())
        ON CONFLICT (match_id, victim_id, attacker_id)
        DO UPDATE SET
            damage = private.black_tide_damage_contributions.damage + EXCLUDED.damage,
            last_hit_at = EXCLUDED.last_hit_at;
    END IF;

    IF NEW.health > 0 THEN
        RETURN NEW;
    END IF;

    INSERT INTO private.black_tide_player_rivalries
        (match_id, attacker_id, victim_id, kill_count, updated_at)
    VALUES
        (NEW.match_id, v_attacker_id, NEW.user_id, 1, clock_timestamp())
    ON CONFLICT (match_id, attacker_id, victim_id)
    DO UPDATE SET
        kill_count = private.black_tide_player_rivalries.kill_count + 1,
        updated_at = EXCLUDED.updated_at
    RETURNING kill_count INTO v_kill_count;

    v_domination := v_kill_count >= 3;

    SELECT coalesce(jsonb_agg(c.attacker_id::text ORDER BY c.damage DESC, c.attacker_id), '[]'::jsonb)
      INTO v_assist_ids
      FROM private.black_tide_damage_contributions AS c
     WHERE c.match_id = NEW.match_id
       AND c.victim_id = NEW.user_id
       AND c.attacker_id <> v_attacker_id
       AND c.damage >= 15
       AND c.last_hit_at >= clock_timestamp() - interval '15 seconds';

    INSERT INTO private.black_tide_elimination_awards
        (match_id, victim_id, killer_id, assist_ids, domination)
    VALUES
        (NEW.match_id, NEW.user_id, v_attacker_id, v_assist_ids, v_domination);

    DELETE FROM private.black_tide_damage_contributions
     WHERE match_id = NEW.match_id AND victim_id = NEW.user_id;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_capture_combat_contribution
    ON public.black_tide_match_players;
CREATE TRIGGER bt_capture_combat_contribution
AFTER UPDATE OF health ON public.black_tide_match_players
FOR EACH ROW
WHEN (OLD.health > NEW.health)
EXECUTE FUNCTION private.bt_capture_combat_contribution();

CREATE OR REPLACE FUNCTION private.bt_enrich_match_command_response()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_award private.black_tide_elimination_awards%ROWTYPE;
    v_item jsonb;
    v_enriched jsonb := '[]'::jsonb;
BEGIN
    IF NEW.response IS NULL OR jsonb_typeof(NEW.response) <> 'object' THEN
        RETURN NEW;
    END IF;

    IF NEW.response->>'kind' = 'hit'
       AND coalesce((NEW.response->>'killed')::boolean, false)
       AND NEW.response ? 'target_id' THEN
        SELECT a.* INTO v_award
          FROM private.black_tide_elimination_awards AS a
         WHERE a.match_id = NEW.match_id
           AND a.victim_id = (NEW.response->>'target_id')::uuid
           AND a.killer_id = NEW.user_id
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT 1;

        IF FOUND THEN
            NEW.response := NEW.response || jsonb_build_object(
                'assist_ids', v_award.assist_ids,
                'domination', v_award.domination
            );
        END IF;
    ELSIF NEW.response->>'kind' = 'grenade'
          AND jsonb_typeof(NEW.response->'affected') = 'array' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(NEW.response->'affected')
        LOOP
            IF coalesce((v_item->>'killed')::boolean, false)
               AND v_item ? 'user_id' THEN
                SELECT a.* INTO v_award
                  FROM private.black_tide_elimination_awards AS a
                 WHERE a.match_id = NEW.match_id
                   AND a.victim_id = (v_item->>'user_id')::uuid
                   AND a.killer_id = NEW.user_id
                 ORDER BY a.created_at DESC, a.id DESC
                 LIMIT 1;

                IF FOUND THEN
                    v_item := v_item || jsonb_build_object(
                        'assist_ids', v_award.assist_ids,
                        'domination', v_award.domination
                    );
                END IF;
            END IF;
            v_enriched := v_enriched || jsonb_build_array(v_item);
        END LOOP;
        NEW.response := jsonb_set(NEW.response, '{affected}', v_enriched, true);
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_capture_combat_contribution() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.bt_enrich_match_command_response() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS bt_enrich_match_command_response
    ON public.black_tide_match_commands;
CREATE TRIGGER bt_enrich_match_command_response
BEFORE UPDATE OF response ON public.black_tide_match_commands
FOR EACH ROW
EXECUTE FUNCTION private.bt_enrich_match_command_response();

-- Return the trigger-enriched, transactionally stored response to the authenticated caller.
CREATE OR REPLACE FUNCTION public.bt_match_command(
    p_match_id uuid,
    p_event_id uuid,
    p_client_seq bigint,
    p_event jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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

    SELECT c.response
      INTO v_stored_response
      FROM public.black_tide_match_commands AS c
     WHERE c.match_id = p_match_id
       AND c.user_id = v_uid
       AND c.event_id = p_event_id;

    RETURN coalesce(v_stored_response, v_response);
END;
$function$;

REVOKE ALL ON FUNCTION public.bt_match_command(uuid, uuid, bigint, jsonb)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bt_match_command(uuid, uuid, bigint, jsonb)
    TO authenticated;
