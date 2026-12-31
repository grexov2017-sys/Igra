-- Canonical server-owned map destructible registry.
-- Client-provided kind/position are intentionally ignored by the damage RPC.
create table if not exists public.black_tide_map_destructible_manifest (
  map_id text not null,
  object_id text not null check (char_length(object_id) between 3 and 96),
  object_kind text not null check (object_kind in ('wall','door','window','glass','cover','barrel','vehicle_part')),
  position jsonb not null check (jsonb_typeof(position) = 'array' and jsonb_array_length(position) = 3),
  max_hp numeric not null check (max_hp between 1 and 2000),
  primary key (map_id, object_id)
);
alter table public.black_tide_map_destructible_manifest enable row level security;
revoke all on public.black_tide_map_destructible_manifest from public, anon, authenticated;

insert into public.black_tide_map_destructible_manifest(map_id, object_id, object_kind, position, max_hp)
select maps.map_id, maps.map_id || ':' || props.object_id, props.object_kind, props.position, props.max_hp
from unnest(array[
  'shlyuz','harbor','desert','snow','rooftops','factory','night_dock','range',
  'bunker','oil_rig','monastery','station','jungle','dam','cyber_lab','old_town',
  'airport','chemical','stadium','sawmill','citadel'
]) as maps(map_id)
cross join (values
  ('cover_north_a','cover','[-7.0,0.65,-9.0]'::jsonb,130::numeric),
  ('cover_north_b','cover','[7.0,0.65,-9.0]'::jsonb,130::numeric),
  ('wall_east','wall','[12.0,1.5,0.0]'::jsonb,420::numeric),
  ('door_west','door','[-12.0,1.1,0.0]'::jsonb,180::numeric),
  ('window_south','glass','[0.0,1.5,12.0]'::jsonb,35::numeric),
  ('cover_south','cover','[0.0,0.65,8.5]'::jsonb,130::numeric),
  ('barrel_east','barrel','[9.0,0.55,5.0]'::jsonb,70::numeric)
) as props(object_id,object_kind,position,max_hp)
on conflict (map_id, object_id) do update
set object_kind = excluded.object_kind, position = excluded.position, max_hp = excluded.max_hp;

create or replace function public.bt_damage_destructible_internal(
  p_match_id uuid, p_object_id text, p_object_kind text, p_position jsonb, p_damage numeric, p_source text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.black_tide_matches%rowtype;
  v_manifest public.black_tide_map_destructible_manifest%rowtype;
  v_hp numeric;
  v_max_hp numeric;
  v_destroyed boolean;
  v_revision bigint;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not exists (
    select 1 from public.black_tide_match_players p
    where p.match_id = p_match_id and p.user_id = auth.uid()
  ) then raise exception 'match_membership_required'; end if;

  select * into v_match from public.black_tide_matches where id = p_match_id for update;
  if not found or v_match.status <> 'active' then raise exception 'match_not_active'; end if;
  if p_object_id is null or p_object_id !~ '^[A-Za-z0-9_:/.-]{3,96}$' then
    raise exception 'invalid_object_id';
  end if;
  if p_damage is null or p_damage <= 0 or p_damage > 300 then raise exception 'invalid_damage'; end if;
  if p_source not in ('bullet','explosion','vehicle','melee') then raise exception 'invalid_damage_source'; end if;

  select * into v_manifest
  from public.black_tide_map_destructible_manifest
  where map_id = v_match.map_id and object_id = p_object_id;
  if not found then raise exception 'unknown_map_destructible'; end if;

  insert into public.black_tide_match_destructibles(
    match_id, object_id, object_kind, position, max_hp, hp
  ) values (
    p_match_id, v_manifest.object_id, v_manifest.object_kind,
    v_manifest.position, v_manifest.max_hp, v_manifest.max_hp
  ) on conflict(match_id, object_id) do nothing;

  select hp, max_hp, destroyed, revision
  into v_hp, v_max_hp, v_destroyed, v_revision
  from public.black_tide_match_destructibles
  where match_id = p_match_id and object_id = p_object_id
  for update;

  if v_destroyed then
    return jsonb_build_object('ok',true,'object_id',p_object_id,'hp',0,
      'destroyed',true,'revision',v_revision,'duplicate',true,
      'kind',v_manifest.object_kind,'position',v_manifest.position);
  end if;

  v_hp := greatest(0, v_hp - least(p_damage,300));
  v_destroyed := v_hp <= 0;
  update public.black_tide_match_destructibles
  set hp = v_hp, destroyed = v_destroyed, revision = revision + 1, updated_at = now()
  where match_id = p_match_id and object_id = p_object_id
  returning revision into v_revision;

  return jsonb_build_object('ok',true,'object_id',p_object_id,'hp',v_hp,
    'destroyed',v_destroyed,'revision',v_revision,
    'position',v_manifest.position,'kind',v_manifest.object_kind);
end;
$$;

revoke all on function public.bt_damage_destructible_internal(uuid,text,text,jsonb,numeric,text)
from public, anon, authenticated;
