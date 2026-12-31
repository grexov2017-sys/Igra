CREATE OR REPLACE FUNCTION public.bt_claim_tick_worker(p_timestamp text, p_duration_ms integer, p_signature text)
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
  SET worker_lease_until=v_now+interval '59.5 seconds',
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
$function$
;
REVOKE ALL ON FUNCTION public.bt_claim_tick_worker(text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_claim_tick_worker(text,integer,text) TO service_role;
