DO $migration$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'black_tide_battle_pass_progress',
    'black_tide_battle_pass_seasons',
    'black_tide_load_test_requests',
    'black_tide_map_destructible_manifest',
    'black_tide_match_commands',
    'black_tide_match_reward_claims',
    'black_tide_season_challenge_progress',
    'black_tide_season_challenge_templates',
    'black_tide_server_runtime',
    'black_tide_tick_worker_requests',
    'um_support'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = v_table
        AND policyname = 'deny_client_access'
    ) THEN
      EXECUTE format(
        'CREATE POLICY deny_client_access ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
        v_table
      );
    END IF;
  END LOOP;
END
$migration$;