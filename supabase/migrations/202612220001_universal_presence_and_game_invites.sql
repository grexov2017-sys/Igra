-- Universal game presence and duel invitations.
-- Repository migration only: review the live Supabase schema before deployment.
begin;

create table if not exists public.um_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Игрок'
    check (char_length(nickname) between 1 and 40),
  current_game_key text,
  room_id uuid,
  state text not null default 'online'
    check (state in ('online','lobby','opening_game','playing','in_duel','offline')),
  last_seen timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_game_key is null or current_game_key ~ '^[a-z0-9_-]{1,48}$')
);

create table if not exists public.um_multiplayer_game_registry (
  game_key text primary key check (game_key ~ '^[a-z0-9_-]{1,48}$'),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Room table is created before membership/invite foreign keys.
create table if not exists public.um_game_rooms (
  id uuid primary key default gen_random_uuid(),
  game_key text not null check (game_key ~ '^[a-z0-9_-]{1,48}$'),
  created_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting'
    check (status in ('waiting','active','closed')),
  created_at timestamptz not null default now()
);

do $
begin
  if not exists (
    select 1 from pg_constraint where conname = 'um_presence_room_id_fkey'
      and conrelid = 'public.um_presence'::regclass
  ) then
    alter table public.um_presence
      add constraint um_presence_room_id_fkey
      foreign key (room_id) references public.um_game_rooms(id) on delete set null;
  end if;
end;
$;

create table if not exists public.um_game_room_members (
  room_id uuid not null references public.um_game_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id,user_id)
);

create table if not exists public.um_game_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z0-9_-]{1,48}$'),
  room_id uuid references public.um_game_rooms(id),
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','expired','cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 seconds'),
  responded_at timestamptz,
  idempotency_key uuid not null,
  check (from_user <> to_user),
  check (expires_at > created_at and expires_at <= created_at + interval '5 minutes'),
  unique (from_user,idempotency_key)
);

create index if not exists um_presence_last_seen_idx
  on public.um_presence(last_seen desc);
create index if not exists um_game_invites_recipient_pending_idx
  on public.um_game_invites(to_user,created_at desc) where status='pending';
create index if not exists um_game_invites_sender_idx
  on public.um_game_invites(from_user,created_at desc);
create index if not exists um_game_room_members_user_idx
  on public.um_game_room_members(user_id,joined_at desc);

insert into public.um_multiplayer_game_registry(game_key,enabled)
values ('chess',false)
on conflict (game_key) do nothing;

alter table public.um_presence enable row level security;
alter table public.um_multiplayer_game_registry enable row level security;
alter table public.um_game_invites enable row level security;
alter table public.um_game_rooms enable row level security;
alter table public.um_game_room_members enable row level security;

drop policy if exists "presence read authenticated" on public.um_presence;
create policy "presence read authenticated" on public.um_presence
  for select to authenticated using (true);
drop policy if exists "presence insert own" on public.um_presence;
drop policy if exists "presence update own" on public.um_presence;

drop policy if exists "invite participants read" on public.um_game_invites;
create policy "invite participants read" on public.um_game_invites
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());

drop policy if exists "room members read room" on public.um_game_rooms;
create policy "room members read room" on public.um_game_rooms
  for select to authenticated using (
    exists (
      select 1 from public.um_game_room_members m
      where m.room_id = id and m.user_id = auth.uid()
    )
  );
drop policy if exists "members read own membership" on public.um_game_room_members;
create policy "members read own membership" on public.um_game_room_members
  for select to authenticated using (user_id = auth.uid());

-- The allowlist is server-controlled; clients cannot read or modify it.
-- No game is enabled until its server-authoritative move/action adapter is deployed.
revoke all on public.um_presence from anon, authenticated;
revoke all on public.um_multiplayer_game_registry from anon, authenticated;
revoke all on public.um_game_invites from anon, authenticated;
revoke all on public.um_game_rooms from anon, authenticated;
revoke all on public.um_game_room_members from anon, authenticated;

grant select on public.um_presence to authenticated;
grant select on public.um_game_invites to authenticated;
grant select on public.um_game_rooms, public.um_game_room_members to authenticated;

