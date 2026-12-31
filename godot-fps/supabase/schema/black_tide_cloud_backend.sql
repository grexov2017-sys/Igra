-- BLACK TIDE cloud backend schema snapshot.
-- Tables use RLS; privileged match RPCs validate auth.uid() and host ownership.

create extension if not exists pgcrypto;

create table if not exists public.black_tide_matches (
 id uuid primary key default gen_random_uuid(),
 room_code text not null unique,
 host_user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'waiting' check(status in ('waiting','active','finished','cancelled')),
 map_id text not null default 'shlyuz',
 mode text not null default 'team_deathmatch',
 blue_score integer not null default 0 check(blue_score>=0),
 red_score integer not null default 0 check(red_score>=0),
 winner text check(winner in ('blue','red','draw')),
 state jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 started_at timestamptz,
 finished_at timestamptz
);

create table if not exists public.black_tide_match_players (
 match_id uuid not null references public.black_tide_matches(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 team text not null check(team in ('blue','red')),
 ready boolean not null default false,
 weapon_id text not null default 'BT-AR01',
 skin_id text not null default '',
 position jsonb not null default '[0,0,0]'::jsonb,
 position_initialized boolean not null default false,
 rotation jsonb not null default '[0,0,0]'::jsonb,
 animation text not null default 'idle',
 health numeric not null default 100 check(health between 0 and 100),
 armor numeric not null default 100 check(armor between 0 and 100),
 last_shot_at timestamptz,
 last_hit_at timestamptz,
 last_event_at timestamptz not null default now(),
 kills integer not null default 0,
 deaths integer not null default 0,
 joined_at timestamptz not null default now(),
 primary key(match_id,user_id)
);
create index if not exists bt_match_players_user_idx on public.black_tide_match_players(user_id);
create index if not exists bt_matches_host_idx on public.black_tide_matches(host_user_id);

create table if not exists public.black_tide_clans (
 id uuid primary key default gen_random_uuid(),
 name text not null unique check(char_length(name) between 3 and 32),
 tag text not null unique check(tag ~ '^[A-Z0-9]{2,5}$'),
 emblem text not null default 'default',
 owner_user_id uuid not null references auth.users(id),
 cups bigint not null default 0 check(cups>=0),
 created_at timestamptz not null default now()
);
create index if not exists bt_clan_cups_idx on public.black_tide_clans(cups desc);
create index if not exists bt_clans_owner_idx on public.black_tide_clans(owner_user_id);

create table if not exists public.black_tide_clan_members (
 clan_id uuid not null references public.black_tide_clans(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','officer','member')),
 joined_at timestamptz not null default now(),
 primary key(clan_id,user_id),
 unique(user_id)
);

create table if not exists public.black_tide_clan_chat (
 id bigint generated always as identity primary key,
 clan_id uuid not null references public.black_tide_clans(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 500),
 created_at timestamptz not null default now()
);
create index if not exists bt_clan_chat_idx on public.black_tide_clan_chat(clan_id,created_at desc);
create index if not exists bt_clan_chat_user_idx on public.black_tide_clan_chat(user_id);
grant usage,select on sequence public.black_tide_clan_chat_id_seq to authenticated;

create table if not exists public.black_tide_friends (
 requester_id uuid not null references auth.users(id) on delete cascade,
 addressee_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','blocked')),
 created_at timestamptz not null default now(),
 primary key(requester_id,addressee_id),
 check(requester_id<>addressee_id)
);
create index if not exists bt_friends_addressee_idx on public.black_tide_friends(addressee_id);

create table if not exists public.black_tide_leaderboard (
 user_id uuid primary key references auth.users(id) on delete cascade,
 player_id text not null unique,
 display_name text not null default 'Operator',
 cups bigint not null default 0,
 wins integer not null default 0,
 kills integer not null default 0,
 updated_at timestamptz not null default now()
);
create index if not exists bt_leaderboard_rank_idx on public.black_tide_leaderboard(cups desc,wins desc,kills desc);

create table if not exists public.black_tide_squad_invites (
 id uuid primary key default gen_random_uuid(),
 inviter_id uuid not null references auth.users(id) on delete cascade,
 invitee_id uuid not null references auth.users(id) on delete cascade,
 room_code text not null,
 status text not null default 'pending' check(status in ('pending','accepted','declined','expired')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '10 minutes',
 check(inviter_id<>invitee_id)
);
create index if not exists bt_squad_invite_inbox_idx on public.black_tide_squad_invites(invitee_id,status,created_at desc);
create index if not exists bt_squad_invites_inviter_idx on public.black_tide_squad_invites(inviter_id);

create table if not exists public.black_tide_store_receipts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 platform text not null check(platform in ('RuStore','Google Play','AppGallery')),
 purchase_id text not null,
 product_id text not null,
 gold_amount integer not null check(gold_amount>0),
 verified_at timestamptz not null default now(),
 unique(platform,purchase_id)
);
create index if not exists bt_store_receipts_user_idx on public.black_tide_store_receipts(user_id);

alter table public.black_tide_matches enable row level security;
alter table public.black_tide_match_players enable row level security;
alter table public.black_tide_clans enable row level security;
alter table public.black_tide_clan_members enable row level security;
alter table public.black_tide_clan_chat enable row level security;
alter table public.black_tide_friends enable row level security;
alter table public.black_tide_leaderboard enable row level security;
alter table public.black_tide_squad_invites enable row level security;
alter table public.black_tide_store_receipts enable row level security;

grant select on public.black_tide_matches,public.black_tide_match_players,public.black_tide_clans,public.black_tide_clan_members,public.black_tide_clan_chat,public.black_tide_friends,public.black_tide_leaderboard,public.black_tide_squad_invites,public.black_tide_store_receipts to authenticated;
grant insert on public.black_tide_clan_chat,public.black_tide_friends,public.black_tide_squad_invites to authenticated;
grant update on public.black_tide_friends,public.black_tide_squad_invites to authenticated;
grant delete on public.black_tide_clan_members to authenticated;

drop policy if exists bt_match_member_read on public.black_tide_matches;
create policy bt_match_member_read on public.black_tide_matches for select to authenticated using(host_user_id=(select auth.uid()) or exists(select 1 from public.black_tide_match_players p where p.match_id=id and p.user_id=(select auth.uid())));
drop policy if exists bt_match_host_update on public.black_tide_matches;
drop policy if exists bt_match_players_read on public.black_tide_match_players;
create policy bt_match_players_read on public.black_tide_match_players for select to authenticated using(exists(select 1 from public.black_tide_match_players mine where mine.match_id=public.black_tide_match_players.match_id and mine.user_id=(select auth.uid())));
drop policy if exists bt_match_players_self_insert on public.black_tide_match_players;

drop policy if exists bt_clans_read on public.black_tide_clans;
create policy bt_clans_read on public.black_tide_clans for select to authenticated using(true);
drop policy if exists bt_clan_owner_insert on public.black_tide_clans;
drop policy if exists bt_clan_owner_update on public.black_tide_clans;
drop policy if exists bt_clan_members_read on public.black_tide_clan_members;
create policy bt_clan_members_read on public.black_tide_clan_members for select to authenticated using(exists(select 1 from public.black_tide_clan_members mine where mine.clan_id=public.black_tide_clan_members.clan_id and mine.user_id=(select auth.uid())));
drop policy if exists bt_clan_members_self_insert on public.black_tide_clan_members;
drop policy if exists bt_clan_members_self_delete on public.black_tide_clan_members;
create policy bt_clan_members_self_delete on public.black_tide_clan_members for delete to authenticated using(user_id=(select auth.uid()));
drop policy if exists bt_clan_chat_read on public.black_tide_clan_chat;
create policy bt_clan_chat_read on public.black_tide_clan_chat for select to authenticated using(exists(select 1 from public.black_tide_clan_members m where m.clan_id=public.black_tide_clan_chat.clan_id and m.user_id=(select auth.uid())));
drop policy if exists bt_clan_chat_insert on public.black_tide_clan_chat;
create policy bt_clan_chat_insert on public.black_tide_clan_chat for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.black_tide_clan_members m where m.clan_id=public.black_tide_clan_chat.clan_id and m.user_id=(select auth.uid())));
drop policy if exists bt_friends_read on public.black_tide_friends;
create policy bt_friends_read on public.black_tide_friends for select to authenticated using(requester_id=(select auth.uid()) or addressee_id=(select auth.uid()));
drop policy if exists bt_friends_insert on public.black_tide_friends;
create policy bt_friends_insert on public.black_tide_friends for insert to authenticated with check(requester_id=(select auth.uid()));
drop policy if exists bt_friends_update on public.black_tide_friends;
create policy bt_friends_update on public.black_tide_friends for update to authenticated using(addressee_id=(select auth.uid())) with check(addressee_id=(select auth.uid()));
drop policy if exists bt_leaderboard_read on public.black_tide_leaderboard;
create policy bt_leaderboard_read on public.black_tide_leaderboard for select to authenticated using(true);
drop policy if exists bt_squad_invites_read on public.black_tide_squad_invites;
create policy bt_squad_invites_read on public.black_tide_squad_invites for select to authenticated using(inviter_id=(select auth.uid()) or invitee_id=(select auth.uid()));
drop policy if exists bt_squad_invites_insert on public.black_tide_squad_invites;
create policy bt_squad_invites_insert on public.black_tide_squad_invites for insert to authenticated with check(inviter_id=(select auth.uid()) and exists(select 1 from public.black_tide_friends f where f.status='accepted' and ((f.requester_id=(select auth.uid()) and f.addressee_id=invitee_id) or (f.addressee_id=(select auth.uid()) and f.requester_id=invitee_id))));
drop policy if exists bt_squad_invites_update on public.black_tide_squad_invites;
create policy bt_squad_invites_update on public.black_tide_squad_invites for update to authenticated using(invitee_id=(select auth.uid()) and status='pending' and expires_at>now()) with check(invitee_id=(select auth.uid()) and status in ('accepted','declined'));
drop policy if exists bt_store_receipts_read_own on public.black_tide_store_receipts;
create policy bt_store_receipts_read_own on public.black_tide_store_receipts for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.bt_create_match(p_room_code text,p_map_id text,p_mode text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_existing public.black_tide_matches%rowtype;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if char_length(trim(p_room_code)) not between 4 and 16 then raise exception 'invalid_room_code'; end if;
 select * into v_existing from public.black_tide_matches where room_code=trim(p_room_code) for update;
 if found then
   if v_existing.status in ('waiting','active') then raise exception 'room_already_open'; end if;
   delete from public.black_tide_match_players where match_id=v_existing.id;
   update public.black_tide_matches set host_user_id=auth.uid(),status='waiting',map_id=coalesce(nullif(p_map_id,''),'shlyuz'),mode=coalesce(nullif(p_mode,''),'team_deathmatch'),blue_score=0,red_score=0,winner=null,state='{}'::jsonb,created_at=now(),started_at=null,finished_at=null where id=v_existing.id returning id into v_id;
 else
   insert into public.black_tide_matches(room_code,host_user_id,map_id,mode) values(trim(p_room_code),auth.uid(),coalesce(nullif(p_map_id,''),'shlyuz'),coalesce(nullif(p_mode,''),'team_deathmatch')) returning id into v_id;
 end if;
 insert into public.black_tide_match_players(match_id,user_id,team) values(v_id,auth.uid(),'blue');
 return v_id;
end $$;

create or replace function public.bt_join_match(p_room_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_match public.black_tide_matches%rowtype; v_blue int; v_red int; v_team text;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 select * into v_match from public.black_tide_matches where room_code=trim(p_room_code) and status='waiting' for update;
 if not found then raise exception 'room_unavailable'; end if;
 if exists(select 1 from public.black_tide_match_players where match_id=v_match.id and user_id=auth.uid()) then return v_match.id; end if;
 select count(*) filter(where team='blue'),count(*) filter(where team='red') into v_blue,v_red from public.black_tide_match_players where match_id=v_match.id;
 if v_blue>=5 and v_red>=5 then raise exception 'room_full'; end if;
 v_team:=case when v_blue<=v_red and v_blue<5 then 'blue' else 'red' end;
 insert into public.black_tide_match_players(match_id,user_id,team) values(v_match.id,auth.uid(),v_team);
 return v_match.id;
end $$;

create or replace function public.bt_host_event(p_match_id uuid,p_event jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_match public.black_tide_matches%rowtype;
 v_target public.black_tide_match_players%rowtype;
 v_source public.black_tide_match_players%rowtype;
 v_kind text;
 v_now timestamptz:=clock_timestamp();
 v_damage numeric;
 v_base_damage numeric;
 v_dist numeric;
 v_pos jsonb;
 v_target_pos jsonb;
 v_killed boolean;
 v_rpm numeric;
 v_elapsed numeric;
 v_armor_absorbed numeric;
 v_health_damage numeric;
 v_player_count integer;
 v_authoritative_winner text;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 select * into v_match from public.black_tide_matches where id=p_match_id for update;
 if not found or v_match.status not in ('waiting','active') then raise exception 'match_not_open'; end if;
 v_kind:=coalesce(p_event->>'kind','');
 if v_kind in ('start','finish') then
   if v_match.host_user_id<>auth.uid() or p_event->>'player_id' is distinct from auth.uid()::text then raise exception 'host_lifecycle_event_only'; end if;
 else
   if not exists(select 1 from public.black_tide_match_players where match_id=p_match_id and user_id=auth.uid()) then raise exception 'match_membership_required'; end if;
   if p_event->>'player_id' is distinct from auth.uid()::text then raise exception 'player_identity_mismatch'; end if;
 end if;
 if v_kind in ('shot','hit','grenade','bomb_plant','bomb_defuse','respawn') and v_match.status<>'active' then raise exception 'match_not_active'; end if;
 if v_kind='start' then
   if v_match.status<>'waiting' then raise exception 'match_not_waiting'; end if;
   select count(*) into v_player_count from public.black_tide_match_players where match_id=p_match_id;
   if v_player_count<>10 then raise exception 'room_requires_ten_players'; end if;
   update public.black_tide_matches set status='active',started_at=v_now where id=p_match_id and status='waiting';
 elsif v_kind='finish' then
   if v_match.status<>'active' then raise exception 'match_not_active_or_already_finished'; end if;
   -- The client may request finalization but cannot choose the winning team or inject reward state.
   v_authoritative_winner:=case when v_match.blue_score>v_match.red_score then 'blue' when v_match.red_score>v_match.blue_score then 'red' else 'draw' end;
   update public.black_tide_matches set status='finished',winner=v_authoritative_winner,finished_at=v_now,state=state||jsonb_build_object('server_finalized',true) where id=p_match_id and status='active';
   if not found then raise exception 'match_already_finalized'; end if;
   insert into public.black_tide_leaderboard(user_id,player_id,display_name,cups,wins,kills,updated_at)
   select p.user_id,p.user_id::text,'Operator',case when p.team=v_authoritative_winner then 25 else 0 end,case when p.team=v_authoritative_winner then 1 else 0 end,p.kills,v_now
   from public.black_tide_match_players p where p.match_id=p_match_id
   on conflict(user_id) do update set cups=public.black_tide_leaderboard.cups+excluded.cups,wins=public.black_tide_leaderboard.wins+excluded.wins,kills=public.black_tide_leaderboard.kills+excluded.kills,updated_at=excluded.updated_at;
   if v_authoritative_winner in ('blue','red') then
     update public.black_tide_clans c set cups=c.cups+25 where exists(select 1 from public.black_tide_clan_members cm join public.black_tide_match_players p on p.user_id=cm.user_id where cm.clan_id=c.id and p.match_id=p_match_id and p.team=v_authoritative_winner);
   end if;
 elsif v_kind='respawn' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null or v_source.health>0 then raise exception 'respawn_not_authorized'; end if;
   v_pos:=p_event->'position';
   if jsonb_typeof(v_pos)<>'array' or jsonb_array_length(v_pos)<3 then raise exception 'invalid_respawn_position'; end if;
   v_dist:=sqrt(power((v_pos->>0)::numeric,2)+power((v_pos->>1)::numeric-2,2)+power((v_pos->>2)::numeric-8,2));
   if v_dist>5 then raise exception 'respawn_out_of_spawn_bounds'; end if;
   update public.black_tide_match_players set health=100,armor=100,position=v_pos,position_initialized=true,last_event_at=v_now,last_shot_at=null,last_hit_at=null where match_id=p_match_id and user_id=v_source.user_id;
 elsif v_kind='position' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null then raise exception 'unknown_player'; end if;
   v_pos:=v_source.position; v_target_pos:=p_event->'position';
   v_dist:=sqrt(power((v_pos->>0)::numeric-(v_target_pos->>0)::numeric,2)+power((v_pos->>1)::numeric-(v_target_pos->>1)::numeric,2)+power((v_pos->>2)::numeric-(v_target_pos->>2)::numeric,2));
   v_elapsed:=greatest(0.1,extract(epoch from (v_now-v_source.last_event_at)));
   if v_source.position_initialized and v_dist>12.0*v_elapsed+1.5 then raise exception 'movement_speed_exceeded'; end if;
   update public.black_tide_match_players set position=p_event->'position',position_initialized=true,rotation=p_event->'rotation',animation=left(coalesce(p_event->>'animation','idle'),24),last_event_at=v_now where match_id=p_match_id and user_id=v_source.user_id;
 elsif v_kind='loadout' then
   update public.black_tide_match_players set weapon_id=left(coalesce(p_event->>'weapon_id','BT-AR01'),48),skin_id=left(coalesce(p_event->>'skin_id',''),64) where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
 elsif v_kind='shot' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null then raise exception 'unknown_shooter'; end if;
   v_rpm:=case when v_source.weapon_id like 'BT-SR%' then 65 when v_source.weapon_id like 'BT-SMG%' then 850 when v_source.weapon_id like 'BT-MG%' then 600 when v_source.weapon_id like 'BT-SG%' then 80 when v_source.weapon_id like 'BT-PT%' then 400 when v_source.weapon_id like 'BT-BL%' then 120 else 545 end;
   if v_source.last_shot_at is not null and extract(epoch from (v_now-v_source.last_shot_at))<60.0/v_rpm then raise exception 'fire_rate_exceeded'; end if;
   update public.black_tide_match_players set last_shot_at=v_now where match_id=p_match_id and user_id=v_source.user_id;
 elsif v_kind='hit' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'attacker_id')::uuid;
   select * into v_target from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'target_id')::uuid;
   if v_source.user_id is null or v_target.user_id is null or v_source.team=v_target.team or v_target.health<=0 then raise exception 'invalid_target'; end if;
   if (p_event->>'player_id') is null or (p_event->>'player_id')::uuid<>v_source.user_id then raise exception 'attacker_identity_mismatch'; end if;
   if v_source.last_shot_at is null or extract(epoch from (v_now-v_source.last_shot_at))>2.0 or (v_source.last_hit_at is not null and v_source.last_hit_at>=v_source.last_shot_at) then raise exception 'shot_not_authorized'; end if;
   v_pos:=v_source.position; v_target_pos:=v_target.position;
   v_dist:=sqrt(power((v_pos->>0)::numeric-(v_target_pos->>0)::numeric,2)+power((v_pos->>1)::numeric-(v_target_pos->>1)::numeric,2)+power((v_pos->>2)::numeric-(v_target_pos->>2)::numeric,2));
   if v_dist>150 then raise exception 'hit_out_of_range'; end if;
   v_base_damage:=case when v_source.weapon_id like 'BT-SR%' then 88 when v_source.weapon_id like 'BT-SMG%' then 21 when v_source.weapon_id like 'BT-MG%' then 30 when v_source.weapon_id like 'BT-SG%' then 65 when v_source.weapon_id like 'BT-PT%' then 34 when v_source.weapon_id like 'BT-BL%' then 100 else 26 end;
   v_damage:=least(100,greatest(0,v_base_damage*case lower(coalesce(p_event->>'hitbox','chest')) when 'head' then 2.25 when 'limbs' then 0.75 when 'stomach' then 0.9 else 1 end*greatest(0,1-greatest(0,v_dist-35)/115)));
   v_armor_absorbed:=least(v_target.armor,v_damage*0.65);
   v_health_damage:=v_damage*0.35+greatest(0,v_damage*0.65-v_armor_absorbed);
   v_killed:=v_target.health-v_health_damage<=0;
   update public.black_tide_match_players set armor=greatest(0,armor-v_armor_absorbed),health=greatest(0,health-v_health_damage),deaths=deaths+case when v_killed then 1 else 0 end where match_id=p_match_id and user_id=v_target.user_id;
   update public.black_tide_match_players set last_hit_at=v_now where match_id=p_match_id and user_id=v_source.user_id;
   if v_killed then
     update public.black_tide_match_players set kills=kills+1 where match_id=p_match_id and user_id=v_source.user_id;
     update public.black_tide_matches set blue_score=blue_score+case when v_source.team='blue' then 1 else 0 end,red_score=red_score+case when v_source.team='red' then 1 else 0 end where id=p_match_id;
   end if;
 elsif v_kind='grenade' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null or coalesce(p_event->>'kind','') not in ('M67-T','V40','Flashbang','Thermite','Cryo','M18 White','Red Smoke','Blue Smoke','Green Smoke','Yellow Smoke','Tear Gas','C4','Claymore') then raise exception 'invalid_grenade_event'; end if;
   update public.black_tide_matches set state=state||jsonb_build_object(v_kind,p_event) where id=p_match_id;
 elsif v_kind='bomb_plant' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null or v_source.team<>'red' then raise exception 'only_attackers_can_plant'; end if;
   if (v_match.state ? 'bomb_plant') and not (v_match.state ? 'bomb_defuse') then raise exception 'bomb_already_planted'; end if;
   v_pos:=v_source.position;
   if upper(coalesce(p_event->>'site','A'))='A' then v_dist:=sqrt(power((v_pos->>0)::numeric+32,2)+power((v_pos->>2)::numeric+16,2)); else v_dist:=sqrt(power((v_pos->>0)::numeric-32,2)+power((v_pos->>2)::numeric+16,2)); end if;
   if v_dist>8 then raise exception 'plant_out_of_site_range'; end if;
   update public.black_tide_matches set state=state||jsonb_build_object(v_kind,p_event) where id=p_match_id;
 elsif v_kind='bomb_defuse' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null or v_source.team<>'blue' then raise exception 'only_defenders_can_defuse'; end if;
   if not (v_match.state ? 'bomb_plant') or (v_match.state ? 'bomb_defuse') then raise exception 'no_active_bomb_to_defuse'; end if;
   v_pos:=v_source.position;
   if upper(coalesce(p_event->>'site','A'))='A' then v_dist:=sqrt(power((v_pos->>0)::numeric+32,2)+power((v_pos->>2)::numeric+16,2)); else v_dist:=sqrt(power((v_pos->>0)::numeric-32,2)+power((v_pos->>2)::numeric+16,2)); end if;
   if v_dist>8 then raise exception 'defuse_out_of_site_range'; end if;
   update public.black_tide_matches set state=state||jsonb_build_object(v_kind,p_event) where id=p_match_id;
 elsif v_kind in ('animation','score') then
   update public.black_tide_matches set state=state||jsonb_build_object(v_kind,p_event) where id=p_match_id;
 else raise exception 'unsupported_event'; end if;
 return jsonb_build_object('ok',true,'kind',v_kind,'server_time',v_now,'damage',coalesce(v_health_damage,0),'armor_damage',coalesce(v_armor_absorbed,0),'target_id',p_event->>'target_id','killed',coalesce(v_killed,false),'attacker_team',v_source.team);
end $$;


create or replace function public.bt_player_event(p_match_id uuid,p_event jsonb)
returns jsonb language sql security invoker set search_path='' as $
 select public.bt_host_event(p_match_id,p_event);
$;

create or replace function public.bt_create_clan(p_name text,p_tag text,p_emblem text default 'default')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_tag text:=upper(trim(p_tag));
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if exists(select 1 from public.black_tide_clan_members where user_id=auth.uid()) then raise exception 'already_in_clan'; end if;
 if char_length(trim(p_name)) not between 3 and 32 or v_tag !~ '^[A-Z0-9]{2,5}$' then raise exception 'invalid_clan'; end if;
 insert into public.black_tide_clans(name,tag,emblem,owner_user_id) values(trim(p_name),v_tag,left(coalesce(p_emblem,'default'),80),auth.uid()) returning id into v_id;
 insert into public.black_tide_clan_members(clan_id,user_id,role) values(v_id,auth.uid(),'owner');
 return v_id;
end $$;

create or replace function public.bt_join_clan(p_clan_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if exists(select 1 from public.black_tide_clan_members where user_id=auth.uid()) then raise exception 'already_in_clan'; end if;
 select count(*) into v_count from public.black_tide_clan_members where clan_id=p_clan_id;
 if v_count>=50 then raise exception 'clan_full'; end if;
 insert into public.black_tide_clan_members(clan_id,user_id,role) values(p_clan_id,auth.uid(),'member');
 return true;
end $$;

create or replace function public.bt_add_friend(p_player_id text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_uid uuid;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 select user_id into v_uid from public.black_tide_leaderboard where player_id=trim(p_player_id);
 if v_uid is null or v_uid=auth.uid() then return false; end if;
 insert into public.black_tide_friends(requester_id,addressee_id) values(auth.uid(),v_uid) on conflict do nothing;
 return true;
end $$;

create or replace function public.bt_respond_friend(p_requester_id uuid,p_accept boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 update public.black_tide_friends set status=case when p_accept then 'accepted' else 'blocked' end where requester_id=p_requester_id and addressee_id=auth.uid() and status='pending';
 return found;
end $$;

create or replace function public.bt_invite_friend(p_player_id text,p_room_code text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_uid uuid; v_invite uuid;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if char_length(trim(p_room_code)) not between 4 and 16 then raise exception 'invalid_room_code'; end if;
 select user_id into v_uid from public.black_tide_leaderboard where player_id=trim(p_player_id);
 if v_uid is null or v_uid=auth.uid() then raise exception 'friend_not_found'; end if;
 if not exists(select 1 from public.black_tide_friends f where f.status='accepted' and ((f.requester_id=auth.uid() and f.addressee_id=v_uid) or (f.addressee_id=auth.uid() and f.requester_id=v_uid))) then raise exception 'friendship_required'; end if;
 insert into public.black_tide_squad_invites(inviter_id,invitee_id,room_code) values(auth.uid(),v_uid,left(trim(p_room_code),16)) returning id into v_invite;
 return v_invite;
end $$;

create or replace function public.bt_respond_squad_invite(p_invite_id uuid,p_accept boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 update public.black_tide_squad_invites set status=case when p_accept then 'accepted' else 'declined' end where id=p_invite_id and invitee_id=auth.uid() and status='pending' and expires_at>now();
 return found;
end $$;

revoke all on function public.bt_create_match(text,text,text) from public;
revoke all on function public.bt_create_clan(text,text,text) from public;
revoke all on function public.bt_join_clan(uuid) from public;
revoke all on function public.bt_add_friend(text) from public;
revoke all on function public.bt_join_match(text) from public;
revoke all on function public.bt_host_event(uuid,jsonb) from public;
revoke all on function public.bt_player_event(uuid,jsonb) from public;
revoke all on function public.bt_respond_friend(uuid,boolean) from public;
revoke all on function public.bt_invite_friend(text,text) from public;
revoke all on function public.bt_respond_squad_invite(uuid,boolean) from public;
grant execute on function public.bt_create_match(text,text,text) to authenticated;
grant execute on function public.bt_create_clan(text,text,text) to authenticated;
grant execute on function public.bt_join_clan(uuid) to authenticated;
grant execute on function public.bt_add_friend(text) to authenticated;
grant execute on function public.bt_join_match(text) to authenticated;
grant execute on function public.bt_host_event(uuid,jsonb) to authenticated;
grant execute on function public.bt_player_event(uuid,jsonb) to authenticated;
grant execute on function public.bt_respond_friend(uuid,boolean) to authenticated;
grant execute on function public.bt_invite_friend(text,text) to authenticated;
grant execute on function public.bt_respond_squad_invite(uuid,boolean) to authenticated;

drop policy if exists bt_realtime_room_read on realtime.messages;
create policy bt_realtime_room_read on realtime.messages for select to authenticated using(
 exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
 exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
);
drop policy if exists bt_realtime_room_write on realtime.messages;
create policy bt_realtime_room_write on realtime.messages for insert to authenticated with check(
 realtime.messages.extension='broadcast' and (
  exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
  exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
 )
);
drop policy if exists bt_realtime_presence_write on realtime.messages;
create policy bt_realtime_presence_write on realtime.messages for insert to authenticated with check(
 realtime.messages.extension='presence' and (
  exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
  exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
 )
);
 then raise exception 'invalid_clan'; end if;
 insert into public.black_tide_clans(name,tag,emblem,owner_user_id) values(trim(p_name),v_tag,left(coalesce(p_emblem,'default'),80),auth.uid()) returning id into v_id;
 insert into public.black_tide_clan_members(clan_id,user_id,role) values(v_id,auth.uid(),'owner');
 return v_id;
end $$;

create or replace function public.bt_join_clan(p_clan_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if exists(select 1 from public.black_tide_clan_members where user_id=auth.uid()) then raise exception 'already_in_clan'; end if;
 if (select count(*) from public.black_tide_clan_members where clan_id=p_clan_id)>=50 then raise exception 'clan_full'; end if;
 insert into public.black_tide_clan_members(clan_id,user_id) values(p_clan_id,auth.uid());
 return true;
end $$;

create or replace function public.bt_add_friend(p_player_id text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_uid uuid;
begin
 select user_id into v_uid from public.black_tide_leaderboard where player_id=trim(p_player_id);
 if v_uid is null or v_uid=auth.uid() then return false; end if;
 insert into public.black_tide_friends(requester_id,addressee_id) values(auth.uid(),v_uid) on conflict do nothing;
 return true;
end $$;

create or replace function public.bt_respond_friend(p_requester_id uuid,p_accept boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 update public.black_tide_friends set status=case when p_accept then 'accepted' else 'blocked' end where requester_id=p_requester_id and addressee_id=auth.uid() and status='pending';
 return found;
end $$;

create or replace function public.bt_invite_friend(p_player_id text,p_room_code text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_uid uuid; v_invite uuid;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 select user_id into v_uid from public.black_tide_leaderboard where player_id=trim(p_player_id);
 if v_uid is null or v_uid=auth.uid() then raise exception 'friend_not_found'; end if;
 if not exists(select 1 from public.black_tide_friends f where f.status='accepted' and ((f.requester_id=auth.uid() and f.addressee_id=v_uid) or (f.addressee_id=auth.uid() and f.requester_id=v_uid))) then raise exception 'friendship_required'; end if;
 insert into public.black_tide_squad_invites(inviter_id,invitee_id,room_code) values(auth.uid(),v_uid,left(trim(p_room_code),16)) returning id into v_invite;
 return v_invite;
end $$;

create or replace function public.bt_respond_squad_invite(p_invite_id uuid,p_accept boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 update public.black_tide_squad_invites set status=case when p_accept then 'accepted' else 'declined' end where id=p_invite_id and invitee_id=auth.uid() and status='pending' and expires_at>now();
 return found;
end $$;

revoke all on function public.bt_create_match(text,text,text) from public;
revoke all on function public.bt_join_match(text) from public;
revoke all on function public.bt_host_event(uuid,jsonb) from public;
revoke all on function public.bt_respond_friend(uuid,boolean) from public;
revoke all on function public.bt_invite_friend(text,text) from public;
revoke all on function public.bt_respond_squad_invite(uuid,boolean) from public;
grant execute on function public.bt_create_match(text,text,text) to authenticated;
grant execute on function public.bt_join_match(text) to authenticated;
grant execute on function public.bt_host_event(uuid,jsonb) to authenticated;
grant execute on function public.bt_respond_friend(uuid,boolean) to authenticated;
grant execute on function public.bt_invite_friend(text,text) to authenticated;
grant execute on function public.bt_respond_squad_invite(uuid,boolean) to authenticated;

drop policy if exists bt_realtime_room_read on realtime.messages;
create policy bt_realtime_room_read on realtime.messages for select to authenticated using(
 exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
 exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
);
drop policy if exists bt_realtime_room_write on realtime.messages;
create policy bt_realtime_room_write on realtime.messages for insert to authenticated with check(
 realtime.messages.extension='broadcast' and (
  exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
  exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
 )
);
drop policy if exists bt_realtime_presence_write on realtime.messages;
create policy bt_realtime_presence_write on realtime.messages for insert to authenticated with check(
 realtime.messages.extension='presence' and (
  exists(select 1 from public.black_tide_match_players p where position('bt_room_'||p.match_id::text in realtime.topic())>0 and p.user_id=(select auth.uid())) or
  exists(select 1 from public.black_tide_clan_members c where position('bt_clan_'||c.clan_id::text in realtime.topic())>0 and c.user_id=(select auth.uid()))
 )
);
