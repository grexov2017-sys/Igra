# BLACK TIDE authoritative tick worker

Production currently uses the managed Supabase Cron job `black-tide-server-20hz`, installed by migration `20261231182200_black_tide_managed_20hz_tick_schedule.sql`.

The managed job runs 20 authoritative simulation substeps per second inside Postgres. Each substep advances the match tick, applies elapsed status-effect damage, simulates active grenade motion and detonation, and updates server heartbeats. The job calls the service-role-only `bt_server_tick_all` RPC from a privileged Cron session. It is not executed by Android clients.

Verify production scheduling:

```sql
select jobname, schedule, active
from cron.job
where jobname = 'black-tide-server-20hz';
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
where jobid = (select jobid from cron.job where jobname = 'black-tide-server-20hz')
order by start_time desc
limit 10;
```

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
select cron.unschedule('black-tide-server-20hz');
```

The standalone worker is built and exercised separately in CI. The managed Supabase Cron job remains the active production tick source unless explicitly unscheduled.
