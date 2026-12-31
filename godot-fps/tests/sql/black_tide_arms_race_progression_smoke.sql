-- Run in Supabase SQL Editor. The synthetic user, match, progression and rewards are rolled back.
BEGIN;
DO $arms_race$
DECLARE
  v_user uuid := '10000000-0000-4000-8000-000000000083';
  v_match uuid;
  v_status text;
  v_winner text;
  v_stage integer;
  v_weapon text;
  v_wins bigint;
  v_cups bigint;
  v_kills bigint;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-arms-race@example.invalid','',clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTARACE83',v_user,'active','harbor','arms_race') RETURNING id INTO v_match;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,kills,weapon_id,status_effects)
  VALUES(v_match,v_user,'red',18,'BT-AR19','{"arms_race_stage":19}'::jsonb);

  -- The twentieth tier must finalize on this kill, not wait for a twenty-first.
  UPDATE public.black_tide_match_players SET kills=19 WHERE match_id=v_match AND user_id=v_user;
  SELECT status,winner INTO v_status,v_winner FROM public.black_tide_matches WHERE id=v_match;
  SELECT (status_effects->>'arms_race_stage')::integer,weapon_id INTO v_stage,v_weapon
  FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_user;
  SELECT wins,cups,kills INTO v_wins,v_cups,v_kills
  FROM public.black_tide_leaderboard WHERE user_id=v_user;
  IF v_status<>'finished' OR v_winner<>v_user::text OR v_stage<>20
     OR coalesce((SELECT (state->>'server_finalized')::boolean FROM public.black_tide_matches WHERE id=v_match),false) IS NOT TRUE
     OR v_wins<>1 OR v_cups<>50 OR v_kills<>19 THEN
    RAISE EXCEPTION 'Arms Race final kill failed: status %, winner %, stage %, weapon %, wins %, cups %, kills %',
      v_status,v_winner,v_stage,v_weapon,v_wins,v_cups,v_kills;
  END IF;
  RAISE NOTICE 'Arms Race final weapon kill, server finalization, total kills and one-time leaderboard reward passed';
END;
$arms_race$;
ROLLBACK;
