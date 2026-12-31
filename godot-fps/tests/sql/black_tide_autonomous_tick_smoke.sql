-- Run in Supabase SQL Editor. Synthetic account, active match, worker tick and gas damage are rolled back.
BEGIN;
DO $autonomous_tick$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000133';
  v_match uuid;
  v_health numeric;
  v_tick bigint;
  v_result jsonb;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-tick-gas@example.invalid','',
    clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,
    clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,
    tick_epoch,tick_worker_heartbeat_at)
  VALUES('BTTICK133',v_user,'active','harbor','team_deathmatch',
    clock_timestamp()-interval '1 second',clock_timestamp()-interval '250 milliseconds')
  RETURNING id INTO v_match;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,weapon_id,health,status_effects)
  VALUES(v_match,v_user,'blue','BT-AR01',100,
    jsonb_build_object('gas_exposure_until',extract(epoch FROM clock_timestamp())+5));
  PERFORM set_config('request.jwt.claim.role','service_role',true);

  v_result:=public.bt_server_tick_all();
  SELECT health INTO v_health FROM public.black_tide_match_players
  WHERE match_id=v_match AND user_id=v_user;
  SELECT tick_worker_counter INTO v_tick FROM public.black_tide_matches WHERE id=v_match;
  IF v_health>=100 OR v_tick<4 OR coalesce((v_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Autonomous 20 Hz gas tick failed: health %, ticks %, result %',
      v_health,v_tick,v_result;
  END IF;
  RAISE NOTICE 'Autonomous server tick, gas exposure damage and per-match tick counter passed';
END;
$autonomous_tick$;
ROLLBACK;
