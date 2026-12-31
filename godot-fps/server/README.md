# BLACK TIDE authoritative tick worker

Production uses the managed Supabase Edge worker `black-tide-tick-worker`, invoked by the single Cron job `black-tide-managed-edge-20hz` every minute.

The Cron job uses `pg_net` and a Vault-stored HMAC key to invoke the Edge Function. The Edge Function validates a short-lived signed request, claims a 60-second lease, and issues independent service-role RPC transactions to `bt_server_tick_all` at 50 ms intervals for 59 seconds. This keeps match-row locks short and avoids exposing the service-role key to GitHub Actions or Android clients. The lease prevents overlapping workers and rejects replayed requests.

The managed tick RPC advances server match time, applies elapsed status-effect damage, simulates active grenade motion and detonation, and updates the global runtime heartbeat. The server-side worker is independent of player connections; it continues running when no matches are active.

## Production monitoring

Check the scheduled worker:

```sql
select jobname, schedule, active
from cron.job
where jobname = 'black-tide-managed-edge-20hz';
```

Check the global worker heartbeat:

```sql
select tick_calls, tick_rate, heartbeat_at,
       extract(epoch from (clock_timestamp() - heartbeat_at)) * 1000 as heartbeat_age_ms,
       active_matches, last_grenades_detonated,
       worker_lease_until, worker_run_id
from public.black_tide_server_runtime
where id = true;
```

Inspect the latest Edge Function responses:

```sql
select r.request_id, r.requested_at, h.status_code, h.error_msg, h.content
from public.black_tide_tick_worker_requests r
left join net._http_response h on h.id = r.request_id
order by r.requested_at desc
limit 10;
```

## Live ten-player concurrency check

The live Supabase SQL concurrency harness at `godot-fps/tests/sql/black_tide_ten_player_concurrency.sql` was executed against the production project:

- 10 distinct authenticated test users joined one isolated match.
- 10 independent scheduled sessions issued 90 authoritative match RPC commands.
- 90 successful sessions; 0 failed sessions.
- Average server-side command duration: 56.34 ms.
- P95: 108.04 ms; maximum: 125.40 ms.
- All temporary users, match rows, command rows, and load-test Cron jobs were removed.
- Result: passed.

This validates concurrent database/RPC handling for ten authenticated identities. It is not a substitute for a ten-device Godot/ENet network soak test. The GitHub Actions Deno harness additionally measures end-to-end authenticated RPC latency and requires the current project's service-role secret.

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
