# BLACK TIDE authoritative tick worker

Production uses one managed Supabase Cron job, `black-tide-managed-edge-20hz`, which invokes the deployed `black-tide-tick-worker` Edge Function once per minute. The Edge Function acquires a short-lived, HMAC-authenticated lease from Vault, then calls the server-only tick RPC on a 50 ms cadence for 59 seconds. The lease prevents overlapping workers and is released on normal completion.

The worker is not executed by Android clients. Its HMAC secret and project URL are stored in Supabase Vault; the service-role key remains inside the Edge Function runtime. The function is deployed with JWT verification disabled because the request is authenticated by the timestamped HMAC claim, which the database verifies before issuing a worker lease.

Verify the managed schedule:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'black-tide-managed-edge-20hz';
```

Inspect the global worker heartbeat:

```sql
select tick_calls, tick_rate, heartbeat_at,
       extract(epoch from (clock_timestamp() - heartbeat_at)) * 1000 as heartbeat_age_ms,
       active_matches, last_grenades_detonated, worker_lease_until
from public.black_tide_server_runtime
where id = true;
```

Inspect Edge Function invocations and their HTTP responses:

```sql
select r.request_id, r.requested_at, n.status_code, n.error_msg, n.content
from public.black_tide_tick_worker_requests r
left join net._http_response n on n.id = r.request_id
order by r.requested_at desc
limit 10;
```

The previous direct-Postgres Cron loop and the 20-job staggered experiment are superseded and unscheduled. The latest completed production worker response recorded 1,146 ticks in 59.054 seconds with zero RPC errors (19.41 Hz); consecutive minute-boundary invocations succeeded. The current production path is one Cron request plus one leased Edge Function worker.

## Live ten-player concurrency check

The live Supabase SQL harness at `godot-fps/tests/sql/black_tide_ten_player_concurrency.sql` was executed while the managed Edge Function worker was ticking an active match:

- 10 distinct authenticated test users joined one isolated match.
- 10 independent scheduled sessions issued 180 authoritative match RPC commands over 20.10 seconds.
- 180 successful sessions; 0 failed sessions.
- Average server-side command duration: 37.89 ms.
- P95: 105.84 ms; maximum: 201.24 ms.
- The active match advanced 392 simulation ticks over 20.10 seconds: 19.50 Hz.
- Worker heartbeat age at test completion: 102.88 ms.
- All temporary users, match rows, command rows, and load-test Cron jobs were removed.
- Result: passed.

This validates concurrent database/RPC handling for ten authenticated identities under the live tick worker. It is not a substitute for a ten-device Godot/ENet network soak test. The GitHub Actions Deno harness additionally measures end-to-end authenticated RPC latency; it requires a valid `SUPABASE_SERVICE_ROLE_KEY` repository secret and fails explicitly if that secret is missing or rejected.

## Optional standalone worker

The Deno container is an alternative for deployments that intentionally move ticking off the managed Edge worker. Do not run it at the same time as the managed Cron job; both would advance the same matches.

Required environment:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never put it in the game client)

Build and run:

```sh
docker build -t black-tide-tick-worker .
docker run -d --restart unless-stopped \
  -e SUPABASE_URL="$SUPABASE_URL" \
  -e SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
  black-tide-tick-worker
```

Before enabling this standalone process, disable the managed Edge worker:

```sql
select cron.unschedule(jobid)
from cron.job
where jobname = 'black-tide-managed-edge-20hz';
```

The standalone container is built and type-checked in CI. The managed Edge worker is the active production tick source.
