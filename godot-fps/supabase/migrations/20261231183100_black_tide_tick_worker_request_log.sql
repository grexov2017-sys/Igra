CREATE TABLE IF NOT EXISTS public.black_tide_tick_worker_requests (
  request_id bigint PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON TABLE public.black_tide_tick_worker_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.black_tide_tick_worker_requests TO service_role;
