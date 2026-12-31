-- Run in Supabase SQL Editor. Every test is wrapped in a transaction and rolled back.
-- Uses isolated synthetic auth users; no persistent accounts or match rows remain.

BEGIN;
DO $ten_player$
DECLARE
  v_ids uuid[]:=ARRAY[
    '10000000-0000-4000-8000-000000000001'::uuid,'10000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000003'::uuid,'10000000-0000-4000-8000-000000000004'::uuid,
    '10000000-0000-4000-8000-000000000005'::uuid,'10000000-0000-4000-8000-000000000006'::uuid,
    '10000000-0000-4000-8000-000000000007'::uuid,'10000000-0000-4000-8000-000000000008'::uuid,
    '10000000-0000-4000-8000-000000000009'::uuid,'10000000-0000-4000-8000-000000000010'::uuid
  ];
  v_match_id uuid;
  v_position jsonb;
  v_response jsonb;
  v_commands integer:=0;
  v_count integer;
  v_distinct integer;
  v_min_distance numeric;
  v_first_position jsonb;
  v_second_position jsonb;
  v_player_collision_clear boolean;
  v_blocked_move jsonb;
  v_player_overlap_move jsonb;
  v_next_seq bigint;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  SELECT id,'authenticated','authenticated','bt-rpc-'||i||'@example.invalid','',clock_timestamp(),
         '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()
  FROM unnest(v_ids) WITH ORDINALITY AS u(id,i);
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BT10RPC',v_ids[1],'waiting','harbor','free_for_all') RETURNING id INTO v_match_id;
  FOR i IN 1..10 LOOP
    PERFORM set_config('request.jwt.claim.sub',v_ids[i]::text,true);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);
    PERFORM public.bt_join_match('BT10RPC');
  END LOOP;
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp() WHERE id=v_match_id;
  FOR round_no IN 1..10 LOOP
    FOR i IN 1..10 LOOP
      PERFORM set_config('request.jwt.claim.sub',v_ids[i]::text,true);
      SELECT position INTO v_position FROM public.black_tide_match_players WHERE match_id=v_match_id AND user_id=v_ids[i];
      v_response:=public.bt_match_command(v_match_id,gen_random_uuid(),round_no,
        jsonb_build_object('kind','position','player_id',v_ids[i]::text,'position',v_position,'rotation','[0,0,0]'::jsonb));
      IF coalesce((v_response->>'ok')::boolean,false)=false THEN
        RAISE EXCEPTION '10-player command rejected user % round % response %',i,round_no,v_response;
      END IF;
      v_commands:=v_commands+1;
    END LOOP;
  END LOOP;
  SELECT count(*),count(DISTINCT position) INTO v_count,v_distinct
  FROM public.black_tide_match_players WHERE match_id=v_match_id;
  IF v_commands<>100 OR v_count<>10 OR v_distinct<>10 THEN
    RAISE EXCEPTION '10-player RPC smoke failed: commands %, players %, distinct positions %',v_commands,v_count,v_distinct;
  END IF;
  SELECT min(sqrt(power((a.position->>0)::numeric-(b.position->>0)::numeric,2)+power((a.position->>2)::numeric-(b.position->>2)::numeric,2)))
  INTO v_min_distance
  FROM public.black_tide_match_players a
  JOIN public.black_tide_match_players b ON a.match_id=b.match_id AND a.user_id<b.user_id
  WHERE a.match_id=v_match_id;
  IF v_min_distance<0.84 THEN RAISE EXCEPTION 'Player capsules overlap: minimum horizontal distance %',v_min_distance; END IF;
  SELECT position INTO v_first_position FROM public.black_tide_match_players WHERE match_id=v_match_id AND user_id=v_ids[1];
  SELECT position INTO v_second_position FROM public.black_tide_match_players WHERE match_id=v_match_id AND user_id=v_ids[2];
  v_player_collision_clear:=private.bt_player_capsules_clear(v_match_id,v_ids[1],v_first_position,v_second_position,0.42,1.8);
  IF v_player_collision_clear THEN RAISE EXCEPTION 'Swept player capsule accepted a path ending inside another player'; END IF;
  IF private.bt_capsule_path_clear('harbor','[-30,2,-83]'::jsonb,'[0,2,-83]'::jsonb,0.42,1.8) THEN
    RAISE EXCEPTION 'Swept player capsule crossed a static harbor obstacle';
  END IF;
  IF NOT private.bt_capsule_path_clear('harbor','[-60,2,-35]'::jsonb,'[-50,2,-35]'::jsonb,0.42,1.8) THEN
    RAISE EXCEPTION 'Clear harbor corridor was incorrectly blocked';
  END IF;

  UPDATE public.black_tide_match_players
  SET position='[-18,2,-83]'::jsonb,position_initialized=true,last_event_at=clock_timestamp()-interval '1 second'
  WHERE match_id=v_match_id AND user_id=v_ids[1];
  PERFORM set_config('request.jwt.claim.sub',v_ids[1]::text,true);
  SELECT coalesce(max(client_seq),0)+1 INTO v_next_seq
  FROM public.black_tide_match_commands WHERE match_id=v_match_id AND user_id=v_ids[1];
  BEGIN
    v_blocked_move:=public.bt_match_command(v_match_id,gen_random_uuid(),v_next_seq,
      jsonb_build_object('kind','position','player_id',v_ids[1]::text,'position','[-16,2,-83]'::jsonb,'rotation','[0,0,0]'::jsonb));
  EXCEPTION WHEN OTHERS THEN
    v_blocked_move:=jsonb_build_object('ok',false,'error',SQLERRM);
  END;
  IF coalesce((v_blocked_move->>'ok')::boolean,true) OR v_blocked_move->>'error'<>'movement_capsule_collision' THEN
    RAISE EXCEPTION 'Server accepted player movement through static harbor geometry: %',v_blocked_move;
  END IF;

  UPDATE public.black_tide_match_players
  SET position='[-60,2,-35]'::jsonb,position_initialized=true,last_event_at=clock_timestamp()-interval '1 second'
  WHERE match_id=v_match_id AND user_id=v_ids[1];
  UPDATE public.black_tide_match_players
  SET position='[-56,2,-35]'::jsonb,position_initialized=true
  WHERE match_id=v_match_id AND user_id=v_ids[2];
  PERFORM set_config('request.jwt.claim.sub',v_ids[1]::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  SELECT coalesce(max(client_seq),0)+1 INTO v_next_seq
  FROM public.black_tide_match_commands WHERE match_id=v_match_id AND user_id=v_ids[1];
  BEGIN
    v_player_overlap_move:=public.bt_match_command(v_match_id,gen_random_uuid(),v_next_seq,
      jsonb_build_object('kind','position','player_id',v_ids[1]::text,'position','[-56,2,-35]'::jsonb,'rotation','[0,0,0]'::jsonb));
  EXCEPTION WHEN OTHERS THEN
    v_player_overlap_move:=jsonb_build_object('ok',false,'error',SQLERRM);
  END;
  IF coalesce((v_player_overlap_move->>'ok')::boolean,true) OR v_player_overlap_move->>'error'<>'movement_capsule_collision' THEN
    RAISE EXCEPTION 'Server accepted movement into another player capsule: %',v_player_overlap_move;
  END IF;

  IF EXISTS(SELECT 1 FROM public.black_tide_match_players p WHERE p.match_id=v_match_id
    AND NOT private.bt_capsule_path_clear('harbor',p.position,p.position,0.42,1.8)) THEN
    RAISE EXCEPTION 'A player was placed inside static map geometry';
  END IF;
  RAISE NOTICE '10-player join and 100 authoritative RPC commands passed';
END;
$ten_player$;
ROLLBACK;

BEGIN;
DO $tick_20hz$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000021';
  v_match uuid;
  v_counter bigint;
  v_tick bigint;
  v_age numeric;
  v_runtime_calls bigint;
  v_runtime_age numeric;
  v_scheduled_jobs integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-tick-smoke@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BT20HZ',v_user,'waiting','harbor','team_deathmatch') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BT20HZ');
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp(),tick_epoch=clock_timestamp() WHERE id=v_match;
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  FOR i IN 1..20 LOOP
    PERFORM public.bt_server_tick_all();
    PERFORM pg_sleep(0.05);
  END LOOP;
  SELECT tick_worker_counter,server_tick,extract(epoch from (clock_timestamp()-tick_worker_heartbeat_at))*1000
  INTO v_counter,v_tick,v_age FROM public.black_tide_matches WHERE id=v_match;
  IF v_counter<18 OR v_tick<18 OR v_age>500 THEN
    RAISE EXCEPTION '20 Hz tick smoke failed: counter %, tick %, heartbeat age %ms',v_counter,v_tick,v_age;
  END IF;
  SELECT tick_calls,extract(epoch from (clock_timestamp()-heartbeat_at))*1000
  INTO v_runtime_calls,v_runtime_age FROM public.black_tide_server_runtime WHERE id=true;
  IF v_runtime_calls<20 OR v_runtime_age>1500 THEN
    RAISE EXCEPTION 'Global server runtime heartbeat failed: calls %, age %ms',v_runtime_calls,v_runtime_age;
  END IF;
  SELECT count(*) INTO v_scheduled_jobs FROM cron.job WHERE jobname='black-tide-managed-edge-20hz' AND active;
  IF v_scheduled_jobs<>1 THEN RAISE EXCEPTION 'Expected one active managed Edge tick job, found %',v_scheduled_jobs; END IF;
  RAISE NOTICE 'Managed 20 Hz Edge worker schedule and global runtime heartbeat smoke passed';
