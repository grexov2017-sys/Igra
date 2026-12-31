# BLACK TIDE authoritative tick worker

This process must run as a persistent server-side container, not in the Android client.

It calls the service-role-only `bt_server_tick_all` RPC on a 50 ms schedule (20 Hz). The database remains authoritative for match membership, accepted commands, health, ammo and combat results.

Required runtime environment:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never put this in the game client)

Build from this directory:

```sh
docker build -t black-tide-tick-worker .
docker run -d --restart unless-stopped \
  -e SUPABASE_URL="$SUPABASE_URL" \
  -e SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
  black-tide-tick-worker
```

The worker logs periodic tick health. It is intentionally not bundled into the Android app. Deploy it on a persistent container host with outbound HTTPS access to Supabase. Until that deployment is running, the database derives ticks when authenticated match commands arrive; the continuous worker loop is not active.


## Ten-player integration load test

Run the GitHub Actions workflow **BLACK TIDE 10-player load test** manually. Configure repository secrets `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (the project's server-side `service_role` key, not the anon/publishable key). The workflow uses the project URL configured for BLACK TIDE. The workflow builds and starts an isolated tick-worker container, creates ten temporary authenticated users and a temporary FFA match, drives ten concurrent RPC clients, checks the measured 20 Hz simulation counter and heartbeat, then removes the temporary match and users. The service-role key is used only inside the workflow and must never be embedded in the game client.
