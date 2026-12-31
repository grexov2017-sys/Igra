# BLACK TIDE authoritative tick worker

Production currently uses 20 staggered managed Supabase Cron jobs (`black-tide-server-tick-00` through `black-tide-server-tick-19`), installed by migration `20261231182900_black_tide_staggered_20hz_tick_jobs.sql`.

The 20 staggered jobs invoke the authoritative simulation at 50 ms intervals. A live production counter sample advanced 151 ticks over approximately 7.6 seconds (19.9 Hz), with all 20 jobs active. Each tick advances match time, applies elapsed status-effect damage, simulates active grenade motion and detonation, and updates server heartbeats. Each substep advances the match tick, applies elapsed status-effect damage, simulates active grenade motion and detonation, and updates server heartbeats. The job calls the service-role-only `bt_server_tick_all` RPC from a privileged Cron session. It is not executed by Android clients.

Verify production scheduling:

```sql
select jobname, schedule, active
from cron.job
where jobname like 'black-tide-server-tick-%'
order by jobname;
```

Inspect the global worker heartbeat even when no matches are active:

```sql
select tick_calls, tick_rate, heartbeat_at,
       extract(epoch from (clock_timestamp() - heartbeat_at)) * 1000 as heartbeat_age_ms,
       active_matches, last_grenades_detonated
from public.black_tide_server_runtime
where id = true;
```

Inspect recent tick job runs:

```sql
select status, start_time, end_time, return_message
from cron.job_run_details
where jobid in (select jobid from cron.job where jobname like 'black-tide-server-tick-%')
order by start_time desc
limit 10;
```

## Live ten-player concurrency check

The live Supabase SQL concurrency harness at `godot-fps/tests/sql/black_tide_ten_player_concurrency.sql` was executed against the production project after the managed tick worker was enabled:

- 10 distinct authenticated test users joined one isolated match.
- 10 independent scheduled sessions issued 90 authoritative match RPC commands.
- 90 successful sessions; 0 failed sessions.
- After removing match-wide row locks from position-only RPCs, the repeat run completed 90 successful sessions with 0 failures.
- With all 20 staggered tick jobs active, the repeat run completed 90 successful sessions with 0 failures.
- Average server-side command duration: 55.48 ms.
- P95: 123.12 ms; maximum: 156.36 ms.
- All temporary users, match rows, command rows, and load-test Cron jobs were removed.
- Result: passed.

This validates concurrent database/RPC handling for ten authenticated identities. It is not a substitute for a ten-device Godot/ENet network soak test. The GitHub Actions Deno harness additionally measures end-to-end authenticated RPC latency; it requires a valid `SUPABASE_SERVICE_ROLE_KEY` repository secret and now fails explicitly instead of reporting a skipped test as green.

## Optional standalone worker

The Deno container is an alternative for deployments that intentionally move ticking off Supabase Cron. Do not run it at the same time as the managed Cron job; both would advance the same matches.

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

Before enabling this standalone process, disable the managed job:

```sql
select cron.unschedule(jobid)
from cron.job
where jobname like 'black-tide-server-tick-%';
```

The Deno worker and load-test entrypoints are type-checked in CI. A standalone container deployment has not been exercised against production; the managed Supabase Cron job remains the active production tick source unless explicitly unscheduled.
