# Security review — Igra / Supabase

Date: 2026-12-25  
Repository branch: redesign/portal-foundation  
Supabase project: imlhbhmnmitryhonbqhl (ACTIVE_HEALTHY, eu-west-3)

## What was checked

- Supabase project state, security advisor, Edge Function configuration and source.
- Storage bucket configuration and object count.
- RLS enablement and policies for public-schema tables.
- Browser runtime network boundary and support relay behavior.

## Improvements applied

- The browser fetch wrapper rejects HTTP(S) requests to any origin other than the application origin and the project's Supabase origin. CSP is retained as a second boundary.
- The public client-side Web3Forms key was removed. Support requests use the project server relay.
- quick-endpoint GET no longer reads or returns recent support tickets, player IDs or email addresses from GET. POST enforces a 12 KB body cap, sanitizes fields and applies a best-effort in-memory limit of 3 requests per 10 minutes per IP.
- mail Edge Function now has verify_jwt=true and additionally requires the exact service-role bearer token. It is not intended for direct browser use; request body is capped at 10 KB.
- game-entry remains a read-only public GET/HEAD entry point. It serves only the fixed site/Hello World.html object, injects a same-origin base path and returns 503 while the entry object is absent.
- Storage bucket game-assets is public-read for assets, has a 50 MiB per-object cap and a MIME allowlist. No anonymous upload policy or public object-listing policy was added.

## Outstanding security risks — release blockers

RLS is enabled on the inspected public tables, but several policies are permissive and grant anon or public access with USING (true) and/or WITH CHECK (true):

- chesspro_friends, chesspro_games, chesspro_invites, chesspro_players: anonymous ALL.
- leaderboard: public ALL.
- reviews: public ALL, in addition to separate read/insert policies.
- rooms: multiple overlapping public ALL policies and anonymous read/insert/update policies.
- um_rooms, um_scores: anonymous ALL.
- um_dict: public SELECT/INSERT/UPDATE.
- um_inbox: anonymous SELECT with an unrestricted predicate. This can expose support inbox messages to other players.
- um_reviews: anonymous SELECT/INSERT only.
- um_support: RLS enabled with no public policies (fail closed); service-role relay is the intended writer.

These policies can allow score/room/friend/invite tampering, dictionary poisoning, review modification/deletion and inbox data disclosure. RLS being enabled does not neutralize permissive policies.

The policies were not changed in this pass because the existing clients use these tables for multiplayer, scores, dictionaries and support; changing them without mapping every read/write path could silently break the games. Before public release, implement authenticated ownership/server-side validation or disable the affected online features. At minimum, public inbox reads must be replaced with a per-player authenticated retrieval flow.

## Server publication state

- Bucket game-assets: 0 objects at the last check.
- Manual publisher: .github/workflows/publish-game-server.yml.
- Required GitHub Actions secret: SUPABASE_SERVICE_ROLE_KEY. It must be added in GitHub Settings → Secrets and variables → Actions; never paste its value into chat or client code.
- Until the upload completes and the game-entry function returns HTTP 200, the app is not yet hosted from Supabase. The intentional 503 response is fail-closed.

## Not verified

- No destructive schema changes or RLS policy changes were made.
- No real-device Android/iOS security testing was performed.
- The in-memory rate limits in the support functions are best-effort per Edge Function isolate, not a durable distributed quota.
- This review is not a security certification. The outstanding RLS issues must be resolved before claiming the multiplayer/support backend is production-safe.


## Additional legacy endpoint hardening — 2026-12-25

- Audited all currently deployed Edge Functions. Found a second legacy mail sender under slug `swift-responder` (display name `mail`) with `verify_jwt=false`; it accepted anonymous POSTs and could send SMTP mail using project secrets.
- Searched the active `Hello World.html` client: it references only `quick-endpoint`, not `swift-responder` or `functions/v1/mail`.
- Retired `swift-responder` in place: deployed a no-mail 410 Gone response and enabled gateway JWT verification. Deployment is version 6; verified via Edge Function listing that `verify_jwt=true`.
- No support data, user data, tables or RLS policies were changed by this action. Current client support continues through `quick-endpoint`.
- Rechecked `storage.objects`: bucket `game-assets` still contains 0 objects. The game-entry endpoint therefore remains intentionally unavailable until the server publisher uploads the complete runtime.

## CI update

- On commit `5cbb268524b4c01f5c2e1067a71b9eb32b3001b1`, the mobile multi-file and standalone portal browser suites passed, including 39 catalogue entries, 320px layout, game launch/render/exit, shop/profile/favorites and persistence checks.
- The Durak browser suite failed before launching the browser because the workflow installed Playwright but did not install the pinned Three.js dependency required by the test harness (`require("three")`). This is a CI dependency omission, not a game runtime assertion.
- Fix: install the same pinned Three.js 0.160.0 used by the server vendor pipeline alongside Playwright. The rerun must confirm the Durak test itself.


## Private support inbox client safeguard — 2026-12-25

- The active portal previously fetched the full `um_inbox` table into every browser and only filtered messages by player ID/email in client-side JavaScript. That is not access control: other users' messages could still be observed in network responses or browser memory.
- The active portal now has an empty remote inbox URL list and does not request `um_inbox` or the legacy raw-GitHub inbox mirror. The UI explains that in-app replies are temporarily unavailable and directs the player to the email address used for the support request.
- Added a browser smoke assertion that the client has no remote inbox URLs.
- Important: the database still has the anonymous `um_inbox_read` RLS policy. The client safeguard prevents the current app from making the request, but a direct REST API caller can still read the table. Removing that policy or introducing authenticated per-user delivery remains a separate release blocker; no RLS policy was changed in this pass.
