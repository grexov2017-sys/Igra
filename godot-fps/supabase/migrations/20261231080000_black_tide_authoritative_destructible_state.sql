create table if not exists public.black_tide_match_destructibles (
 match_id uuid not null references public.black_tide_matches(id) on delete cascade,
 object_id text not null check (char_length(object_id) between 3 and 96),
 object_kind text not null check (object_kind in ('wall','door','window','glass','cover','barrel','vehicle_part')),
 position jsonb not null,
 max_hp numeric not null check (max_hp between 1 and 2000),
 hp numeric not null check (hp between 0 and 2000),
 destroyed boolean not null default false,
 revision bigint not null default 0,
 updated_at timestamptz not null default now(),
 primary key(match_id, object_id)
);
alter table public.black_tide_match_destructibles enable row level security;
drop policy if exists bt_match_destructibles_member_read on public.black_tide_match_destructibles;
create policy bt_match_destructibles_member_read on public.black_tide_match_destructibles for select to authenticated using (
 exists(select 1 from public.black_tide_match_players p where p.match_id=black_tide_match_destructibles.match_id and p.user_id=(select auth.uid()))
);
grant select on public.black_tide_match_destructibles to authenticated;

create or replace function public.bt_damage_destructible(
 p_match_id uuid, p_object_id text, p_object_kind text, p_position jsonb, p_damage numeric, p_source text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_match public.black_tide_matches%rowtype;
 v_hp numeric;
 v_max_hp numeric;
 v_destroyed boolean;
 v_revision bigint;
 v_x numeric;
 v_y numeric;
 v_z numeric;
 v_cap numeric;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if not exists(select 1 from public.black_tide_match_players p where p.match_id=p_match_id and p.user_id=auth.uid()) then
  raise exception 'match_membership_required';
 end if;
 select * into v_match from public.black_tide_matches where id=p_match_id for update;
 if not found or v_match.status<>'active' then raise exception 'match_not_active'; end if;
 if p_object_id !~ '^[A-Za-z0-9_:/.-]{3,96}$' then raise exception 'invalid_object_id'; end if;
 if p_object_kind not in ('wall','door','window','glass','cover','barrel','vehicle_part') then raise exception 'invalid_object_kind'; end if;
 if jsonb_typeof(p_position)<>'array' or jsonb_array_length(p_position)<>3 then raise exception 'invalid_position'; end if;
 begin
  v_x:=(p_position->>0)::numeric; v_y:=(p_position->>1)::numeric; v_z:=(p_position->>2)::numeric;
 exception when others then raise exception 'invalid_position'; end;
 v_cap:=case when v_match.map_id='shlyuz' then 2400 else 220 end;
 if abs(v_x)>v_cap or abs(v_z)>v_cap or v_y < -100 or v_y > 500 then raise exception 'object_out_of_map_bounds'; end if;
 if p_damage is null or p_damage<=0 or p_damage>300 then raise exception 'invalid_damage'; end if;
 if p_source not in ('bullet','explosion','vehicle','melee') then raise exception 'invalid_damage_source'; end if;
 v_max_hp:=case p_object_kind when 'wall' then 420 when 'door' then 180 when 'window' then 80 when 'glass' then 35 when 'barrel' then 70 when 'vehicle_part' then 240 else 130 end;
 insert into public.black_tide_match_destructibles(match_id,object_id,object_kind,position,max_hp,hp)
 values(p_match_id,p_object_id,p_object_kind,p_position,v_max_hp,v_max_hp)
 on conflict(match_id,object_id) do nothing;
 select hp,max_hp,destroyed,revision into v_hp,v_max_hp,v_destroyed,v_revision
 from public.black_tide_match_destructibles where match_id=p_match_id and object_id=p_object_id for update;
 if v_destroyed then return jsonb_build_object('ok',true,'object_id',p_object_id,'hp',0,'destroyed',true,'revision',v_revision,'duplicate',true); end if;
 v_hp:=greatest(0,v_hp-least(p_damage,300));
 v_destroyed:=v_hp<=0;
 update public.black_tide_match_destructibles set hp=v_hp,destroyed=v_destroyed,revision=revision+1,updated_at=now()
 where match_id=p_match_id and object_id=p_object_id returning revision into v_revision;
 return jsonb_build_object('ok',true,'object_id',p_object_id,'hp',v_hp,'destroyed',v_destroyed,'revision',v_revision,'position',p_position,'kind',p_object_kind);
end;
$$;
revoke all on function public.bt_damage_destructible(uuid,text,text,jsonb,numeric,text) from public,anon;
grant execute on function public.bt_damage_destructible(uuid,text,text,jsonb,numeric,text) to authenticated;
