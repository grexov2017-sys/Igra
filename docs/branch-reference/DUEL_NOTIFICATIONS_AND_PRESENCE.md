# Universal game presence and duel notifications

Status: implementation plan + first client-side correction; generic duel invitations are NOT yet live.

## Required player experience
- A player appears online with a clear state: in lobby, opening a game, playing a named game, in a duel, or offline.
- When a player opens a game, friends may see a small non-blocking state update. When they leave/close the game, friends receive the corresponding state change; closing a game must not be confused with leaving the portal.
- A duel invitation must create a visible popup even if the recipient is currently playing a different mini-game. The popup identifies sender and game, and offers Accept / Decline.
- Accepting opens the invited game and joins the same server room. Declining or expiration updates the sender. Duplicate delivery must not show duplicate popups.
- The invite is delivered while the app is in foreground. If the browser is backgrounded, show an in-app notification on return; native push requires a separately configured push provider and user permission.
- Apply the same invitation UX to chess and every mini-game that supports multiplayer. Do not imply single-player games have network duel support until their server game adapter exists.

## Existing state and first correction
- Chess already has `chesspro_invites` and a popup, but polling previously ran only while chess was open. The poll is now global to the portal module, so an existing chess challenge can be surfaced while another mini-game is open.
- This does not add generic invitations for other games and does not change move authority. The old chess client still uses a local profile PID; this is not authenticated identity.

## Server contract required before generic rollout
Use authenticated Supabase identities (no Google login requirement; anonymous Auth may be used if enabled) and server-side authorization. Never trust a client-supplied PID as identity.
- `um_presence`: auth user id, nickname, current game key, room id (nullable), state, last_seen, updated_at. Presence is ephemeral; stale rows expire.
- `um_game_invites`: id, from_user, to_user, game_key, room_id (nullable until accepted), status (pending/accepted/declined/expired/cancelled), created_at, expires_at, responded_at, idempotency_key.
- RLS: players can update only their own presence; read invites only as sender or recipient; only recipient can accept/decline; sender can cancel. A server-side RPC/Edge Function creates the room and atomically accepts invite.
- Realtime broadcasts are notifications only. Persisted invite status is source of truth; clients refresh after reconnect.
- Unique/idempotency protection prevents duplicate invites and duplicate room creation. Expired invites cannot be accepted.
- Game-specific server adapters validate all moves/actions and room membership. Never open a client-only duel as if it were a server-synchronized match.

## Acceptance checks
1. Receive chess challenge on portal menu, in another mini-game, and after returning from a background tab.
2. Receive one invite only once even if Realtime and polling both deliver it.
3. Accept opens the right game and joins the same room on both devices; decline and expiry update both players.
4. Opening/closing a game changes presence state without incorrectly marking the player offline.
5. Closing the tab marks offline by stale-presence expiry; reconnect restores latest state.
6. Test Android viewport and touch targets; notification must not cover critical controls and can be dismissed.
7. Verify authorization/RLS and server-side room validation before enabling non-chess duel buttons.


## Repository migration added (2026-12-22)
- Added `supabase/migrations/202612220001_universal_presence_and_game_invites.sql`.
- It defines authenticated presence, generic invite records with idempotency keys and expiry, private duel-room/member records, participant-only invite reads, and recipient/sender RPCs for accept/decline and cancel. Room membership is created atomically by the recipient response RPC.
- Accepting a pending invite locks the invite row, checks recipient and expiry, then creates one room and both memberships in the same transaction. The function returns the existing status on repeat response, preventing a second room from being created.
- This migration is committed to GitHub only. It has NOT been applied to the user's Supabase project. Do not claim presence or generic invites are live until the migration is applied and tested against the actual Supabase Auth configuration and RLS.
- This migration provides presence/invitation/room membership only. It does NOT implement authoritative game moves, game-specific validators, push notifications, or non-chess multiplayer adapters.


### Security hardening follow-up
- Invite creation is now server-RPC-only: authenticated clients no longer receive direct INSERT permission on `um_game_invites`.
- Added a server-controlled `um_multiplayer_game_registry` allowlist. No game (including chess) is enabled initially; enable a game only after its authoritative server adapter is implemented and tested. Clients cannot read or modify the registry.
- `um_create_game_invite` derives sender identity from `auth.uid()`, enforces a 90-second expiry using server time, and uses the caller's idempotency UUID to return the same invitation on retries. Reusing the key with different recipient/game data is rejected.
- This is safer than accepting arbitrary client-supplied game keys or client timestamps. It remains a repository migration and is not deployed to Supabase.

- Follow-up privilege hardening: the migration explicitly revokes all direct table privileges on invite, room, membership and registry tables from `anon` and `authenticated`, then grants only the required read access. The old direct-insert invite policy is removed; creation must use `um_create_game_invite`.


### Migration integrity correction (2026-12-22)
- A source audit found the first migration draft had a truncated table declaration and misplaced SQL fragments; it was replaced with a complete ordered schema, explicit room foreign-key constraint, and the same locked/idempotent RPC contract.
- The migration test now checks table ordering, required constraints, disabled-by-default multiplayer, RLS/grants, atomic room creation, and transaction boundaries. The CI run must pass this updated test before the migration is considered verified.
- Multiplayer registry rows are deliberately disabled by default (including chess). This prevents creating a duel room that has no server-authoritative game engine behind it.


### Presence write hardening (2026-12-22)
- Direct client INSERT/UPDATE on `um_presence` is revoked; authenticated clients have read-only table access.
- Added authenticated `um_set_presence(p_nickname,p_game_key,p_state)` RPC. It accepts only `online`, `lobby`, `opening_game`, and `playing`; it rejects client attempts to set `in_duel` or `offline`.
- The RPC derives active duel state and room/game identifiers from server-side room membership. The client cannot supply a room id.
- This remains an unapplied migration. SQL structure tests do not replace execution against a staging Supabase project.


### Room lifecycle follow-up (2026-12-22)
- Accepting a valid invitation now creates the room directly in `active` state.
- Added `um_leave_game_room(room_id)`: only a room member can end the room; the RPC closes it, removes its memberships, and resets both participants' presence to `online` atomically.
- Added source-level regression checks for activation, member-only exit, presence cleanup and authenticated execution. Live Supabase integration is still required before enabling any game.
