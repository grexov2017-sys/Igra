"use strict";
const fs=require("node:fs");
const assert=require("node:assert/strict");
const path=require("node:path");
const file=path.join(__dirname,"..","supabase","migrations","202612220001_universal_presence_and_game_invites.sql");
const sql=fs.readFileSync(file,"utf8");
const checks=[
  ["presence is keyed to Supabase Auth",/user_id uuid primary key references auth\.users\(id\)/],
  ["invite creation binds sender to auth.uid()",/values \(\s*auth\.uid\(\),p_to_user,p_game_key/],
  ["game invites are created only through a server RPC",/grant select on public\.um_game_invites to authenticated/],
  ["direct invite insert policy is absent",/drop policy if exists "sender creates pending invite"[\s\S]*?drop policy if exists "room members read room"/],
  ["direct invite writes are revoked",/revoke all on public\.um_game_invites from anon, authenticated/],
  ["room writes are revoked",/revoke all on public\.um_game_rooms from anon, authenticated/],
  ["multiplayer game allowlist gates invitations",/where game_key = p_game_key and enabled = true/],
  ["invite expiry is fixed by server time",/now\(\)\+interval '90 seconds'/],
  ["only invite participants can read",/from_user = auth\.uid\(\) or to_user = auth\.uid\(\)/],
  ["recipient-only response is enforced",/v_inv\.to_user <> auth\.uid\(\)/],
  ["sender-only cancellation is enforced",/v_inv\.from_user <> auth\.uid\(\)/],
  ["invite row is locked during response",/where id = p_invite_id\s+for update/],
  ["expired invites cannot be accepted",/v_inv\.expires_at <= now\(\)/],
  ["room and both members are created atomically",/insert into public\.um_game_rooms[\s\S]*?insert into public\.um_game_room_members[\s\S]*?update public\.um_game_invites/],
  ["duplicate invites are idempotency constrained",/unique \(from_user,idempotency_key\)/],
  ["RPC execution is restricted to authenticated users",/grant execute on function public\.um_respond_game_invite\(uuid,boolean\) to authenticated/],
  ["migration is transactional",/begin;[\s\S]*commit;\s*$/]
];
for(const [label,re] of checks){assert.match(sql,re,label);}
assert.match(sql,/alter table public\.um_game_invites enable row level security/);
assert.match(sql,/alter table public\.um_presence enable row level security/);
console.log("Universal invites migration contract: auth ownership, participant RLS, locked response, expiry, idempotency, atomic room creation and authenticated RPC grants verified. SQL deployment/runtime behavior still requires Supabase integration tests.");
