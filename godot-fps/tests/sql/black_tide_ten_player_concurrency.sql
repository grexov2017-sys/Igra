-- Run as postgres in the Supabase SQL Editor.
-- Creates ten temporary authenticated users and ten independent pg_cron sessions.
-- Each cron session impersonates one test user only inside its transaction.
-- The script unschedules jobs and removes all temporary data before returning metrics.

CREATE TEMP TABLE bt_load_test_users(user_id uuid PRIMARY KEY);
CREATE TEMP TABLE bt_load_test_context(match_id uuid, room_code text, job_prefix text, tick_start bigint, started_at timestamptz);
CREATE TEMP TABLE bt_load_test_jobs(jobid bigint PRIMARY KEY, jobname text);
CREATE TEMP TABLE bt_load_test_metrics(
  accepted_commands bigint,
  distinct_players bigint,
  successful_sessions bigint,
  failed_sessions bigint,
  average_session_ms numeric,
  p95_session_ms numeric,
  max_session_ms numeric,
  tick_start bigint,
  tick_end bigint,
  elapsed_seconds numeric,
  observed_tick_hz numeric,
  worker_heartbeat_age_ms numeric
);

INSERT INTO bt_load_test_users(user_id)
SELECT gen_random_uuid() FROM generate_series(1,10);

DO $setup$
DECLARE
  v_match uuid;
  v_room text:='BT'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  v_prefix text:='bt-load-'||substr(replace(gen_random_uuid()::text,'-',''),1,8)||'-';
  v_user uuid;
  v_job_name text;
  v_command text;
  v_joined integer;
  v_tick_start bigint;
  v_started_at timestamptz;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  SELECT user_id,'authenticated','authenticated',
    'bt-load-'||replace(user_id::text,'-','')||'@example.invalid','',clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,clock_timestamp(),clock_timestamp()
  FROM bt_load_test_users;

  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES(v_room,(SELECT user_id FROM bt_load_test_users ORDER BY user_id LIMIT 1),'waiting','harbor','free_for_all')
  RETURNING id INTO v_match;

  FOR v_user IN SELECT user_id FROM bt_load_test_users LOOP
    PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);
    PERFORM public.bt_join_match(v_room);
  END LOOP;

  SELECT count(*) INTO v_joined FROM public.black_tide_match_players WHERE match_id=v_match;
  IF v_joined<>10 THEN RAISE EXCEPTION 'expected 10 joined test players, got %',v_joined; END IF;

  UPDATE public.black_tide_matches
  SET status='active',started_at=clock_timestamp(),tick_epoch=clock_timestamp()
  WHERE id=v_match
  RETURNING tick_worker_counter,started_at INTO v_tick_start,v_started_at;

  INSERT INTO bt_load_test_context(match_id,room_code,job_prefix,tick_start,started_at)
  VALUES(v_match,v_room,v_prefix,v_tick_start,v_started_at);

  FOR v_user IN SELECT user_id FROM bt_load_test_users LOOP
    v_job_name:=v_prefix||substr(replace(v_user::text,'-',''),1,8);
    v_command:=
      'DO $player_tick$ DECLARE '||
      'v_user uuid := '||quote_literal(v_user::text)||'::uuid; '||
      'v_match uuid := '||quote_literal(v_match::text)||'::uuid; '||
      'v_position jsonb; v_sequence bigint; v_result jsonb; '||
      'BEGIN '||
      'PERFORM set_config(''request.jwt.claim.sub'',v_user::text,true); '||
      'PERFORM set_config(''request.jwt.claim.role'',''authenticated'',true); '||
      'SELECT position INTO v_position FROM public.black_tide_match_players WHERE match_id=v_match AND user_id=v_user; '||
      'IF NOT FOUND THEN RAISE EXCEPTION ''load_test_player_not_joined''; END IF; '||
      'SELECT coalesce(max(client_seq),0) INTO v_sequence FROM public.black_tide_match_commands WHERE match_id=v_match AND user_id=v_user; '||
      'v_result:=public.bt_match_command(v_match,gen_random_uuid(),v_sequence+1,jsonb_build_object(''kind'',''position'',''player_id'',v_user::text,''position'',v_position,''rotation'',''[0,0,0]''::jsonb)); '||
      'IF coalesce((v_result->>''ok'')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION ''load_test_command_rejected: %'',v_result; END IF; '||
      'END; $player_tick$;';
    PERFORM cron.schedule(v_job_name,'1 second',v_command);
  END LOOP;

  INSERT INTO bt_load_test_jobs(jobid,jobname)
  SELECT jobid,jobname FROM cron.job WHERE jobname LIKE v_prefix||'%';
