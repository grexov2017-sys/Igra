-- Internal worker state and request queues are not client-facing API tables.
-- Keep RLS enabled with no anon/authenticated policies; privileged worker and
-- SECURITY DEFINER functions continue to operate through their existing grants.
ALTER TABLE public.black_tide_server_runtime ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_tick_worker_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.black_tide_load_test_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.black_tide_server_runtime FROM anon, authenticated;
REVOKE ALL ON TABLE public.black_tide_tick_worker_requests FROM anon, authenticated;
REVOKE ALL ON TABLE public.black_tide_load_test_requests FROM anon, authenticated;
