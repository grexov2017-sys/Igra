-- Run in Supabase SQL Editor. All synthetic accounts, matches and round transitions are rolled back.
BEGIN;
DO $demolition$
DECLARE
  v_red uuid:='10000000-0000-4000-8000-000000000091';
  v_blue uuid:='10000000-0000-4000-8000-000000000092';
  v_explode uuid;
  v_defuse uuid;
  v_timeout uuid;
  v_status text;
  v_score integer;
  v_reason text;
  v_health numeric;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_red,'authenticated','authenticated','bt-dem-red@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_blue,'authenticated','authenticated','bt-dem-blue@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,state)
  VALUES('BTDEM091',v_red,'active','harbor','demolition',
    jsonb_build_object('blue_rounds',0,'red_rounds',0,'demolition_round',1,
      'bomb_plant',jsonb_build_object('server_fuse_expires_at',extract(epoch FROM clock_timestamp())-2)))
  RETURNING id INTO v_explode;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,state)
  VALUES('BTDEM092',v_red,'active','harbor','demolition',
    jsonb_build_object('blue_rounds',0,'red_rounds',0,'demolition_round',1,
      'bomb_plant',jsonb_build_object('server_fuse_expires_at',extract(epoch FROM clock_timestamp())+30),
      'bomb_defuse',jsonb_build_object('server_defuse_completes_at',extract(epoch FROM clock_timestamp())-2)))
  RETURNING id INTO v_defuse;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,state)
  VALUES('BTDEM093',v_red,'active','harbor','demolition',
    jsonb_build_object('blue_rounds',0,'red_rounds',0,'demolition_round',1,
      'demolition_round_deadline_at',extract(epoch FROM clock_timestamp())-2))
  RETURNING id INTO v_timeout;

  INSERT INTO public.black_tide_match_players(match_id,user_id,team,weapon_id,health,armor)
  SELECT m.id,p.user_id,p.team,'BT-AR01',35,20
  FROM (VALUES(v_explode,v_red,'red'),(v_explode,v_blue,'blue'),
              (v_defuse,v_red,'red'),(v_defuse,v_blue,'blue'),
              (v_timeout,v_red,'red'),(v_timeout,v_blue,'blue'))
       AS p(match_id,user_id,team)
  JOIN public.black_tide_matches m ON m.id=p.match_id;

  UPDATE public.black_tide_server_runtime SET heartbeat_at=clock_timestamp() WHERE id=true;

  SELECT status,red_score,state->'last_round'->>'reason'
  INTO v_status,v_score,v_reason FROM public.black_tide_matches WHERE id=v_explode;
  IF v_status<>'active' OR v_score<>1 OR v_reason<>'bomb_exploded' THEN
    RAISE EXCEPTION 'Bomb fuse resolution failed: %, %, %',v_status,v_score,v_reason;
  END IF;

  SELECT status,blue_score,state->'last_round'->>'reason'
  INTO v_status,v_score,v_reason FROM public.black_tide_matches WHERE id=v_defuse;
  IF v_status<>'active' OR v_score<>1 OR v_reason<>'bomb_defused' THEN
    RAISE EXCEPTION 'Bomb defuse resolution failed: %, %, %',v_status,v_score,v_reason;
  END IF;

  SELECT status,blue_score,state->'last_round'->>'reason'
  INTO v_status,v_score,v_reason FROM public.black_tide_matches WHERE id=v_timeout;
  IF v_status<>'active' OR v_score<>1 OR v_reason<>'plant_timeout' THEN
    RAISE EXCEPTION 'Plant deadline resolution failed: %, %, %',v_status,v_score,v_reason;
  END IF;

  SELECT min(health) INTO v_health FROM public.black_tide_match_players
  WHERE match_id IN (v_explode,v_defuse,v_timeout);
  IF v_health<>100 THEN RAISE EXCEPTION 'Demolition round respawn did not restore all players: %',v_health; END IF;
  RAISE NOTICE 'Demolition fuse, defuse, plant timeout, round scoring and safe respawn passed';
END;
$demolition$;
ROLLBACK;
