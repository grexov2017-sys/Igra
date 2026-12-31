-- Run in Supabase SQL Editor. Synthetic account, match, command sequence and positions are rolled back.
BEGIN;
DO $movement$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000122';
  v_match uuid;
  v_result jsonb;
  v_position jsonb;
  v_rejected boolean:=false;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-move-smoke@example.invalid','',
    clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,
    clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTMOVE122',v_user,'active','harbor','team_deathmatch') RETURNING id INTO v_match;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,weapon_id,position,position_initialized)
  VALUES(v_match,v_user,'blue','BT-AR01','[0,2,0]'::jsonb,false);
  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);

  v_result:=public.bt_match_command(v_match,'20000000-0000-4000-8000-000000000122',1,
    jsonb_build_object('kind','position','player_id',v_user,
      'position',jsonb_build_array(0,2,0),'rotation',jsonb_build_array(0,0),'animation','idle'));
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Initial authoritative position rejected: %',v_result;
  END IF;

  PERFORM pg_sleep(0.25);
  v_result:=public.bt_match_command(v_match,'20000000-0000-4000-8000-000000000123',2,
    jsonb_build_object('kind','position','player_id',v_user,
      'position',jsonb_build_array(0.5,2,0),'rotation',jsonb_build_array(0,0),'animation','walk'));
  IF coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Valid movement rejected: %',v_result;
  END IF;

  PERFORM pg_sleep(0.25);
  BEGIN
    PERFORM public.bt_match_command(v_match,'20000000-0000-4000-8000-000000000124',3,
      jsonb_build_object('kind','position','player_id',v_user,
        'position',jsonb_build_array(100,2,0),'rotation',jsonb_build_array(0,0),'animation','run'));
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM='movement_speed_exceeded' THEN v_rejected:=true; ELSE RAISE; END IF;
  END;

  SELECT position INTO v_position FROM public.black_tide_match_players
  WHERE match_id=v_match AND user_id=v_user;
  IF NOT v_rejected OR v_position<>'[0.5, 2, 0]'::jsonb THEN
    RAISE EXCEPTION 'Server movement guard failed: rejected %, authoritative position %',
      v_rejected,v_position;
  END IF;
  RAISE NOTICE 'Initial spawn, valid movement, speed/teleport rejection and state rollback passed';
END;
$movement$;
ROLLBACK;