END;
$tick_20hz$;
ROLLBACK;

BEGIN;
DO $grenade$
DECLARE
  v_owner uuid:='10000000-0000-4000-8000-000000000031';
  v_target uuid:='10000000-0000-4000-8000-000000000032';
  v_match uuid;
  v_position jsonb;
  v_owner_health numeric;
  v_target_health numeric;
  v_target_armor numeric;
  v_status text;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_owner,'authenticated','authenticated','bt-grenade-owner@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_target,'authenticated','authenticated','bt-grenade-target@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTGRENADE',v_owner,'waiting','harbor','free_for_all') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BTGRENADE');
  PERFORM set_config('request.jwt.claim.sub',v_target::text,true);
  PERFORM public.bt_join_match('BTGRENADE');
  SELECT position INTO v_position FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp(),tick_epoch=clock_timestamp() WHERE id=v_match;
  INSERT INTO public.black_tide_grenade_states(match_id,grenade_id,owner_user_id,grenade_type,status,position,velocity,thrown_at,last_simulated_at)
  VALUES(v_match,'smoke-grenade-1',v_owner,'M67-T','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp());
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  PERFORM public.bt_server_tick_all();
  SELECT health INTO v_owner_health FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_owner;
  SELECT health,armor INTO v_target_health,v_target_armor FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  SELECT status INTO v_status FROM public.black_tide_grenade_states WHERE match_id=v_match AND grenade_id='smoke-grenade-1';
  IF v_status<>'detonated' OR v_owner_health<>100 OR v_target_health>=100 OR v_target_armor>=100 THEN
    RAISE EXCEPTION 'Server grenade smoke failed: status %, owner hp %, target hp %, armor %',v_status,v_owner_health,v_target_health,v_target_armor;
  END IF;
  RAISE NOTICE 'Server grenade detonation, FFA damage and owner exclusion passed';
END;
$grenade$;
ROLLBACK;

BEGIN;
DO $claymore$
DECLARE
  v_owner uuid:='10000000-0000-4000-8000-000000000061';
  v_target uuid:='10000000-0000-4000-8000-000000000062';
  v_match uuid;
  v_response jsonb;
  v_rejected boolean:=false;
  v_type_mismatch_rejected boolean:=false;
  v_status text;
  v_target_health numeric;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_owner,'authenticated','authenticated','bt-claymore-owner@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_target,'authenticated','authenticated','bt-claymore-target@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTCLAYM',v_owner,'waiting','harbor','free_for_all') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BTCLAYM');
  PERFORM set_config('request.jwt.claim.sub',v_target::text,true);
  PERFORM public.bt_join_match('BTCLAYM');
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp(),tick_epoch=clock_timestamp() WHERE id=v_match;
  UPDATE public.black_tide_match_players SET position='[-30,2,-19]'::jsonb,position_initialized=true WHERE match_id=v_match AND user_id=v_owner;
  UPDATE public.black_tide_match_players SET position='[-30,2,-22]'::jsonb,position_initialized=true WHERE match_id=v_match AND user_id=v_target;
  INSERT INTO public.black_tide_grenade_states(match_id,grenade_id,owner_user_id,grenade_type,status,position,velocity,thrown_at,last_simulated_at,facing)
  VALUES(v_match,'server-claymore-1',v_owner,'Claymore','flying','[-30,2.9,-19]'::jsonb,'[0,0,0]'::jsonb,clock_timestamp()-interval '1 second',clock_timestamp(),'[0,0,-1]'::jsonb);
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  BEGIN
    v_response:=public.bt_match_command(v_match,gen_random_uuid(),1,
      jsonb_build_object('kind','grenade','player_id',v_owner::text,'id','server-claymore-1','grenade_type','C4','stage','detonated'));
  EXCEPTION WHEN OTHERS THEN
    v_type_mismatch_rejected:=SQLERRM='grenade_type_mismatch';
  END;
  IF NOT v_type_mismatch_rejected THEN RAISE EXCEPTION 'Client changed stored grenade type: %',v_response; END IF;
  BEGIN
    v_response:=public.bt_match_command(v_match,gen_random_uuid(),1,
      jsonb_build_object('kind','grenade','player_id',v_owner::text,'id','server-claymore-1','grenade_type','Claymore','stage','detonated'));
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='claymore_server_trigger_only';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Client was able to trigger Claymore detonation: %',v_response; END IF;
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  PERFORM public.bt_server_tick_all();
  SELECT status INTO v_status FROM public.black_tide_grenade_states WHERE match_id=v_match AND grenade_id='server-claymore-1';
  SELECT health INTO v_target_health FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  IF v_status<>'detonated' OR v_target_health>=100 THEN
    RAISE EXCEPTION 'Server Claymore tripwire failed: status %, target health %',v_status,v_target_health;
  END IF;
  RAISE NOTICE 'Server-only Claymore tripwire and detonation damage passed';