END;
$setup$;

COMMIT;
SELECT pg_sleep(20);

SELECT cron.unschedule(jobid) FROM bt_load_test_jobs;

INSERT INTO bt_load_test_metrics
SELECT
  (SELECT count(*) FROM public.black_tide_match_commands
   WHERE match_id=(SELECT match_id FROM bt_load_test_context)),
  (SELECT count(DISTINCT user_id) FROM public.black_tide_match_commands
   WHERE match_id=(SELECT match_id FROM bt_load_test_context)),
  (SELECT count(*) FROM cron.job_run_details
   WHERE jobid IN (SELECT jobid FROM bt_load_test_jobs) AND status='succeeded'),
  (SELECT count(*) FROM cron.job_run_details
   WHERE jobid IN (SELECT jobid FROM bt_load_test_jobs)
     AND status='failed' AND coalesce(return_message,'')<>'job canceled'),
  (SELECT round(avg(extract(epoch from (end_time-start_time))*1000)::numeric,2)
   FROM cron.job_run_details
   WHERE jobid IN (SELECT jobid FROM bt_load_test_jobs) AND status='succeeded'),
  (SELECT round(percentile_cont(0.95) within group(order by extract(epoch from (end_time-start_time))*1000)::numeric,2)
   FROM cron.job_run_details
   WHERE jobid IN (SELECT jobid FROM bt_load_test_jobs) AND status='succeeded'),
  (SELECT round(max(extract(epoch from (end_time-start_time))*1000)::numeric,2)
   FROM cron.job_run_details
   WHERE jobid IN (SELECT jobid FROM bt_load_test_jobs) AND status='succeeded'),
  (SELECT tick_start FROM bt_load_test_context),
  (SELECT tick_worker_counter FROM public.black_tide_matches WHERE id=(SELECT match_id FROM bt_load_test_context)),
  (SELECT round(extract(epoch from (clock_timestamp()-started_at))::numeric,2) FROM bt_load_test_context),
  (SELECT round((m.tick_worker_counter-c.tick_start)/greatest(0.01,extract(epoch from (clock_timestamp()-c.started_at)))::numeric,2)
   FROM public.black_tide_matches m CROSS JOIN bt_load_test_context c WHERE m.id=c.match_id),
  (SELECT round(extract(epoch from (clock_timestamp()-m.tick_worker_heartbeat_at))*1000,2)
   FROM public.black_tide_matches m WHERE m.id=(SELECT match_id FROM bt_load_test_context));

DO $cleanup$
DECLARE
  v_match uuid;
BEGIN
  SELECT match_id INTO v_match FROM bt_load_test_context;
  DELETE FROM public.black_tide_grenade_states WHERE match_id=v_match;
  DELETE FROM public.black_tide_match_commands WHERE match_id=v_match;
  DELETE FROM public.black_tide_match_players WHERE match_id=v_match;
  DELETE FROM public.black_tide_matches WHERE id=v_match;
  DELETE FROM auth.users WHERE id IN (SELECT user_id FROM bt_load_test_users);
END;
$cleanup$;

SELECT *,
  accepted_commands>=160 AND distinct_players=10 AND successful_sessions>=160 AND failed_sessions=0
  AND observed_tick_hz BETWEEN 18 AND 22 AND worker_heartbeat_age_ms<1000 AS passed
FROM bt_load_test_metrics;
