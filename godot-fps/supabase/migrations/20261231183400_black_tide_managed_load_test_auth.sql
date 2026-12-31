ALTER TABLE public.black_tide_server_runtime
  ADD COLUMN IF NOT EXISTS last_load_test_timestamp bigint;

CREATE TABLE IF NOT EXISTS public.black_tide_load_test_requests (
  request_id bigint PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON TABLE public.black_tide_load_test_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.black_tide_load_test_requests TO service_role;

CREATE OR REPLACE FUNCTION public.bt_verify_load_test_signature(p_timestamp text,p_signature text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_secret text;
  v_epoch bigint;
  v_expected text;
  v_now timestamptz:=clock_timestamp();
BEGIN
  IF p_timestamp !~ '^[0-9]{10}$' OR p_signature !~ '^[a-f0-9]{64}$' THEN
    RETURN false;
  END IF;
  v_epoch:=p_timestamp::bigint;
  IF abs(extract(epoch from (v_now-to_timestamp(v_epoch))))>30 THEN
    RETURN false;
  END IF;
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name='black_tide_tick_hmac_secret';
  IF v_secret IS NULL THEN RETURN false; END IF;
  v_expected:=encode(extensions.hmac(p_timestamp||':load-test',v_secret,'sha256'),'hex');
  IF v_expected<>lower(p_signature) THEN RETURN false; END IF;

  UPDATE public.black_tide_server_runtime
  SET last_load_test_timestamp=v_epoch
  WHERE id=true
    AND (last_load_test_timestamp IS NULL OR last_load_test_timestamp<v_epoch);
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.bt_verify_load_test_signature(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_verify_load_test_signature(text,text) TO service_role;
