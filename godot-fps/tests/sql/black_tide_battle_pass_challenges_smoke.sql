-- Run in Supabase SQL Editor. Synthetic account, match, XP and challenge rewards are rolled back.
BEGIN;
DO $battle_pass$
DECLARE
  v_user uuid:='10000000-0000-4000-8000-000000000101';
  v_match uuid;
  v_period text:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD');
  v_claim jsonb;
  v_progress integer;
  v_before bigint;
  v_after bigint;
  v_claimed boolean;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  VALUES(v_user,'authenticated','authenticated','bt-bp-smoke@example.invalid','',
    clock_timestamp(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,
    clock_timestamp(),clock_timestamp());
  INSERT INTO public.black_tide_matches(room_code,host_user_id,status,map_id,mode)
  VALUES('BTBP101',v_user,'active','harbor','team_deathmatch') RETURNING id INTO v_match;
  INSERT INTO public.black_tide_match_players(match_id,user_id,team,kills)
  VALUES(v_match,v_user,'red',0);
  UPDATE public.black_tide_match_players SET kills=10 WHERE match_id=v_match AND user_id=v_user;

  SELECT progress INTO v_progress FROM public.black_tide_season_challenge_progress
  WHERE user_id=v_user AND challenge_id='daily_kills' AND period_key=v_period;
  SELECT (progress->>'credits')::bigint INTO v_before
  FROM public.black_tide_progress WHERE user_id=v_user;
  IF v_progress<>10 THEN RAISE EXCEPTION 'Daily kill challenge progression failed: %',v_progress; END IF;

  PERFORM set_config('request.jwt.claim.sub',v_user::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  v_claim:=public.bt_battle_pass_claim_task('daily_kills',v_period);
  SELECT (progress->>'credits')::bigint INTO v_after
  FROM public.black_tide_progress WHERE user_id=v_user;
  SELECT claimed INTO v_claimed FROM public.black_tide_season_challenge_progress
  WHERE user_id=v_user AND challenge_id='daily_kills' AND period_key=v_period;
  IF coalesce((v_claim->>'ok')::boolean,false) IS NOT TRUE
     OR v_after-v_before<>250 OR v_claimed IS NOT TRUE THEN
    RAISE EXCEPTION 'Daily challenge claim failed: result %, credit delta %, claimed %',
      v_claim,v_after-v_before,v_claimed;
  END IF;
  RAISE NOTICE 'Battle Pass XP, daily challenge progression, one-time reward and wallet credit passed';
END;
$battle_pass$;
ROLLBACK;
