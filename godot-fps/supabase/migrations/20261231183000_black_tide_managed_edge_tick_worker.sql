CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

ALTER TABLE public.black_tide_server_runtime
  ADD COLUMN IF NOT EXISTS worker_lease_until timestamptz,
  ADD COLUMN IF NOT EXISTS worker_run_id uuid,
  ADD COLUMN IF NOT EXISTS last_worker_timestamp bigint;

DO $vault$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name='black_tide_tick_hmac_secret') THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32),'hex'),
      'black_tide_tick_hmac_secret',
      'HMAC key for the managed BLACK TIDE 20 Hz tick worker',
      NULL
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name='black_tide_project_url') THEN
    PERFORM vault.create_secret(
      'https://imlhbhmnmitryhonbqhl.supabase.co',
      'black_tide_project_url',
      'Supabase project URL for the managed BLACK TIDE tick worker',
      NULL
    );
  END IF;
END;
$vault$;

CREATE OR REPLACE FUNCTION public.bt_claim_tick_worker(p_timestamp text,p_duration_ms integer,p_signature text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_secret text;
  v_epoch bigint;
  v_expected text;
  v_run_id uuid;
  v_now timestamptz:=clock_timestamp();
BEGIN
  IF p_timestamp !~ '^[0-9]{10}$' OR p_signature !~ '^[a-f0-9]{64}$'
    OR p_duration_ms<1000 OR p_duration_ms>59000 THEN
    RETURN jsonb_build_object('ok',false,'reason','invalid_worker_signature');
  END IF;
  v_epoch:=p_timestamp::bigint;
  IF abs(extract(epoch from (v_now-to_timestamp(v_epoch))))>30 THEN
    RETURN jsonb_build_object('ok',false,'reason','worker_signature_expired');
  END IF;
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name='black_tide_tick_hmac_secret';
  IF v_secret IS NULL THEN
    RETURN jsonb_build_object('ok',false,'reason','worker_secret_missing');
  END IF;
  v_expected:=encode(extensions.hmac(p_timestamp||':'||p_duration_ms::text,v_secret,'sha256'),'hex');
  IF v_expected<>lower(p_signature) THEN
    RETURN jsonb_build_object('ok',false,'reason','worker_signature_invalid');
  END IF;

  INSERT INTO public.black_tide_server_runtime(id,tick_calls,heartbeat_at,tick_rate)
  VALUES(true,0,v_now,20)
  ON CONFLICT(id) DO NOTHING;

  UPDATE public.black_tide_server_runtime
  SET worker_lease_until=v_now+interval '60 seconds',
      worker_run_id=gen_random_uuid(),
      last_worker_timestamp=v_epoch
  WHERE id=true
    AND (worker_lease_until IS NULL OR worker_lease_until<v_now)
    AND (last_worker_timestamp IS NULL OR last_worker_timestamp<v_epoch)
  RETURNING worker_run_id INTO v_run_id;

  IF v_run_id IS NULL THEN
    RETURN jsonb_build_object('ok',false,'reason','worker_lease_or_replay_rejected');
  END IF;
  RETURN jsonb_build_object('ok',true,'run_id',v_run_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.bt_release_tick_worker(p_run_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_released boolean;
BEGIN
  UPDATE public.black_tide_server_runtime
  SET worker_lease_until=NULL,worker_run_id=NULL
  WHERE id=true AND worker_run_id=p_run_id;
  v_released:=FOUND;
  RETURN jsonb_build_object('ok',v_released);
END;
$function$;

REVOKE ALL ON FUNCTION public.bt_claim_tick_worker(text,integer,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bt_release_tick_worker(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_claim_tick_worker(text,integer,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.bt_release_tick_worker(uuid) TO service_role;

DO $schedule$
DECLARE
  v_job record;
BEGIN
  FOR v_job IN SELECT jobid FROM cron.job
    WHERE jobname='black-tide-server-20hz'
       OR jobname LIKE 'black-tide-server-tick-%'
  LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;
END;
$schedule$;

SELECT cron.schedule(
  'black-tide-managed-edge-20hz',
  '* * * * *',
  $cron_command$
  DO $invoke$
  DECLARE
    v_timestamp text:=floor(extract(epoch from clock_timestamp()))::bigint::text;
    v_secret text;
    v_project_url text;
    v_signature text;
    v_request_id bigint;
  BEGIN
    SELECT decrypted_secret INTO v_secret
    FROM vault.decrypted_secrets WHERE name='black_tide_tick_hmac_secret';
    SELECT decrypted_secret INTO v_project_url
    FROM vault.decrypted_secrets WHERE name='black_tide_project_url';
    v_signature:=encode(extensions.hmac(v_timestamp||':59000',v_secret,'sha256'),'hex');
    v_request_id:=net.http_post(
      url:=v_project_url||'/functions/v1/black-tide-tick-worker',
      headers:=jsonb_build_object(
        'Content-Type','application/json',
        'x-black-tide-timestamp',v_timestamp,
        'x-black-tide-signature',v_signature
      ),
      body:=jsonb_build_object('duration_ms',59000),
      timeout_milliseconds:=65000
    );
    INSERT INTO public.black_tide_tick_worker_requests(request_id,requested_at)
    VALUES(v_request_id,clock_timestamp())
    ON CONFLICT(request_id) DO NOTHING;
  END;
  $invoke$;
  $cron_command$
);
