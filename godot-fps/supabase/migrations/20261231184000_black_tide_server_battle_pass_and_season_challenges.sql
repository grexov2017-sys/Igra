CREATE TABLE IF NOT EXISTS public.black_tide_battle_pass_seasons (
  season_id text PRIMARY KEY, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  xp_per_level integer NOT NULL DEFAULT 1000 CHECK (xp_per_level>0),
  max_level integer NOT NULL DEFAULT 50 CHECK (max_level BETWEEN 1 AND 100),
  premium_price_gold integer NOT NULL DEFAULT 300 CHECK (premium_price_gold>=0),
  active boolean NOT NULL DEFAULT true, CHECK (ends_at>starts_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS black_tide_one_active_battle_pass_season
  ON public.black_tide_battle_pass_seasons(active) WHERE active;
INSERT INTO public.black_tide_battle_pass_seasons(season_id,starts_at,ends_at,xp_per_level,max_level,premium_price_gold,active)
VALUES('season01','2026-12-01 00:00:00+00','2027-03-01 00:00:00+00',1000,50,300,true)
ON CONFLICT(season_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.black_tide_battle_pass_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  season_id text NOT NULL REFERENCES public.black_tide_battle_pass_seasons(season_id) ON DELETE CASCADE,
  xp bigint NOT NULL DEFAULT 0 CHECK(xp>=0), premium boolean NOT NULL DEFAULT false,
  claimed_free integer[] NOT NULL DEFAULT '{}', claimed_premium integer[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,season_id)
);
CREATE TABLE IF NOT EXISTS public.black_tide_season_challenge_templates (
  challenge_id text PRIMARY KEY,
  season_id text NOT NULL REFERENCES public.black_tide_battle_pass_seasons(season_id) ON DELETE CASCADE,
  cadence text NOT NULL CHECK(cadence IN ('daily','weekly')),
  kind text NOT NULL CHECK(kind IN ('kills','wins','matches','grenades','headshots')),
  target integer NOT NULL CHECK(target>0),
  reward_credits integer NOT NULL DEFAULT 0 CHECK(reward_credits>=0),
  reward_event_tokens integer NOT NULL DEFAULT 0 CHECK(reward_event_tokens>=0),
  active boolean NOT NULL DEFAULT true
);
INSERT INTO public.black_tide_season_challenge_templates
  (challenge_id,season_id,cadence,kind,target,reward_credits,reward_event_tokens)
VALUES
  ('daily_kills','season01','daily','kills',10,250,1),
  ('daily_headshots','season01','daily','headshots',2,200,1),
  ('daily_match','season01','daily','matches',1,180,1),
  ('daily_grenade','season01','daily','grenades',1,150,1),
  ('weekly_kills','season01','weekly','kills',30,900,3),
  ('weekly_wins','season01','weekly','wins',5,1100,4),
  ('weekly_matches','season01','weekly','matches',5,700,3),
  ('weekly_headshots','season01','weekly','headshots',15,850,3)
ON CONFLICT(challenge_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.black_tide_season_challenge_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  season_id text NOT NULL REFERENCES public.black_tide_battle_pass_seasons(season_id) ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES public.black_tide_season_challenge_templates(challenge_id) ON DELETE CASCADE,
  period_key text NOT NULL, progress integer NOT NULL DEFAULT 0 CHECK(progress>=0),
  claimed boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,season_id,challenge_id,period_key)
);
ALTER TABLE public.black_tide_battle_pass_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_battle_pass_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_season_challenge_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_season_challenge_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.black_tide_battle_pass_seasons,public.black_tide_battle_pass_progress,
  public.black_tide_season_challenge_templates,public.black_tide_season_challenge_progress FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.bt_battle_pass_award(p_user_id uuid,p_xp integer,p_kind text,p_amount integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_season public.black_tide_battle_pass_seasons%rowtype;
  v_template record; v_period_key text; v_now timestamptz:=clock_timestamp();
BEGIN
  SELECT * INTO v_season FROM public.black_tide_battle_pass_seasons
  WHERE active AND starts_at<=v_now AND ends_at>v_now ORDER BY starts_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO public.black_tide_battle_pass_progress(user_id,season_id,xp)
  VALUES(p_user_id,v_season.season_id,greatest(0,coalesce(p_xp,0)))
  ON CONFLICT(user_id,season_id) DO UPDATE SET
    xp=public.black_tide_battle_pass_progress.xp+greatest(0,coalesce(p_xp,0)),updated_at=v_now;
  IF p_kind IS NULL OR p_amount IS NULL OR p_amount<=0 THEN RETURN; END IF;
  FOR v_template IN SELECT * FROM public.black_tide_season_challenge_templates
    WHERE season_id=v_season.season_id AND active AND kind=p_kind
  LOOP
    v_period_key:=CASE v_template.cadence WHEN 'daily'
      THEN to_char(v_now AT TIME ZONE 'UTC','YYYY-MM-DD')
      ELSE to_char(v_now AT TIME ZONE 'UTC','IYYY-"W"IW') END;
    INSERT INTO public.black_tide_season_challenge_progress(user_id,season_id,challenge_id,period_key,progress,updated_at)
    VALUES(p_user_id,v_season.season_id,v_template.challenge_id,v_period_key,least(v_template.target,p_amount),v_now)
    ON CONFLICT(user_id,season_id,challenge_id,period_key) DO UPDATE SET
      progress=least(v_template.target,public.black_tide_season_challenge_progress.progress+p_amount),updated_at=v_now;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION private.bt_battle_pass_kill_progress()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_delta integer;
BEGIN
  v_delta:=NEW.kills-OLD.kills;
  IF v_delta>0 THEN PERFORM private.bt_battle_pass_award(NEW.user_id,50*v_delta,'kills',v_delta); END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS bt_battle_pass_kill_progress ON public.black_tide_match_players;
CREATE TRIGGER bt_battle_pass_kill_progress AFTER UPDATE OF kills ON public.black_tide_match_players
FOR EACH ROW EXECUTE FUNCTION private.bt_battle_pass_kill_progress();

CREATE OR REPLACE FUNCTION private.bt_battle_pass_match_finish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_player record; v_won boolean;
BEGIN
  IF OLD.status='finished' OR NEW.status<>'finished' THEN RETURN NEW; END IF;
  FOR v_player IN SELECT user_id,team,kills FROM public.black_tide_match_players WHERE match_id=NEW.id LOOP
    v_won:=NEW.winner=v_player.team OR NEW.winner=v_player.user_id::text;
    PERFORM private.bt_battle_pass_award(v_player.user_id,150+CASE WHEN v_won THEN 100 ELSE 0 END,'matches',1);
    IF v_won THEN PERFORM private.bt_battle_pass_award(v_player.user_id,0,'wins',1); END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS bt_battle_pass_match_finish ON public.black_tide_matches;
CREATE TRIGGER bt_battle_pass_match_finish AFTER UPDATE OF status ON public.black_tide_matches
FOR EACH ROW EXECUTE FUNCTION private.bt_battle_pass_match_finish();

CREATE OR REPLACE FUNCTION private.bt_battle_pass_grenade_progress()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.bt_battle_pass_award(NEW.owner_user_id,25,'grenades',1);
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS bt_battle_pass_grenade_progress ON public.black_tide_grenade_states;
CREATE TRIGGER bt_battle_pass_grenade_progress AFTER INSERT ON public.black_tide_grenade_states
FOR EACH ROW EXECUTE FUNCTION private.bt_battle_pass_grenade_progress();

CREATE OR REPLACE FUNCTION public.bt_battle_pass_snapshot()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid:=auth.uid(); v_season public.black_tide_battle_pass_seasons%rowtype;
  v_progress public.black_tide_battle_pass_progress%rowtype; v_now timestamptz:=clock_timestamp();
  v_challenges jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode='42501'; END IF;
  SELECT * INTO v_season FROM public.black_tide_battle_pass_seasons
  WHERE active AND starts_at<=v_now AND ends_at>v_now ORDER BY starts_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',true,'active',false); END IF;
  INSERT INTO public.black_tide_battle_pass_progress(user_id,season_id) VALUES(v_uid,v_season.season_id)
  ON CONFLICT(user_id,season_id) DO NOTHING;
  SELECT * INTO v_progress FROM public.black_tide_battle_pass_progress
  WHERE user_id=v_uid AND season_id=v_season.season_id;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',t.challenge_id,'cadence',t.cadence,'kind',t.kind,'target',t.target,
    'credits',t.reward_credits,'event_tokens',t.reward_event_tokens,
    'period_key',CASE WHEN t.cadence='daily' THEN to_char(v_now AT TIME ZONE 'UTC','YYYY-MM-DD')
      ELSE to_char(v_now AT TIME ZONE 'UTC','IYYY-"W"IW') END,
    'progress',coalesce(p.progress,0),'claimed',coalesce(p.claimed,false)
  ) ORDER BY t.cadence,t.challenge_id),'[]'::jsonb) INTO v_challenges
  FROM public.black_tide_season_challenge_templates t
  LEFT JOIN public.black_tide_season_challenge_progress p
    ON p.user_id=v_uid AND p.season_id=t.season_id AND p.challenge_id=t.challenge_id
    AND p.period_key=CASE WHEN t.cadence='daily' THEN to_char(v_now AT TIME ZONE 'UTC','YYYY-MM-DD')
      ELSE to_char(v_now AT TIME ZONE 'UTC','IYYY-"W"IW') END
  WHERE t.season_id=v_season.season_id AND t.active;
  RETURN jsonb_build_object('ok',true,'active',true,'season_id',v_season.season_id,
    'starts_at',v_season.starts_at,'ends_at',v_season.ends_at,'xp',v_progress.xp,
    'level',least(v_season.max_level,1+(v_progress.xp/v_season.xp_per_level)::integer),
    'max_level',v_season.max_level,'xp_per_level',v_season.xp_per_level,'premium',v_progress.premium,
    'premium_price_gold',v_season.premium_price_gold,'claimed_free',to_jsonb(v_progress.claimed_free),
    'claimed_premium',to_jsonb(v_progress.claimed_premium),'challenges',v_challenges);
