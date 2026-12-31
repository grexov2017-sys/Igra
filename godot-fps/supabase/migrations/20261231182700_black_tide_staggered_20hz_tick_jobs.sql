DO $schedule$
DECLARE
  v_job record;
  v_step integer;
  v_job_name text;
  v_delay numeric;
  v_command text;
BEGIN
  FOR v_job IN SELECT jobid FROM cron.job WHERE jobname='black-tide-server-20hz' LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;

  FOR v_step IN 0..19 LOOP
    v_job_name:='black-tide-server-tick-'||lpad(v_step::text,2,'0');
    v_delay:=v_step*0.05;
    v_command:=format(
      'DO $tick$ BEGIN PERFORM pg_sleep(%s); PERFORM set_config(''request.jwt.claim.role'',''service_role'',true); PERFORM public.bt_server_tick_all(); END; $tick$;',
      v_delay
    );
    PERFORM cron.schedule(v_job_name,'1 second',v_command);
  END LOOP;
END;
$schedule$;
