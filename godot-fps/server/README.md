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

The previous direct-Postgres Cron loop and the 20-job staggered experiment are superseded and unscheduled. The worker issues service-role RPC calls on a 50 ms target cadence; the database preserves fractional elapsed time in a fixed-step accumulator, so logical simulation ticks are not lost when an HTTP call arrives a little late. A completed worker run recorded zero RPC errors. The current production path is one Cron request plus one leased Edge Function worker.

## Live ten-player concurrency check

The live Supabase SQL harness at `godot-fps/tests/sql/black_tide_ten_player_concurrency.sql` was executed while the managed Edge Function worker was ticking an active match:

- 10 distinct authenticated test users joined one isolated match.
- 10 independent scheduled sessions issued 183 authoritative match RPC commands over 20.10 seconds.
- 183 successful sessions; 0 failed sessions.
- Average server-side command duration: 38.72 ms.
- P95: 120.05 ms; maximum: 167.59 ms.
- The active match advanced 400 fixed-step simulation ticks over 20.10 seconds: 19.90 Hz.
- Worker heartbeat age at test completion: 137.57 ms.
- All temporary users, match rows, command rows, and load-test Cron jobs were removed.
- Result: passed.

A second, authenticated HTTP load test was also run through the Vault-HMAC-protected `black-tide-ten-player-load-test` Edge Function:

- 10 real Supabase Auth users, each with its own user access token.
- 600 position RPC commands (60 per player), 0 failed commands.
- 92.27 commands/second; average latency 33.62 ms; P95 55.28 ms; maximum 296.56 ms.
- 6.503 seconds total; 0 cleanup errors.
- The test returned HTTP 200 and deleted all temporary accounts and match data.

This validates concurrent database/RPC handling for ten authenticated identities under the live tick worker. It is not a substitute for a ten-device Godot/ENet network soak test. The GitHub Actions Deno harness remains a separate manual path and requires a valid `SUPABASE_SERVICE_ROLE_KEY` repository secret. The live HMAC-protected Edge harness above avoids exposing that key to GitHub.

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

The Deno worker and load-test entrypoints are type-checked in CI. The standalone container has not been built or deployed in CI; the managed Edge worker is the active production tick source.
