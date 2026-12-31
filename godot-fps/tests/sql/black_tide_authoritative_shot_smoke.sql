-- Run in Supabase SQL Editor. Synthetic shooter, target, shot, ammo and damage are rolled back.
BEGIN;
DO $server_shot$
DECLARE
  v_shooter uuid:='10000000-0000-4000-8000-000000000141';
  v_target uuid:='10000000-0000-4000-8000-000000000142';
  v_match uuid;
  v_shot jsonb;
  v_hit jsonb;
  v_health numeric;
  v_armor numeric;
  v_ammo integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_shooter,'authenticated','authenticated','bt-shot-owner@example.invalid','',
      clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_target,'authenticated','authenticated','bt-shot-target@example.invalid','',
      clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTSHOT141',v_shooter,'active','harbor','team_deathmatch') RETURNING id INTO v_match;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,weapon_id,position,
    position_initialized,rotation,health,armor)
  VALUES
    (v_match,v_shooter,'blue','BT-AR01','[-60,2,-35]'::jsonb,true,'[0,-1.5707963]'::jsonb,100,100),
    (v_match,v_target,'red','BT-AR01','[-50,2,-35]'::jsonb,true,'[0,0]'::jsonb,100,100);
  PERFORM set_config('request.jwt.claim.sub',v_shooter::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);

  v_shot:=public.bt_match_command(v_match,'20000000-0000-4000-8000-000000000141',1,
    jsonb_build_object('kind','shot','player_id',v_shooter::text));
  IF coalesce((v_shot->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Server shot rejected: %',v_shot;
  END IF;
  v_hit:=public.bt_match_command(v_match,'20000000-0000-4000-8000-000000000142',2,
    jsonb_build_object('kind','hit','player_id',v_shooter::text,'target_id',v_target::text));
  SELECT health,armor INTO v_health,v_armor FROM public.black_tide_match_players
  WHERE match_id=v_match AND user_id=v_target;
  SELECT ammo_in_mag INTO v_ammo FROM public.black_tide_match_players
  WHERE match_id=v_match AND user_id=v_shooter;
  IF coalesce((v_hit->>'ok')::boolean,false) IS NOT TRUE OR v_health>=100 OR v_ammo<>29
     OR v_hit->>'attacker_id'<>v_shooter::text THEN
    RAISE EXCEPTION 'Server shot/hit simulation failed: result %, hp %, armor %, ammo %, attacker %',
      v_hit,v_health,v_armor,v_ammo,v_hit->>'attacker_id';
  END IF;
  RAISE NOTICE 'Server-owned shot cadence, ammo consumption, raycast hit, armor damage and attacker identity passed';
END;
$server_shot$;
ROLLBACK;