END;
$function$;

CREATE OR REPLACE FUNCTION public.bt_battle_pass_claim_task(p_challenge_id text,p_period_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid:=auth.uid(); v_season public.black_tide_battle_pass_seasons%rowtype;
  v_template public.black_tide_season_challenge_templates%rowtype;
  v_progress public.black_tide_season_challenge_progress%rowtype;
  v_expected_period text; v_wallet jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode='42501'; END IF;
  SELECT * INTO v_season FROM public.black_tide_battle_pass_seasons
  WHERE active AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_active_season'; END IF;
  SELECT * INTO v_template FROM public.black_tide_season_challenge_templates
  WHERE challenge_id=p_challenge_id AND season_id=v_season.season_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown_season_challenge'; END IF;
  v_expected_period:=CASE WHEN v_template.cadence='daily'
    THEN to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD')
    ELSE to_char(clock_timestamp() AT TIME ZONE 'UTC','IYYY-"W"IW') END;
  IF p_period_key IS DISTINCT FROM v_expected_period THEN RAISE EXCEPTION 'challenge_period_expired'; END IF;
  SELECT * INTO v_progress FROM public.black_tide_season_challenge_progress
  WHERE user_id=v_uid AND season_id=v_season.season_id AND challenge_id=p_challenge_id
    AND period_key=v_expected_period FOR UPDATE;
  IF NOT FOUND OR v_progress.progress<v_template.target THEN RAISE EXCEPTION 'challenge_not_completed'; END IF;
  IF v_progress.claimed THEN RAISE EXCEPTION 'challenge_already_claimed'; END IF;
  UPDATE public.black_tide_season_challenge_progress SET claimed=true,updated_at=now()
  WHERE user_id=v_uid AND season_id=v_season.season_id AND challenge_id=p_challenge_id AND period_key=v_expected_period;
  INSERT INTO public.black_tide_progress(user_id,progress) VALUES(v_uid,'{"credits":0,"gold":0,"event_tokens":0}'::jsonb)
  ON CONFLICT(user_id) DO NOTHING;
  v_wallet:=private.bt_wallet_apply(gen_random_uuid(),v_uid,'season_challenge_reward',v_template.reward_credits,0);
  UPDATE public.black_tide_progress SET progress=jsonb_set(coalesce(progress,'{}'::jsonb),'{event_tokens}',
    to_jsonb(coalesce((progress->>'event_tokens')::integer,0)+v_template.reward_event_tokens),true),updated_at=now()
  WHERE user_id=v_uid;
  RETURN jsonb_build_object('ok',true,'challenge_id',p_challenge_id,'credits',v_template.reward_credits,
    'event_tokens',v_template.reward_event_tokens,'wallet',v_wallet);
END;
$function$;

CREATE OR REPLACE FUNCTION public.bt_battle_pass_unlock_premium()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid:=auth.uid(); v_season public.black_tide_battle_pass_seasons%rowtype;
  v_progress public.black_tide_battle_pass_progress%rowtype; v_wallet jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode='42501'; END IF;
  SELECT * INTO v_season FROM public.black_tide_battle_pass_seasons
  WHERE active AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_active_season'; END IF;
  INSERT INTO public.black_tide_battle_pass_progress(user_id,season_id) VALUES(v_uid,v_season.season_id)
  ON CONFLICT(user_id,season_id) DO NOTHING;
  SELECT * INTO v_progress FROM public.black_tide_battle_pass_progress
  WHERE user_id=v_uid AND season_id=v_season.season_id FOR UPDATE;
  IF v_progress.premium THEN RETURN jsonb_build_object('ok',true,'duplicate',true,'premium',true); END IF;
  INSERT INTO public.black_tide_progress(user_id,progress) VALUES(v_uid,'{"credits":0,"gold":0}'::jsonb)
  ON CONFLICT(user_id) DO NOTHING;
  v_wallet:=private.bt_wallet_apply(gen_random_uuid(),v_uid,'battle_pass_premium_purchase',0,-v_season.premium_price_gold);
  UPDATE public.black_tide_battle_pass_progress SET premium=true,updated_at=now()
  WHERE user_id=v_uid AND season_id=v_season.season_id;
  RETURN jsonb_build_object('ok',true,'premium',true,'wallet',v_wallet);
END;
$function$;

CREATE OR REPLACE FUNCTION public.bt_battle_pass_claim_reward(p_level integer,p_track text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid:=auth.uid(); v_season public.black_tide_battle_pass_seasons%rowtype;
  v_progress public.black_tide_battle_pass_progress%rowtype; v_credits integer:=0; v_gold integer:=0; v_wallet jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'authentication_required' USING errcode='42501'; END IF;
  IF p_level IS NULL OR p_level<1 OR p_track NOT IN ('free','premium') THEN RAISE EXCEPTION 'invalid_battle_pass_claim'; END IF;
  SELECT * INTO v_season FROM public.black_tide_battle_pass_seasons
  WHERE active AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_active_season'; END IF;
  INSERT INTO public.black_tide_battle_pass_progress(user_id,season_id) VALUES(v_uid,v_season.season_id)
  ON CONFLICT(user_id,season_id) DO NOTHING;
  SELECT * INTO v_progress FROM public.black_tide_battle_pass_progress
  WHERE user_id=v_uid AND season_id=v_season.season_id FOR UPDATE;
  IF p_level>least(v_season.max_level,1+(v_progress.xp/v_season.xp_per_level)::integer) THEN RAISE EXCEPTION 'battle_pass_level_locked'; END IF;
  IF p_track='premium' AND NOT v_progress.premium THEN RAISE EXCEPTION 'premium_pass_required'; END IF;
  IF p_track='free' AND p_level=ANY(v_progress.claimed_free) THEN RAISE EXCEPTION 'battle_pass_reward_already_claimed'; END IF;
  IF p_track='premium' AND p_level=ANY(v_progress.claimed_premium) THEN RAISE EXCEPTION 'battle_pass_reward_already_claimed'; END IF;
  IF p_track='free' THEN v_credits:=p_level*50; ELSE v_gold:=p_level*2; END IF;
  INSERT INTO public.black_tide_progress(user_id,progress) VALUES(v_uid,'{"credits":0,"gold":0}'::jsonb)
  ON CONFLICT(user_id) DO NOTHING;
  v_wallet:=private.bt_wallet_apply(gen_random_uuid(),v_uid,'battle_pass_level_reward',v_credits,v_gold);
  IF p_track='free' THEN
    UPDATE public.black_tide_battle_pass_progress SET claimed_free=array_append(claimed_free,p_level),updated_at=now()
    WHERE user_id=v_uid AND season_id=v_season.season_id;
  ELSE
    UPDATE public.black_tide_battle_pass_progress SET claimed_premium=array_append(claimed_premium,p_level),updated_at=now()
    WHERE user_id=v_uid AND season_id=v_season.season_id;
  END IF;
  RETURN jsonb_build_object('ok',true,'level',p_level,'track',p_track,'credits',v_credits,'gold',v_gold,'wallet',v_wallet);
END;
$function$;

REVOKE ALL ON FUNCTION private.bt_battle_pass_award(uuid,integer,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.bt_battle_pass_kill_progress() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.bt_battle_pass_match_finish() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.bt_battle_pass_grenade_progress() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bt_battle_pass_snapshot() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_claim_task(text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_unlock_premium() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.bt_battle_pass_claim_reward(integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_claim_task(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_unlock_premium() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bt_battle_pass_claim_reward(integer,text) TO authenticated;