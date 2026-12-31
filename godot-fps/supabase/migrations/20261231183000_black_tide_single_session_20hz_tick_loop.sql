DO $unschedule$
DECLARE v_job record;
BEGIN
  FOR v_job IN SELECT jobid FROM cron.job WHERE jobname LIKE 'black-tide-server-tick-%' LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;
END;
$unschedule$;

SELECT cron.schedule(
  'black-tide-server-20hz',
  '1 second',
  $cron_command$
  DO $tick_loop$
  DECLARE
    v_step integer;
    v_started timestamptz;
    v_elapsed double precision;
  BEGIN
    PERFORM set_config('request.jwt.claim.role','service_role',true);
    FOR v_step IN 1..20 LOOP
      v_started:=clock_timestamp();
      PERFORM public.bt_server_tick_all();
      IF v_step<20 THEN
        v_elapsed:=extract(epoch from (clock_timestamp()-v_started));
        IF v_elapsed<0.05 THEN
          PERFORM pg_sleep(0.05-v_elapsed);
        END IF;
      END IF;
    END LOOP;
  END;
  $tick_loop$;
  $cron_command$
);