END;
$claymore$;
ROLLBACK;

BEGIN;
DO $grenade_effects$
DECLARE
  v_owner uuid:='10000000-0000-4000-8000-000000000071';
  v_target uuid:='10000000-0000-4000-8000-000000000072';
  v_match uuid;
  v_position jsonb:='[-30,2,-22]'::jsonb;
  v_c4_result jsonb;
  v_target_health numeric;
  v_owner_health numeric;
  v_effects jsonb;
  v_detonated integer;
  v_not_detonated integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_owner,'authenticated','authenticated','bt-grenade-effects-owner@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_target,'authenticated','authenticated','bt-grenade-effects-target@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTGREN2',v_owner,'waiting','harbor','free_for_all') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BTGREN2');
  PERFORM set_config('request.jwt.claim.sub',v_target::text,true);
  PERFORM public.bt_join_match('BTGREN2');
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp(),tick_epoch=clock_timestamp() WHERE id=v_match;
  UPDATE public.black_tide_match_players SET position='[-30,2,-19]'::jsonb,position_initialized=true WHERE match_id=v_match AND user_id=v_owner;
  UPDATE public.black_tide_match_players SET position=v_position,position_initialized=true WHERE match_id=v_match AND user_id=v_target;

  INSERT INTO public.black_tide_grenade_states(match_id,grenade_id,owner_user_id,grenade_type,status,position,velocity,thrown_at,last_simulated_at)
  VALUES(v_match,'server-c4-1',v_owner,'C4','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '1 second',clock_timestamp());
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  v_c4_result:=public.bt_match_command(v_match,gen_random_uuid(),1,
    jsonb_build_object('kind','grenade','player_id',v_owner::text,'id','server-c4-1','grenade_type','C4','stage','detonated'));
  IF coalesce((v_c4_result->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Server C4 detonation rejected: %',v_c4_result;
  END IF;
  SELECT health INTO v_target_health FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  SELECT health INTO v_owner_health FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_owner;
  IF v_target_health>=100 OR v_owner_health<>100 THEN
    RAISE EXCEPTION 'Server C4 damage/owner exclusion failed: target %, owner %',v_target_health,v_owner_health;
  END IF;

  UPDATE public.black_tide_match_players
  SET health=100,armor=100,status_effects='{}'::jsonb
  WHERE match_id=v_match AND user_id=v_target;
  INSERT INTO public.black_tide_grenade_states(match_id,grenade_id,owner_user_id,grenade_type,status,position,velocity,thrown_at,last_simulated_at)
  VALUES
    (v_match,'server-thermite-1',v_owner,'Thermite','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp()),
    (v_match,'server-flash-1',v_owner,'Flashbang','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp()),
    (v_match,'server-cryo-1',v_owner,'Cryo','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp()),
    (v_match,'server-gas-1',v_owner,'Tear Gas','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp()),
    (v_match,'server-smoke-white-1',v_owner,'M18 White','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp()),
    (v_match,'server-smoke-red-1',v_owner,'Red Smoke','flying',v_position,'[0,0,0]'::jsonb,clock_timestamp()-interval '4 seconds',clock_timestamp());

  PERFORM set_config('request.jwt.claim.role','service_role',true);
  PERFORM public.bt_server_tick_all();

  SELECT status_effects INTO v_effects FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  SELECT health INTO v_target_health FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_target;
  SELECT count(*) INTO v_detonated FROM public.black_tide_grenade_states
    WHERE match_id=v_match AND grenade_id IN ('server-thermite-1','server-flash-1','server-cryo-1','server-gas-1','server-smoke-white-1','server-smoke-red-1') AND status='detonated';
  SELECT count(*) INTO v_not_detonated FROM public.black_tide_grenade_states
    WHERE match_id=v_match AND grenade_id IN ('server-thermite-1','server-flash-1','server-cryo-1','server-gas-1','server-smoke-white-1','server-smoke-red-1') AND status<>'detonated';
  IF v_detonated<>6 OR v_not_detonated<>0 OR v_target_health>=100
    OR coalesce((v_effects->>'flash_blind_until')::numeric,0)<=extract(epoch from clock_timestamp())
    OR coalesce((v_effects->>'cryo_slow_until')::numeric,0)<=extract(epoch from clock_timestamp())
    OR coalesce((v_effects->>'gas_exposure_until')::numeric,0)<=extract(epoch from clock_timestamp()) THEN
    RAISE EXCEPTION 'Server grenade effects failed: detonated %, pending %, health %, effects %',v_detonated,v_not_detonated,v_target_health,v_effects;
  END IF;
  RAISE NOTICE 'Server C4, Thermite, Flashbang, Cryo, Tear Gas and smoke detonation passed';
END;
$grenade_effects$;
ROLLBACK;

BEGIN;
DO $wallet_guard$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000041';
  v_progress jsonb;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-wallet-guard@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  INSERT INTO public.black_tide_progress(user_id,progress) VALUES(v_user,'{"credits":999999,"gold":999999,"xp":10}'::jsonb);
  SELECT progress INTO v_progress FROM public.black_tide_progress WHERE user_id=v_user;
  IF v_progress->>'credits'<>'0' OR v_progress->>'gold'<>'0' THEN RAISE EXCEPTION 'Client forged initial wallet: %',v_progress; END IF;
  UPDATE public.black_tide_progress SET progress='{"credits":888888,"gold":777777,"xp":20}'::jsonb WHERE user_id=v_user;
  SELECT progress INTO v_progress FROM public.black_tide_progress WHERE user_id=v_user;
  IF v_progress->>'credits'<>'0' OR v_progress->>'gold'<>'0' OR v_progress->>'xp'<>'20' THEN RAISE EXCEPTION 'Client changed protected wallet fields: %',v_progress; END IF;
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  UPDATE public.black_tide_progress SET progress='{"credits":30,"gold":40,"xp":30}'::jsonb WHERE user_id=v_user;
  SELECT progress INTO v_progress FROM public.black_tide_progress WHERE user_id=v_user;
  IF v_progress->>'credits'<>'30' OR v_progress->>'gold'<>'40' THEN RAISE EXCEPTION 'Trusted server wallet update was blocked: %',v_progress; END IF;
  RAISE NOTICE 'Wallet guard smoke passed';
END;
$wallet_guard$;
ROLLBACK;

BEGIN;
DO $iap_atomic$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000051';
  v_other uuid:='10000000-0000-4000-8000-000000000052';
  v_first jsonb;
  v_duplicate jsonb;
  v_appgallery jsonb;
  v_appgallery_duplicate jsonb;
  v_galaxy jsonb;
  v_galaxy_duplicate jsonb;
  v_rustore jsonb;
  v_rustore_duplicate jsonb;
  v_huawei jsonb;
  v_huawei_duplicate jsonb;
  v_gold bigint;
  v_credits bigint;
  v_other_gold bigint;
  v_mismatch_rejected boolean:=false;
BEGIN
  IF has_function_privilege('anon','public.bt_iap_apply_verified(uuid,text,text,text)','EXECUTE')
     OR has_function_privilege('authenticated','public.bt_iap_apply_verified(uuid,text,text,text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.bt_iap_apply_verified(uuid,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Verified IAP RPC privilege boundary is not service-role-only';
  END IF;
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES
    (v_user,'authenticated','authenticated','bt-iap-user@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()),
    (v_other,'authenticated','authenticated','bt-iap-other@example.invalid','',clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  INSERT INTO public.black_tide_progress(user_id,progress) VALUES(v_user,'{"credits":0,"gold":0}'::jsonb),(v_other,'{"credits":0,"gold":0}'::jsonb);
  v_first:=public.bt_iap_apply_verified(v_user,'Google Play','test-receipt-10000001','gold_100');
  v_duplicate:=public.bt_iap_apply_verified(v_user,'Google Play','test-receipt-10000001','gold_100');
  v_appgallery:=public.bt_iap_apply_verified(v_user,'AppGallery','test-appgallery-10000002','gold_550');
  v_appgallery_duplicate:=public.bt_iap_apply_verified(v_user,'AppGallery','test-appgallery-10000002','gold_550');
  v_galaxy:=public.bt_iap_apply_verified(v_user,'Galaxy Store','test-galaxy-10000003','gold_1200');
  v_galaxy_duplicate:=public.bt_iap_apply_verified(v_user,'Galaxy Store','test-galaxy-10000003','gold_1200');
  v_rustore:=public.bt_iap_apply_verified(v_user,'RuStore','test-rustore-10000004','gold_100');
  v_rustore_duplicate:=public.bt_iap_apply_verified(v_user,'RuStore','test-rustore-10000004','gold_100');
  v_huawei:=public.bt_iap_apply_verified(v_user,'Huawei AppGallery','test-huawei-10000005','gold_3000');
  v_huawei_duplicate:=public.bt_iap_apply_verified(v_user,'Huawei AppGallery','test-huawei-10000005','gold_3000');
  SELECT (progress->>'gold')::bigint,(progress->>'credits')::bigint INTO v_gold,v_credits FROM public.black_tide_progress WHERE user_id=v_user;
  IF v_gold<>4950 OR v_credits<>0 OR coalesce((v_duplicate->>'duplicate')::boolean,false)<>true OR coalesce((v_appgallery_duplicate->>'duplicate')::boolean,false)<>true OR coalesce((v_galaxy_duplicate->>'duplicate')::boolean,false)<>true OR coalesce((v_rustore_duplicate->>'duplicate')::boolean,false)<>true OR coalesce((v_huawei_duplicate->>'duplicate')::boolean,false)<>true THEN RAISE EXCEPTION 'IAP idempotency failed: %, %, %, %, %, %, wallet %, %',v_first,v_duplicate,v_appgallery,v_galaxy,v_rustore,v_huawei,v_gold,v_credits; END IF;
  BEGIN
    PERFORM public.bt_iap_apply_verified(v_other,'Google Play','test-receipt-10000001','gold_100');
  EXCEPTION WHEN OTHERS THEN v_mismatch_rejected:=SQLERRM='purchase_receipt_already_claimed_or_mismatched';
  END;
  IF NOT v_mismatch_rejected THEN RAISE EXCEPTION 'Receipt was claimable by a second account or failed for an unexpected reason'; END IF;
  SELECT (progress->>'gold')::bigint INTO v_other_gold FROM public.black_tide_progress WHERE user_id=v_other;
  IF v_other_gold<>0 THEN RAISE EXCEPTION 'Cross-account receipt replay credited % gold',v_other_gold; END IF;
  RAISE NOTICE 'Atomic Google Play, RuStore, AppGallery, Huawei AppGallery and Galaxy Store IAP ledger smoke passed';
END;
$iap_atomic$;
ROLLBACK;


BEGIN;
DO $finalization_guard$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000081';
  v_match uuid;
  v_winner text;
  v_cups bigint;
  v_wins bigint;
  v_rejected boolean;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-finalize-guard@example.invalid','',clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());

  -- Team deathmatch cannot be finalized one elimination before its score limit.
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,blue_score,red_score)
  VALUES('BTFIN-TDM',v_user,'active','harbor','team_deathmatch',49,12) RETURNING id INTO v_match;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_not_complete:team_score_limit_not_reached';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'TDM accepted early finalization'; END IF;
  UPDATE public.black_tide_matches SET blue_score=50 WHERE id=v_match;
  IF private.bt_mode_winner(v_match)<>'blue' THEN RAISE EXCEPTION 'TDM winner was not derived from server score'; END IF;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,blue_score,red_score)
  VALUES('BTFIN-SNIPE',v_user,'active','harbor','sniper_duel',24,10) RETURNING id INTO v_match;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_not_complete:sniper_score_limit_not_reached';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Sniper Duel accepted early finalization'; END IF;
  UPDATE public.black_tide_matches SET blue_score=25 WHERE id=v_match;
  IF private.bt_mode_winner(v_match)<>'blue' THEN RAISE EXCEPTION 'Sniper Duel winner was not derived from server score'; END IF;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,blue_score,red_score)
  VALUES('BTFIN-CAP',v_user,'active','harbor','capture',99,35) RETURNING id INTO v_match;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_not_complete:capture_score_limit_not_reached';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Capture accepted early finalization'; END IF;
  UPDATE public.black_tide_matches SET blue_score=100 WHERE id=v_match;
  IF private.bt_mode_winner(v_match)<>'blue' THEN RAISE EXCEPTION 'Capture winner was not derived from server score'; END IF;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode,state)
  VALUES('BTFIN-DEM',v_user,'active','harbor','demolition','{"blue_rounds":4,"red_rounds":2}'::jsonb) RETURNING id INTO v_match;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_not_complete:demolition_round_limit_not_reached';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Demolition accepted early finalization'; END IF;
  UPDATE public.black_tide_matches SET state='{"blue_rounds":5,"red_rounds":2}'::jsonb WHERE id=v_match;
  IF private.bt_mode_winner(v_match)<>'blue' THEN RAISE EXCEPTION 'Demolition winner was not derived from server rounds'; END IF;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTFIN-FFA',v_user,'waiting','harbor','free_for_all') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BTFIN-FFA');
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp() WHERE id=v_match;
  UPDATE public.black_tide_match_players SET kills=29 WHERE match_id=v_match AND user_id=v_user;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_not_complete:ffa_score_limit_not_reached';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'FFA accepted early finalization'; END IF;
  UPDATE public.black_tide_match_players SET kills=30 WHERE match_id=v_match AND user_id=v_user;
  v_winner:=private.bt_mode_winner(v_match);
  IF v_winner<>v_user::text THEN RAISE EXCEPTION 'FFA winner was not derived from authoritative kills'; END IF;

  -- Mirror the production order: status transition first, leaderboard upsert second.
  UPDATE public.black_tide_matches SET status='finished',winner=v_winner WHERE id=v_match;
  INSERT INTO public.black_tide_leaderboard(user_id,player_id,display_name,cups,wins,kills)
  VALUES(v_user,v_user::text,'Operator',0,0,30)
  ON CONFLICT(user_id) DO UPDATE SET cups=0,wins=0,kills=30;
  SET CONSTRAINTS ALL IMMEDIATE;
  SELECT cups,wins INTO v_cups,v_wins FROM public.black_tide_leaderboard WHERE user_id=v_user;
  IF v_cups<>25 OR v_wins<>1 THEN
    RAISE EXCEPTION 'Deferred FFA reward failed: cups %, wins %',v_cups,v_wins;
  END IF;

  -- Arms Race is explicitly blocked until its per-player weapon progression is server-owned.
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTFIN-AR',v_user,'active','harbor','arms_race') RETURNING id INTO v_match;
  v_rejected:=false;
  BEGIN
    PERFORM private.bt_mode_winner(v_match);
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='match_mode_not_server_authoritative:arms_race_progress_missing';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Arms Race was allowed to finalize without server-owned progression'; END IF;

  RAISE NOTICE 'Server match-finalization thresholds and deferred FFA winner reward passed';
END;
$finalization_guard$;
ROLLBACK;


BEGIN;
DO $map_destructible$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000082';
  v_match uuid;
  v_first jsonb;
  v_second jsonb;
  v_duplicate jsonb;
  v_hp numeric;
  v_revision bigint;
  v_rejected boolean:=false;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-destructible@example.invalid','',clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTDEST',v_user,'waiting','harbor','team_deathmatch') RETURNING id INTO v_match;
  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  PERFORM public.bt_join_match('BTDEST');
  UPDATE public.black_tide_matches SET status='active',started_at=clock_timestamp() WHERE id=v_match;

  v_first:=public.bt_damage_destructible(v_match,'harbor:cover_north_a','cover','[-7,0.65,-9]'::jsonb,40,'bullet');
  IF coalesce((v_first->>'ok')::boolean,false) IS NOT TRUE
     OR (v_first->>'destroyed')::boolean IS TRUE
     OR (v_first->>'hp')::numeric<>90 THEN
    RAISE EXCEPTION 'First server cover hit did not apply canonical HP: %',v_first;
  END IF;

  v_second:=public.bt_damage_destructible(v_match,'harbor:cover_north_a','cover','[-7,0.65,-9]'::jsonb,100,'explosion');
  IF coalesce((v_second->>'destroyed')::boolean,false) IS NOT TRUE
     OR (v_second->>'hp')::numeric<>0 THEN
    RAISE EXCEPTION 'Server cover destruction did not resolve: %',v_second;
  END IF;
  v_revision:=(v_second->>'revision')::bigint;
  v_duplicate:=public.bt_damage_destructible(v_match,'harbor:cover_north_a','cover','[-7,0.65,-9]'::jsonb,100,'explosion');
  IF coalesce((v_duplicate->>'duplicate')::boolean,false) IS NOT TRUE
     OR (v_duplicate->>'revision')::bigint<>v_revision THEN
    RAISE EXCEPTION 'Destroyed cover replay changed the authoritative revision: %',v_duplicate;
  END IF;

  BEGIN
    PERFORM public.bt_damage_destructible(v_match,'harbor:not_in_manifest','cover','[0,0,0]'::jsonb,10,'bullet');
  EXCEPTION WHEN OTHERS THEN
    v_rejected:=SQLERRM='unknown_map_destructible';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Server accepted a destructible not present in the map manifest'; END IF;

  SELECT hp,revision INTO v_hp,v_revision
  FROM public.black_tide_match_destructibles
  WHERE match_id=v_match AND object_id='harbor:cover_north_a';
  IF v_hp<>0 OR v_revision<>2 THEN
    RAISE EXCEPTION 'Authoritative destructible ledger mismatch: hp %, revision %',v_hp,v_revision;
  END IF;
  RAISE NOTICE 'Server map cover damage, destruction, replay idempotency and manifest identity passed';
END;
$map_destructible$;
ROLLBACK;
