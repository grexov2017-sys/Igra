alter table public.black_tide_matches
    add column if not exists server_tick bigint not null default 0,
    add column if not exists tick_rate integer not null default 20 check (tick_rate between 10 and 60),
    add column if not exists tick_epoch timestamptz not null default clock_timestamp();

alter table public.black_tide_match_players
    add column if not exists last_shot_tick bigint not null default 0;

create or replace function public.bt_match_snapshot(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_uid uuid := auth.uid();
    v_match public.black_tide_matches%rowtype;
    v_player public.black_tide_match_players%rowtype;
    v_last_seq bigint;
    v_players jsonb;
begin
    if v_uid is null then
        raise exception 'authentication_required' using errcode = '42501';
    end if;
    select * into v_match from public.black_tide_matches
     where id = p_match_id for share;
    if not found or not exists (
        select 1 from public.black_tide_match_players
         where match_id = p_match_id and user_id = v_uid
    ) then
        raise exception 'match_membership_required' using errcode = '42501';
    end if;
    select * into v_player from public.black_tide_match_players
     where match_id = p_match_id and user_id = v_uid;
    select coalesce(max(client_seq),0) into v_last_seq
      from public.black_tide_match_commands
     where match_id = p_match_id and user_id = v_uid;
    select coalesce(jsonb_agg(jsonb_build_object(
        'user_id',p.user_id,'team',p.team,'position',p.position,'rotation',p.rotation,
        'health',p.health,'armor',p.armor,'weapon_id',p.weapon_id,'animation',p.animation,
        'ammo_in_mag',p.ammo_in_mag,'reserve_ammo',p.reserve_ammo,
        'reload_until',p.reload_until,'kills',p.kills,'deaths',p.deaths
    ) order by p.joined_at),'[]'::jsonb) into v_players
      from public.black_tide_match_players p where p.match_id=p_match_id;
    return jsonb_build_object(
        'ok',true,'match_id',p_match_id,'status',v_match.status,'map_id',v_match.map_id,
        'mode',v_match.mode,'state',v_match.state,'blue_score',v_match.blue_score,
        'red_score',v_match.red_score,'winner',v_match.winner,
        'server_tick',v_match.server_tick,'tick_rate',v_match.tick_rate,
        'server_time',clock_timestamp(),'last_client_seq',v_last_seq,
        'self',jsonb_build_object('user_id',v_uid,'position',v_player.position,
            'rotation',v_player.rotation,'health',v_player.health,'armor',v_player.armor,
            'weapon_id',v_player.weapon_id,'ammo_in_mag',v_player.ammo_in_mag,
            'reserve_ammo',v_player.reserve_ammo,'reload_until',v_player.reload_until),
        'players',v_players
    );
end;
$function$;

revoke all on function public.bt_match_snapshot(uuid) from public, anon;
grant execute on function public.bt_match_snapshot(uuid) to authenticated;

create or replace function public.bt_match_command(
    p_match_id uuid,
    p_event_id uuid,
    p_client_seq bigint,
    p_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_uid uuid := auth.uid();
    v_player public.black_tide_match_players%rowtype;
    v_target public.black_tide_match_players%rowtype;
    v_match public.black_tide_matches%rowtype;
    v_existing public.black_tide_match_commands%rowtype;
    v_last_seq bigint;
    v_kind text;
    v_payload jsonb;
    v_response jsonb;
    v_magazine integer;
    v_reload_until timestamptz;
    v_origin_x numeric;
    v_origin_y numeric;
    v_origin_z numeric;
    v_yaw numeric;
    v_pitch numeric;
    v_dir_x numeric;
    v_dir_y numeric;
    v_dir_z numeric;
    v_to_x numeric;
    v_to_y numeric;
    v_to_z numeric;
    v_projection numeric;
    v_perp numeric;
    v_target_radius numeric := 0.85;
    v_now timestamptz := clock_timestamp();
    v_tick bigint;
    v_damage numeric;
    v_armor_absorbed numeric;
    v_health_damage numeric;
    v_killed boolean;
    v_base_damage numeric;
begin
    if v_uid is null then raise exception 'authentication_required' using errcode='42501'; end if;
    if p_match_id is null or p_event_id is null or p_client_seq is null or p_client_seq<1
       or jsonb_typeof(p_event)<>'object' then raise exception 'invalid_match_command'; end if;
    if p_event->>'player_id' is distinct from v_uid::text then raise exception 'player_identity_mismatch'; end if;

    select * into v_player from public.black_tide_match_players
     where match_id=p_match_id and user_id=v_uid for update;
    if not found then raise exception 'match_membership_required' using errcode='42501'; end if;

    select * into v_existing from public.black_tide_match_commands
     where match_id=p_match_id and user_id=v_uid and event_id=p_event_id;
    if found then
        if v_existing.client_seq<>p_client_seq or v_existing.payload<>p_event then
            raise exception 'event_id_reused_with_different_payload';
        end if;
        return coalesce(v_existing.response,jsonb_build_object('ok',true,'duplicate',true));
    end if;

    select coalesce(max(client_seq),0) into v_last_seq
      from public.black_tide_match_commands where match_id=p_match_id and user_id=v_uid;
    if p_client_seq<>v_last_seq+1 then
        raise exception 'client_sequence_gap' using
          detail=jsonb_build_object('expected',v_last_seq+1,'received',p_client_seq)::text;
    end if;

    select * into v_match from public.black_tide_matches where id=p_match_id for update;
    if not found or v_match.status not in ('waiting','active') then raise exception 'match_not_open'; end if;
    v_tick := greatest(v_match.server_tick+1,
        floor(extract(epoch from (v_now-v_match.tick_epoch))*v_match.tick_rate)::bigint);
    update public.black_tide_matches set server_tick=v_tick where id=p_match_id;

    v_payload := p_event-'event_id'-'client_seq';
    v_kind := coalesce(v_payload->>'kind','');
    insert into public.black_tide_match_commands(match_id,user_id,event_id,client_seq,payload)
    values(p_match_id,v_uid,p_event_id,p_client_seq,p_event);

    if v_kind='shot' then
        if v_match.status<>'active' then raise exception 'match_not_active'; end if;
        select b.magazine,p.ammo_in_mag,p.reload_until,p.rotation,p.position,p.last_shot_at,p.weapon_id
          into v_magazine,v_player.ammo_in_mag,v_reload_until,v_player.rotation,v_player.position,
               v_player.last_shot_at,v_player.weapon_id
          from public.black_tide_match_players p
          join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled
         where p.match_id=p_match_id and p.user_id=v_uid;
        if v_reload_until is not null and v_reload_until>v_now then raise exception 'weapon_reloading'; end if;
        if v_player.ammo_in_mag<=0 then raise exception 'magazine_empty'; end if;
        update public.black_tide_match_players
           set ammo_in_mag=ammo_in_mag-1,last_shot_at=v_now,last_shot_tick=v_tick
         where match_id=p_match_id and user_id=v_uid;
        v_response:=jsonb_build_object('ok',true,'kind','shot','server_tick',v_tick,
            'ammo_in_mag',v_player.ammo_in_mag-1);
    elsif v_kind='reload' then
        select b.magazine,p.ammo_in_mag,p.reserve_ammo,p.reload_until
          into v_magazine,v_player.ammo_in_mag,v_player.reserve_ammo,v_reload_until
          from public.black_tide_match_players p
          join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled
         where p.match_id=p_match_id and p.user_id=v_uid;
        if v_reload_until is not null and v_reload_until>v_now then raise exception 'reload_already_in_progress'; end if;
        if v_player.ammo_in_mag>=v_magazine or v_player.reserve_ammo<=0 then raise exception 'reload_not_needed_or_empty_reserve'; end if;
        update public.black_tide_match_players
           set ammo_in_mag=least(v_magazine,ammo_in_mag+reserve_ammo),
               reserve_ammo=greatest(0,reserve_ammo-greatest(0,v_magazine-ammo_in_mag)),
               reload_until=v_now+interval '2 seconds'
         where match_id=p_match_id and user_id=v_uid;
        v_response:=jsonb_build_object('ok',true,'kind','reload','reload_ms',2000,'server_tick',v_tick);
    elsif v_kind='hit' then
        if v_match.status<>'active' then raise exception 'match_not_active'; end if;
        select * into v_player from public.black_tide_match_players
         where match_id=p_match_id and user_id=v_uid;
        select * into v_target from public.black_tide_match_players
         where match_id=p_match_id and user_id=(v_payload->>'target_id')::uuid;
        if v_target.user_id is null or v_target.team=v_player.team or v_target.health<=0 then
            raise exception 'invalid_target';
        end if;
        if v_player.last_shot_at is null or v_player.last_shot_tick<>v_tick
           and extract(epoch from (v_now-v_player.last_shot_at))>0.35 then
            raise exception 'shot_not_authorized';
        end if;
        v_yaw:=coalesce((v_player.rotation->>1)::numeric,0);
        v_pitch:=coalesce((v_player.rotation->>0)::numeric,0);
        v_dir_x:=-sin(v_yaw)*cos(v_pitch);
        v_dir_y:=sin(v_pitch);
        v_dir_z:=-cos(v_yaw)*cos(v_pitch);
        v_origin_x:=coalesce((v_player.position->>0)::numeric,0);
        v_origin_y:=coalesce((v_player.position->>1)::numeric,0)+1.45;
        v_origin_z:=coalesce((v_player.position->>2)::numeric,0);
        v_to_x:=(v_target.position->>0)::numeric-v_origin_x;
        v_to_y:=(v_target.position->>1)::numeric+0.95-v_origin_y;
        v_to_z:=(v_target.position->>2)::numeric-v_origin_z;
        v_projection:=v_to_x*v_dir_x+v_to_y*v_dir_y+v_to_z*v_dir_z;
        if v_projection<=0 or v_projection>150 then raise exception 'ray_target_out_of_range'; end if;
        v_perp:=sqrt(greatest(0,v_to_x*v_to_x+v_to_y*v_to_y+v_to_z*v_to_z-v_projection*v_projection));
        if v_perp>v_target_radius then raise exception 'shot_ray_missed_target'; end if;
        if not private.bt_line_of_sight_clear(v_match.map_id,
            jsonb_build_array(v_origin_x,v_origin_y,v_origin_z),
            jsonb_build_array(v_origin_x+v_dir_x*v_projection,
                              v_origin_y+v_dir_y*v_projection,
                              v_origin_z+v_dir_z*v_projection)) then
            raise exception 'line_of_sight_blocked';
        end if;
        select damage into v_base_damage from public.black_tide_weapon_balance
         where weapon_id=v_player.weapon_id and enabled;
        if v_base_damage is null then raise exception 'unknown_weapon_balance'; end if;
        v_damage:=least(100,greatest(0,v_base_damage*greatest(0,1-greatest(0,v_projection-35)/115)));
        v_armor_absorbed:=least(v_target.armor,v_damage*0.65);
        v_health_damage:=v_damage*0.35+greatest(0,v_damage*0.65-v_armor_absorbed);
        v_killed:=v_target.health-v_health_damage<=0;
        update public.black_tide_match_players
           set armor=greatest(0,armor-v_armor_absorbed),
               health=greatest(0,health-v_health_damage),
               deaths=deaths+case when v_killed then 1 else 0 end
         where match_id=p_match_id and user_id=v_target.user_id;
        update public.black_tide_match_players set last_hit_at=v_now
         where match_id=p_match_id and user_id=v_uid;
        if v_killed then
            update public.black_tide_match_players set kills=kills+1
             where match_id=p_match_id and user_id=v_uid;
            update public.black_tide_matches
               set blue_score=blue_score+case when v_player.team='blue' then 1 else 0 end,
                   red_score=red_score+case when v_player.team='red' then 1 else 0 end
             where id=p_match_id;
        end if;
        v_response:=jsonb_build_object('ok',true,'kind','hit','server_tick',v_tick,
            'target_id',v_target.user_id,'damage',v_health_damage,
            'armor_damage',v_armor_absorbed,'killed',v_killed,'hitbox','chest');
    else
        v_response:=public.bt_host_event(p_match_id,v_payload);
        v_response:=coalesce(v_response,'{}'::jsonb)||jsonb_build_object('server_tick',v_tick);
    end if;

    v_response:=coalesce(v_response,'{}'::jsonb)||
        jsonb_build_object('event_id',p_event_id,'client_seq',p_client_seq,'duplicate',false);
    update public.black_tide_match_commands set response=v_response
     where match_id=p_match_id and user_id=v_uid and event_id=p_event_id;
    return v_response;
end;
$function$;

revoke all on function public.bt_match_command(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.bt_match_command(uuid,uuid,bigint,jsonb) to authenticated;