-- Clients may request ordinary presence states, but cannot assign room membership,
-- offline status, or duel status. Active duel membership is derived from server tables.
create or replace function public.um_set_presence(
  p_nickname text default null,
  p_game_key text default null,
  p_state text default 'online'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $
declare
  v_user uuid := auth.uid();
  v_room uuid;
  v_room_game text;
  v_nickname text;
  v_state text;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_state is null or p_state not in ('online','lobby','opening_game','playing') then
    raise exception 'invalid client presence state' using errcode = '22023';
  end if;
  if p_game_key is not null and p_game_key !~ '^[a-z0-9_-]{1,48}
  p_to_user uuid,
  p_game_key text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_existing public.um_game_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_to_user is null or p_to_user = auth.uid() then
    raise exception 'invalid invite recipient' using errcode = '22023';
  end if;
  if p_game_key is null or p_idempotency_key is null then
    raise exception 'game key and idempotency key required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.um_multiplayer_game_registry
    where game_key = p_game_key and enabled = true
  ) then
    raise exception 'game is not enabled for multiplayer invites' using errcode = '22023';
  end if;

  insert into public.um_game_invites(
    from_user,to_user,game_key,status,created_at,expires_at,idempotency_key
  )
  values (
    auth.uid(),p_to_user,p_game_key,'pending',now(),now()+interval '90 seconds',p_idempotency_key
  )
  on conflict (from_user,idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select * into v_existing from public.um_game_invites
    where from_user=auth.uid() and idempotency_key=p_idempotency_key
    for update;
    if v_existing.to_user <> p_to_user or v_existing.game_key <> p_game_key then
      raise exception 'idempotency key reused with different invite data' using errcode = '22023';
    end if;
    return jsonb_build_object(
      'id',v_existing.id,'status',v_existing.status,
      'game_key',v_existing.game_key,'expires_at',v_existing.expires_at
    );
  end if;

  return jsonb_build_object(
    'id',v_id,'status','pending','game_key',p_game_key,
    'expires_at',now()+interval '90 seconds'
  );
end;
$$;

create or replace function public.um_respond_game_invite(
  p_invite_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inv public.um_game_invites%rowtype;
  v_room uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select * into v_inv
  from public.um_game_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'invite not found' using errcode = 'P0002';
  end if;
  if v_inv.to_user <> auth.uid() then
    raise exception 'only recipient may respond' using errcode = '42501';
  end if;

  if v_inv.status <> 'pending' then
    return jsonb_build_object('status',v_inv.status,'room_id',v_inv.room_id);
  end if;

  if v_inv.expires_at <= now() then
    update public.um_game_invites
      set status='expired', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','expired','room_id',null);
  end if;

  if not p_accept then
    update public.um_game_invites
      set status='declined', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','declined','room_id',null);
  end if;

  insert into public.um_game_rooms(game_key,created_by)
    values (v_inv.game_key,v_inv.from_user)
    returning id into v_room;

  insert into public.um_game_room_members(room_id,user_id)
    values (v_room,v_inv.from_user),(v_room,v_inv.to_user);

  update public.um_game_invites
    set status='accepted', room_id=v_room, responded_at=now()
    where id=p_invite_id;

  update public.um_presence
    set room_id=v_room, current_game_key=v_inv.game_key,
        state='in_duel', updated_at=now(), last_seen=now()
    where user_id in (v_inv.from_user,v_inv.to_user);

  return jsonb_build_object(
    'status','accepted','room_id',v_room,'game_key',v_inv.game_key
  );
end;
$$;

create or replace function public.um_cancel_game_invite(p_invite_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inv public.um_game_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select * into v_inv
  from public.um_game_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'invite not found' using errcode = 'P0002';
  end if;
  if v_inv.from_user <> auth.uid() then
    raise exception 'only sender may cancel' using errcode = '42501';
  end if;

  if v_inv.status = 'pending' then
    update public.um_game_invites
      set status='cancelled', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','cancelled');
  end if;
  return jsonb_build_object('status',v_inv.status,'room_id',v_inv.room_id);
end;
$$;

revoke all on function public.um_set_presence(text,text,text) from public;
revoke all on function public.um_create_game_invite(uuid,text,uuid) from public;
revoke all on function public.um_respond_game_invite(uuid,boolean) from public;
revoke all on function public.um_cancel_game_invite(uuid) from public;
grant execute on function public.um_set_presence(text,text,text) to authenticated;
grant execute on function public.um_create_game_invite(uuid,text,uuid) to authenticated;
grant execute on function public.um_respond_game_invite(uuid,boolean) to authenticated;
grant execute on function public.um_cancel_game_invite(uuid) to authenticated;

commit;
 then
    raise exception 'invalid game key' using errcode = '22023';
  end if;
  if p_state = 'playing' and p_game_key is null then
    raise exception 'playing state requires a game key' using errcode = '22023';
  end if;
  if p_nickname is not null and
     (char_length(btrim(p_nickname)) < 1 or char_length(btrim(p_nickname)) > 40) then
    raise exception 'invalid nickname' using errcode = '22023';
  end if;

  select r.id,r.game_key into v_room,v_room_game
  from public.um_game_room_members m
  join public.um_game_rooms r on r.id=m.room_id
  where m.user_id=v_user and r.status in ('waiting','active')
  order by r.created_at desc
  limit 1;

  select coalesce(nullif(btrim(p_nickname),''),p.nickname,'Игрок')
    into v_nickname
  from (select 1) seed
  left join public.um_presence p on p.user_id=v_user;

  if v_room is not null then
    v_state := 'in_duel';
  else
    v_state := p_state;
  end if;

  insert into public.um_presence(
    user_id,nickname,current_game_key,room_id,state,last_seen,updated_at
  ) values (
    v_user,v_nickname,
    case when v_room is not null then v_room_game else p_game_key end,
    v_room,v_state,now(),now()
  )
  on conflict (user_id) do update set
    nickname=excluded.nickname,
    current_game_key=excluded.current_game_key,
    room_id=excluded.room_id,
    state=excluded.state,
    last_seen=now(),
    updated_at=now();

  return jsonb_build_object(
    'user_id',v_user,'nickname',v_nickname,
    'current_game_key',case when v_room is not null then v_room_game else p_game_key end,
    'room_id',v_room,'state',v_state
  );
end;
$;

create or replace function public.um_create_game_invite(
  p_to_user uuid,
  p_game_key text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_existing public.um_game_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_to_user is null or p_to_user = auth.uid() then
    raise exception 'invalid invite recipient' using errcode = '22023';
  end if;
  if p_game_key is null or p_idempotency_key is null then
    raise exception 'game key and idempotency key required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.um_multiplayer_game_registry
    where game_key = p_game_key and enabled = true
  ) then
    raise exception 'game is not enabled for multiplayer invites' using errcode = '22023';
  end if;

  insert into public.um_game_invites(
    from_user,to_user,game_key,status,created_at,expires_at,idempotency_key
  )
  values (
    auth.uid(),p_to_user,p_game_key,'pending',now(),now()+interval '90 seconds',p_idempotency_key
  )
  on conflict (from_user,idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select * into v_existing from public.um_game_invites
    where from_user=auth.uid() and idempotency_key=p_idempotency_key
    for update;
    if v_existing.to_user <> p_to_user or v_existing.game_key <> p_game_key then
      raise exception 'idempotency key reused with different invite data' using errcode = '22023';
    end if;
    return jsonb_build_object(
      'id',v_existing.id,'status',v_existing.status,
      'game_key',v_existing.game_key,'expires_at',v_existing.expires_at
    );
  end if;

  return jsonb_build_object(
    'id',v_id,'status','pending','game_key',p_game_key,
    'expires_at',now()+interval '90 seconds'
  );
end;
$$;

create or replace function public.um_respond_game_invite(
  p_invite_id uuid,
  p_accept boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inv public.um_game_invites%rowtype;
  v_room uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select * into v_inv
  from public.um_game_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'invite not found' using errcode = 'P0002';
  end if;
  if v_inv.to_user <> auth.uid() then
    raise exception 'only recipient may respond' using errcode = '42501';
  end if;

  if v_inv.status <> 'pending' then
    return jsonb_build_object('status',v_inv.status,'room_id',v_inv.room_id);
  end if;

  if v_inv.expires_at <= now() then
    update public.um_game_invites
      set status='expired', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','expired','room_id',null);
  end if;

  if not p_accept then
    update public.um_game_invites
      set status='declined', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','declined','room_id',null);
  end if;

  insert into public.um_game_rooms(game_key,created_by)
    values (v_inv.game_key,v_inv.from_user)
    returning id into v_room;

  insert into public.um_game_room_members(room_id,user_id)
    values (v_room,v_inv.from_user),(v_room,v_inv.to_user);

  update public.um_game_invites
    set status='accepted', room_id=v_room, responded_at=now()
    where id=p_invite_id;

  update public.um_presence
    set room_id=v_room, current_game_key=v_inv.game_key,
        state='in_duel', updated_at=now(), last_seen=now()
    where user_id in (v_inv.from_user,v_inv.to_user);

  return jsonb_build_object(
    'status','accepted','room_id',v_room,'game_key',v_inv.game_key
  );
end;
$$;

create or replace function public.um_cancel_game_invite(p_invite_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inv public.um_game_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select * into v_inv
  from public.um_game_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'invite not found' using errcode = 'P0002';
  end if;
  if v_inv.from_user <> auth.uid() then
    raise exception 'only sender may cancel' using errcode = '42501';
  end if;

  if v_inv.status = 'pending' then
    update public.um_game_invites
      set status='cancelled', responded_at=now()
      where id=p_invite_id;
    return jsonb_build_object('status','cancelled');
  end if;
  return jsonb_build_object('status',v_inv.status,'room_id',v_inv.room_id);
end;
$$;

revoke all on function public.um_create_game_invite(uuid,text,uuid) from public;
revoke all on function public.um_respond_game_invite(uuid,boolean) from public;
revoke all on function public.um_cancel_game_invite(uuid) from public;
grant execute on function public.um_create_game_invite(uuid,text,uuid) to authenticated;
grant execute on function public.um_respond_game_invite(uuid,boolean) to authenticated;
grant execute on function public.um_cancel_game_invite(uuid) to authenticated;

commit;
