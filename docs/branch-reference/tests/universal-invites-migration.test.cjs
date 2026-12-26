"use strict";
const fs=require("node:fs");
const assert=require("node:assert/strict");
const path=require("node:path");
const file=path.join(__dirname,"..","supabase","migrations","202612220001_universal_presence_and_game_invites.sql");
const sql=fs.readFileSync(file,"utf8");
const checks=[
  ["foreign key DO block uses valid dollar quoting",/do \$\$[\s\S]*?end;\s*\$\$;/],
  ["migration has one transaction",/^begin;[\s\S]*^commit;\s*$/m],
  ["presence table has authenticated user identity",/create table if not exists public\.um_presence \([\s\S]*?user_id uuid primary key references auth\.users\(id\)/],
  ["registry table is complete and server-controlled",/create table if not exists public\.um_multiplayer_game_registry \([\s\S]*?enabled boolean not null default false[\s\S]*?\);/],
  ["room table exists before its membership foreign key",/create table if not exists public\.um_game_rooms \([\s\S]*?\);[\s\S]*?create table if not exists public\.um_game_room_members/],
  ["presence room id is constrained to a real room",/add constraint um_presence_room_id_fkey[\s\S]*?references public\.um_game_rooms\(id\)/],
  ["invite table follows room table",/create table if not exists public\.um_game_room_members[\s\S]*?create table if not exists public\.um_game_invites/],
  ["presence direct writes are revoked",/revoke all on public\.um_presence from anon, authenticated/],
  ["presence grants read-only access",/grant select on public\.um_presence to authenticated/],
  ["presence reads are limited to self or shared room",/create policy "presence read self or shared room" on public\.um_presence[\s\S]*?user_id = auth\.uid\(\)[\s\S]*?from public\.um_game_room_members m[\s\S]*?m\.user_id = auth\.uid\(\)/],
  ["presence cannot be directly inserted or updated",/drop policy if exists "presence insert own"[\s\S]*?drop policy if exists "presence update own"/],
  ["presence RPC derives duel room from server membership",/create or replace function public\.um_set_presence[\s\S]*?from public\.um_game_room_members m[\s\S]*?join public\.um_game_rooms r on r\.id=m\.room_id/],
  ["presence RPC rejects client-forged duel and offline states",/p_state not in \('online','lobby','opening_game','playing'\)/],
  ["presence RPC validates game key and playing state",/p_state = 'playing' and p_game_key is null/],
  ["presence RPC is executable only by authenticated users",/grant execute on function public\.um_set_presence\(text,text,text\) to authenticated/],
  ["invite creation binds sender to auth.uid()",/values \(\s*auth\.uid\(\),p_to_user,p_game_key/],
  ["busy players cannot create new invites",/create or replace function public\.um_create_game_invite[\s\S]*?from public\.um_game_room_members[\s\S]*?one of the players is already in an active game/],
  ["game invites are created only through a server RPC",/grant select on public\.um_game_invites to authenticated/],
  ["direct invite insert policy is absent",/drop policy if exists "invite participants read"[\s\S]*?drop policy if exists "room members read room"/],
  ["direct invite writes are revoked",/revoke all on public\.um_game_invites from anon, authenticated/],
  ["room writes are revoked",/revoke all on public\.um_game_rooms from anon, authenticated/],
  ["multiplayer allowlist gates invitations",/where game_key = p_game_key and enabled = true/],
  ["chess stays disabled until authoritative moves exist",/values \('chess',false\)/],
  ["invite expiry is fixed by server time",/now\(\)\+interval '90 seconds'/],
  ["only invite participants can read",/from_user = auth\.uid\(\) or to_user = auth\.uid\(\)/],
  ["recipient-only response is enforced",/v_inv\.to_user <> auth\.uid\(\)/],
  ["sender-only cancellation is enforced",/v_inv\.from_user <> auth\.uid\(\)/],
  ["invite row is locked during response",/where id = p_invite_id\s+for update/],
  ["expired invites cannot be accepted",/v_inv\.expires_at <= now\(\)/],
  ["accepted invite activates the room",/insert into public\.um_game_rooms\(game_key,created_by,status\)[\s\S]*?values \(v_inv\.game_key,v_inv\.from_user,'active'\)/],
  ["room and both members are created atomically",/insert into public\.um_game_rooms[\s\S]*?insert into public\.um_game_room_members[\s\S]*?update public\.um_game_invites/],
  ["accepting a duel cancels competing pending invites",/Joining a duel invalidates all other outstanding challenges[\s\S]*?status=\x27pending\x27[\s\S]*?from_user in \(v_inv\.from_user,v_inv\.to_user\)[\s\S]*?to_user in \(v_inv\.from_user,v_inv\.to_user\)/],
  ["one active room per player is enforced by unique membership index",/create unique index if not exists um_game_room_members_one_active_room_idx[\s\S]*?on public\.um_game_room_members\(user_id\)/],
  ["acceptance checks existing active membership before room creation",/one of the players is already in an active game[\s\S]*?insert into public\.um_game_rooms/],
  ["membership race is handled by unique violation",/exception when unique_violation then[\s\S]*?one of the players is already in an active game/],
  ["room exit is membership-authorized and closes the room",/create or replace function public\.um_leave_game_room[\s\S]*?only room members may leave[\s\S]*?set status='closed'[\s\S]*?delete from public\.um_game_room_members[\s\S]*?set room_id=null,current_game_key=null,state='online'/],
  ["room exit RPC is granted to authenticated users",/grant execute on function public\.um_leave_game_room\(uuid\) to authenticated/],
  ["room exit RPC uses valid dollar quoting",/create or replace function public\.um_leave_game_room\(p_room_id uuid\)[\s\S]*?as \$\$[\s\S]*?end;\s*\$\$/],
  ["invite acceptance rechecks the server game allowlist",/if not exists \(\s*select 1 from public\.um_multiplayer_game_registry\s*where game_key=v_inv\.game_key and enabled=true\s*\) then[\s\S]*?game is no longer enabled for multiplayer/],
  ["duplicate invites are idempotency constrained",/unique \(from_user,idempotency_key\)/],
  ["RPC execution is restricted to authenticated users",/grant execute on function public\.um_respond_game_invite\(uuid,boolean\) to authenticated/],
  ["all server-owned tables have RLS enabled",/alter table public\.um_presence enable row level security[\s\S]*?alter table public\.um_game_invites enable row level security[\s\S]*?alter table public\.um_game_rooms enable row level security[\s\S]*?alter table public\.um_game_room_members enable row level security/]
];
for(const [label,re] of checks) assert.match(sql,re,label);
assert.equal((sql.match(/^begin;$/gm)||[]).length,1,"exactly one transaction begins");
assert.equal((sql.match(/^commit;$/gm)||[]).length,1,"exactly one transaction commits");
assert.doesNotMatch(sql,/create table if not exists public\.um_multiplayer_game_registry \(\s*game_key[^;]*?\n\s*id uuid/,"no truncated registry declaration");
assert.doesNotMatch(sql,/grant [^;]*\b(insert|update|all)\b[^;]*on public\.um_presence to authenticated/,"clients cannot write presence directly");
assert.match(sql,/grant execute on function public\.um_set_presence\(text,text,text\) to authenticated/);
console.log("Universal invites migration structure and security contract verified. Live Supabase SQL/runtime behavior still requires integration tests.");
