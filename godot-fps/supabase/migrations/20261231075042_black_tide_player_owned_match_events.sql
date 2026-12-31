-- Authenticated players submit only their own match events; host lifecycle events remain host-only.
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

revoke all on function public.bt_host_event(uuid,jsonb) from public;
grant execute on function public.bt_host_event(uuid,jsonb) to authenticated;
revoke all on function public.bt_player_event(uuid,jsonb) from public;
grant execute on function public.bt_player_event(uuid,jsonb) to authenticated;
