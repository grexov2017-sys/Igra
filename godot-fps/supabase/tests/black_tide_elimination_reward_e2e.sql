-- Run with a Supabase SQL connection as postgres.
-- All fixture writes are rolled back; no production player data is changed.
BEGIN;

DO $$
DECLARE
    v_users uuid[] := ARRAY[
        gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
        gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()
    ];
    v_match uuid := gen_random_uuid();
    v_first_kill_event_id uuid;
    v_attacker uuid := v_users[1];
    v_assistant uuid := v_users[2];
    v_victim uuid := v_users[3];
    v_response jsonb;
    v_reward jsonb;
    v_award_count integer;
    v_assists jsonb;
    v_domination boolean;
    v_daily_kills integer;
    v_daily_headshots integer;
    v_daily_dominations integer;
    v_daily_assists integer;
    v_assist_damage numeric;
    v_index integer;
    v_player uuid;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    SELECT u, 'authenticated', 'authenticated',
           'black-tide-e2e-' || replace(u::text, '-', '') || '@example.invalid',
           '', clock_timestamp(), '{"provider":"email","providers":["email"]}'::jsonb,
           '{}'::jsonb, clock_timestamp(), clock_timestamp()
      FROM unnest(v_users) AS u;

    INSERT INTO public.black_tide_matches (id, room_code, host_user_id, status, map_id, mode)
    VALUES (v_match, 'E2E-' || left(replace(v_match::text, '-', ''), 8), v_attacker, 'waiting', 'shlyuz', 'team_deathmatch');

    FOR v_index IN 1..10 LOOP
        v_player := v_users[v_index];
        INSERT INTO public.black_tide_match_players (match_id, user_id, team, position, rotation, position_initialized)
        VALUES (
            v_match, v_player,
            CASE WHEN v_index IN (1, 2, 4, 5, 6) THEN 'blue' ELSE 'red' END,
            CASE WHEN v_index = 1 THEN '[0,0,0]'::jsonb
                 WHEN v_index = 2 THEN '[2,0,0]'::jsonb
                 WHEN v_index = 3 THEN '[0,0,-4]'::jsonb
                 ELSE jsonb_build_array(20 + v_index, 0, 20) END,
            CASE WHEN v_index = 2 THEN '[-0.089,0.46365,0]'::jsonb ELSE '[0,0,0]'::jsonb END,
            true
        );
    END LOOP;

    PERFORM set_config('request.jwt.claim.sub', v_attacker::text, true);
    PERFORM public.bt_host_event(v_match, jsonb_build_object('kind','start','player_id',v_attacker::text));

    -- Teammate contributes >15 damage without eliminating the target.
    UPDATE public.black_tide_match_players SET health=50, armor=0
     WHERE match_id=v_match AND user_id=v_victim;
    PERFORM set_config('request.jwt.claim.sub', v_assistant::text, true);
    PERFORM public.bt_match_command(v_match, gen_random_uuid(), 1, jsonb_build_object('kind','shot','player_id',v_assistant::text));
    PERFORM pg_sleep(0.15);
    PERFORM public.bt_match_command(v_match, gen_random_uuid(), 2, jsonb_build_object('kind','hit','player_id',v_assistant::text));
    SELECT coalesce(sum(damage), 0) INTO v_assist_damage
      FROM private.black_tide_damage_contributions
     WHERE match_id=v_match AND victim_id=v_victim AND attacker_id=v_assistant;
    IF v_assist_damage < 15 THEN
        RAISE EXCEPTION 'E2E failed: helper command did not persist enough contribution damage: %', v_assist_damage;
    END IF;
    -- The whole rollback-safe test runs in one SQL transaction, so NOW() is constant.
    -- Age the helper command rows to model their earlier committed RPC transactions.
    UPDATE public.black_tide_match_commands
       SET created_at = '2000-01-01T00:00:00Z'
     WHERE match_id=v_match AND user_id=v_assistant;
    PERFORM pg_sleep(0.15);

    -- First confirmed elimination must include the teammate as an assist.
    PERFORM set_config('request.jwt.claim.sub', v_attacker::text, true);
    PERFORM public.bt_match_command(v_match, gen_random_uuid(), 1, jsonb_build_object('kind','shot','player_id',v_attacker::text));
    PERFORM pg_sleep(0.15);
    v_first_kill_event_id := gen_random_uuid();
    v_response := public.bt_match_command(v_match, v_first_kill_event_id, 2, jsonb_build_object('kind','hit','player_id',v_attacker::text));
    SELECT assist_ids INTO v_assists
      FROM private.black_tide_elimination_awards
     WHERE match_id=v_match AND victim_id=v_victim AND killer_id=v_attacker
     ORDER BY created_at DESC LIMIT 1;
    IF NOT coalesce((v_response->>'killed')::boolean,false) OR coalesce(v_response->>'hitbox','') <> 'head' THEN
        RAISE EXCEPTION 'E2E failed: authoritative match command did not register a headshot elimination: %', v_response;
    END IF;
    IF NOT (coalesce(v_assists, '[]'::jsonb) ? v_assistant::text) THEN
        RAISE EXCEPTION 'E2E failed: assist_ids did not include contributing teammate: %', v_response;
    END IF;

    -- Repeatedly revive the same test target and confirm three kills by one player.
    FOR v_index IN 2..3 LOOP
        UPDATE public.black_tide_match_players SET health=30, armor=0
         WHERE match_id=v_match AND user_id=v_victim;
        PERFORM pg_sleep(0.15);
        PERFORM public.bt_match_command(v_match, gen_random_uuid(), v_index * 2 - 1, jsonb_build_object('kind','shot','player_id',v_attacker::text));
        PERFORM pg_sleep(0.15);
        v_response := public.bt_match_command(v_match, gen_random_uuid(), v_index * 2, jsonb_build_object('kind','hit','player_id',v_attacker::text));
    END LOOP;

    -- Replaying the same client event must not increment daily headshots twice.
    v_response := public.bt_match_command(v_match, v_first_kill_event_id, 2, jsonb_build_object('kind','hit','player_id',v_attacker::text));
    SELECT count(*), coalesce(bool_or(domination),false)
      INTO v_award_count, v_domination
      FROM private.black_tide_elimination_awards
     WHERE match_id=v_match AND victim_id=v_victim AND killer_id=v_attacker;
    IF v_award_count <> 3 OR NOT v_domination THEN
        RAISE EXCEPTION 'E2E failed: 3-kill domination not recorded; rows=%, domination=%, response=%', v_award_count, v_domination, v_response;
    END IF;

    SELECT kills, headshots, dominations INTO v_daily_kills, v_daily_headshots, v_daily_dominations
      FROM public.black_tide_daily_combat_leaderboard
     WHERE day=timezone('utc', clock_timestamp())::date AND user_id=v_attacker;
    SELECT assists INTO v_daily_assists
      FROM public.black_tide_daily_combat_leaderboard
     WHERE day=timezone('utc', clock_timestamp())::date AND user_id=v_assistant;
    IF v_daily_kills <> 3 OR v_daily_headshots <> 3 OR v_daily_dominations <> 1 OR v_daily_assists <> 1 THEN
        RAISE EXCEPTION 'E2E failed: daily combat leaderboard did not persist kills/assists/domination: killer=%, assists=%', row_to_json((SELECT x FROM public.black_tide_daily_combat_leaderboard x WHERE day=timezone('utc', clock_timestamp())::date AND user_id=v_attacker)), v_daily_assists;
    END IF;

    -- Mark the server-authoritative team score at its configured completion threshold (50 team points).
    UPDATE public.black_tide_matches SET blue_score=50 WHERE id=v_match;
    PERFORM public.bt_host_event(v_match, jsonb_build_object('kind','finish','player_id',v_attacker::text));
    v_reward := public.bt_match_reward_claim(v_match);
    IF NOT coalesce((v_reward->>'ok')::boolean,false)
       OR coalesce((v_reward->>'reward_credits')::integer,0) <= 0
       OR NOT EXISTS (SELECT 1 FROM public.black_tide_match_reward_claims WHERE match_id=v_match AND user_id=v_attacker) THEN
        RAISE EXCEPTION 'E2E failed: match reward claim was not persisted: %', v_reward;
    END IF;

    RAISE NOTICE 'BLACK TIDE SUPABASE ELIMINATION/ASSIST/DOMINATION/REWARD E2E PASSED: assists=%, domination=%, reward=%',
        v_assists, v_domination, v_reward->>'reward_credits';
END;
$$;

ROLLBACK;
