CREATE OR REPLACE FUNCTION public.bt_match_command(p_match_id uuid, p_event_id uuid, p_client_seq bigint, p_event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_uid uuid:=auth.uid(); v_player public.black_tide_match_players%rowtype; v_target public.black_tide_match_players%rowtype; v_nearest_target public.black_tide_match_players%rowtype; v_nearest_projection numeric; v_nearest_hitbox text; v_candidate_projection numeric; v_candidate_hitbox text; v_head_projection numeric; v_chest_projection numeric; v_limb_projection numeric; v_head_perp numeric; v_chest_perp numeric; v_limb_perp numeric; v_hitbox text; v_match public.black_tide_matches%rowtype; v_existing public.black_tide_match_commands%rowtype;
 v_last_seq bigint; v_kind text; v_payload jsonb; v_response jsonb; v_magazine integer; v_reload_until timestamptz;
 v_origin_x numeric; v_origin_y numeric; v_origin_z numeric; v_yaw numeric; v_pitch numeric; v_dir_x numeric; v_dir_y numeric; v_dir_z numeric;
 v_to_x numeric; v_to_y numeric; v_to_z numeric; v_projection numeric; v_perp numeric; v_tick bigint; v_now timestamptz:=clock_timestamp();
 v_damage numeric; v_rpm numeric; v_armor_absorbed numeric; v_health_damage numeric; v_killed boolean; v_base_damage numeric;
begin
 if v_uid is null then raise exception 'authentication_required' using errcode='42501'; end if;
 if p_match_id is null or p_event_id is null or p_client_seq is null or p_client_seq<1 or jsonb_typeof(p_event)<>'object' then raise exception 'invalid_match_command'; end if;
 if p_event->>'player_id' is distinct from v_uid::text then raise exception 'player_identity_mismatch'; end if;
 select * into v_player from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid for update;
 if not found then raise exception 'match_membership_required' using errcode='42501'; end if;
 select * into v_existing from public.black_tide_match_commands where match_id=p_match_id and user_id=v_uid and event_id=p_event_id;
 if found then
  if v_existing.client_seq<>p_client_seq or v_existing.payload<>p_event then raise exception 'event_id_reused_with_different_payload'; end if;
  return coalesce(v_existing.response,jsonb_build_object('ok',true,'duplicate',true));
 end if;
 select coalesce(max(client_seq),0) into v_last_seq from public.black_tide_match_commands where match_id=p_match_id and user_id=v_uid;
 if p_client_seq<>v_last_seq+1 then raise exception 'client_sequence_gap' using detail=jsonb_build_object('expected',v_last_seq+1,'received',p_client_seq)::text; end if;
 v_payload:=p_event-'event_id'-'client_seq'; v_kind:=coalesce(v_payload->>'kind','');
 if v_kind='position' then
  select * into v_match from public.black_tide_matches where id=p_match_id;
 else
  select * into v_match from public.black_tide_matches where id=p_match_id for update;
 end if;
 if not found or v_match.status not in ('waiting','active') then raise exception 'match_not_open'; end if;
 v_tick:=greatest(v_match.server_tick,floor(extract(epoch from (v_now-v_match.tick_epoch))*v_match.tick_rate)::bigint);
 if v_kind<>'position' then update public.black_tide_matches set server_tick=v_tick where id=p_match_id; end if;
 insert into public.black_tide_match_commands(match_id,user_id,event_id,client_seq,payload) values(p_match_id,v_uid,p_event_id,p_client_seq,p_event);
 if v_kind='shot' then
  if v_match.status<>'active' then raise exception 'match_not_active'; end if;
  select p.ammo_in_mag,p.reload_until,p.last_shot_at,b.rpm into v_player.ammo_in_mag,v_reload_until,v_player.last_shot_at,v_rpm from public.black_tide_match_players p join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled where p.match_id=p_match_id and p.user_id=v_uid;
  if v_reload_until is not null and v_reload_until>v_now then raise exception 'weapon_reloading'; end if;
  if v_player.ammo_in_mag<=0 then raise exception 'magazine_empty'; end if;
  if v_player.last_shot_at is not null and extract(epoch from (v_now-v_player.last_shot_at))<60.0/v_rpm then raise exception 'fire_rate_exceeded'; end if;
  update public.black_tide_match_players set ammo_in_mag=ammo_in_mag-1,last_shot_at=v_now,last_shot_tick=v_tick,
      last_shot_origin=jsonb_build_array((position->>0)::numeric,(position->>1)::numeric+1.45,(position->>2)::numeric),
      last_shot_direction=jsonb_build_array(-sin(coalesce((rotation->>1)::numeric,0))*cos(coalesce((rotation->>0)::numeric,0)),sin(coalesce((rotation->>0)::numeric,0)),-cos(coalesce((rotation->>1)::numeric,0))*cos(coalesce((rotation->>0)::numeric,0)))
   where match_id=p_match_id and user_id=v_uid;
  v_response:=jsonb_build_object('ok',true,'kind','shot','server_tick',v_tick,'ammo_in_mag',v_player.ammo_in_mag-1);
 elsif v_kind='reload' then
  select b.magazine,p.ammo_in_mag,p.reserve_ammo,p.reload_until into v_magazine,v_player.ammo_in_mag,v_player.reserve_ammo,v_reload_until
   from public.black_tide_match_players p join public.black_tide_weapon_balance b on b.weapon_id=p.weapon_id and b.enabled where p.match_id=p_match_id and p.user_id=v_uid;
  if v_reload_until is not null and v_reload_until>v_now then raise exception 'reload_already_in_progress'; end if;
  if v_player.ammo_in_mag>=v_magazine or v_player.reserve_ammo<=0 then raise exception 'reload_not_needed_or_empty_reserve'; end if;
  update public.black_tide_match_players set ammo_in_mag=least(v_magazine,ammo_in_mag+reserve_ammo),reserve_ammo=greatest(0,reserve_ammo-greatest(0,v_magazine-ammo_in_mag)),reload_until=v_now+interval '2 seconds' where match_id=p_match_id and user_id=v_uid;
  v_response:=jsonb_build_object('ok',true,'kind','reload','reload_ms',2000,'server_tick',v_tick);
 elsif v_kind='hit' then
  if v_match.status<>'active' then raise exception 'match_not_active'; end if;
  select * into v_player from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid;
  
  if v_player.last_shot_at is null or extract(epoch from (v_now-v_player.last_shot_at))>0.35 or (v_player.last_hit_at is not null and v_player.last_hit_at>=v_player.last_shot_at) then raise exception 'shot_not_authorized'; end if;
  v_origin_x:=(v_player.last_shot_origin->>0)::numeric; v_origin_y:=(v_player.last_shot_origin->>1)::numeric; v_origin_z:=(v_player.last_shot_origin->>2)::numeric;
  v_dir_x:=(v_player.last_shot_direction->>0)::numeric; v_dir_y:=(v_player.last_shot_direction->>1)::numeric; v_dir_z:=(v_player.last_shot_direction->>2)::numeric;
  v_nearest_projection:=null;
  v_nearest_hitbox:=null;
  for v_target in select * from public.black_tide_match_players
      where match_id=p_match_id and user_id<>v_uid and (v_match.mode IN ('free_for_all','arms_race') OR team<>v_player.team) and health>0
  loop
   v_to_x:=(v_target.position->>0)::numeric-v_origin_x;
   v_to_z:=(v_target.position->>2)::numeric-v_origin_z;
   v_candidate_projection:=null;
   v_candidate_hitbox:=null;

   v_head_projection:=v_to_x*v_dir_x+((v_target.position->>1)::numeric+1.58-v_origin_y)*v_dir_y+v_to_z*v_dir_z;
   if v_head_projection>0 and v_head_projection<=150 then
    v_head_perp:=sqrt(greatest(0,v_to_x*v_to_x+power((v_target.position->>1)::numeric+1.58-v_origin_y,2)+v_to_z*v_to_z-v_head_projection*v_head_projection));
    if v_head_perp<=0.32 then
     v_candidate_projection:=v_head_projection;
     v_candidate_hitbox:='head';
    end if;
   end if;

   v_chest_projection:=v_to_x*v_dir_x+((v_target.position->>1)::numeric+1.05-v_origin_y)*v_dir_y+v_to_z*v_dir_z;
   if v_chest_projection>0 and v_chest_projection<=150 then
    v_chest_perp:=sqrt(greatest(0,v_to_x*v_to_x+power((v_target.position->>1)::numeric+1.05-v_origin_y,2)+v_to_z*v_to_z-v_chest_projection*v_chest_projection));
    if v_chest_perp<=0.48 and (v_candidate_projection is null or v_chest_projection<v_candidate_projection) then
     v_candidate_projection:=v_chest_projection;
     v_candidate_hitbox:='chest';
    end if;
   end if;

   v_limb_projection:=v_to_x*v_dir_x+((v_target.position->>1)::numeric+0.42-v_origin_y)*v_dir_y+v_to_z*v_dir_z;
   if v_limb_projection>0 and v_limb_projection<=150 then
    v_limb_perp:=sqrt(greatest(0,v_to_x*v_to_x+power((v_target.position->>1)::numeric+0.42-v_origin_y,2)+v_to_z*v_to_z-v_limb_projection*v_limb_projection));
    if v_limb_perp<=0.42 and (v_candidate_projection is null or v_limb_projection<v_candidate_projection) then
     v_candidate_projection:=v_limb_projection;
     v_candidate_hitbox:='limbs';
    end if;
   end if;

   if v_candidate_projection is not null and (v_nearest_projection is null or v_candidate_projection<v_nearest_projection) then
    v_nearest_projection:=v_candidate_projection;
    v_nearest_target:=v_target;
    v_nearest_hitbox:=v_candidate_hitbox;
   end if;
  end loop;
  if v_nearest_projection is null then raise exception 'shot_ray_missed_target'; end if;
  v_target:=v_nearest_target;
  v_projection:=v_nearest_projection;
  v_hitbox:=coalesce(v_nearest_hitbox,'chest');
  if not private.bt_line_of_sight_clear(v_match.map_id,jsonb_build_array(v_origin_x,v_origin_y,v_origin_z),jsonb_build_array(v_origin_x+v_dir_x*v_projection,v_origin_y+v_dir_y*v_projection,v_origin_z+v_dir_z*v_projection)) then raise exception 'line_of_sight_blocked'; end if;
  select damage into v_base_damage from public.black_tide_weapon_balance where weapon_id=v_player.weapon_id and enabled;
  if v_base_damage is null then raise exception 'unknown_weapon_balance'; end if;
  v_damage:=least(100,greatest(0,v_base_damage*CASE v_hitbox WHEN 'head' THEN 2.25 WHEN 'limbs' THEN 0.75 ELSE 1.0 END*greatest(0,1-greatest(0,v_projection-35)/115)));
  v_armor_absorbed:=least(v_target.armor,v_damage*0.65); v_health_damage:=v_damage*0.35+greatest(0,v_damage*0.65-v_armor_absorbed); v_killed:=v_target.health-v_health_damage<=0;
  update public.black_tide_match_players set armor=greatest(0,armor-v_armor_absorbed),health=greatest(0,health-v_health_damage),deaths=deaths+case when v_killed then 1 else 0 end where match_id=p_match_id and user_id=v_target.user_id;
  update public.black_tide_match_players set last_hit_at=v_now where match_id=p_match_id and user_id=v_uid;
  if v_hitbox='head' then
   update public.black_tide_match_players set status_effects=jsonb_set(coalesce(status_effects,'{}'::jsonb),'{headshots}',to_jsonb(coalesce((status_effects->>'headshots')::integer,0)+1),true) where match_id=p_match_id and user_id=v_uid;
  end if;
  if v_killed then
   update public.black_tide_match_players set kills=kills+1 where match_id=p_match_id and user_id=v_uid;
   if v_match.mode not in ('free_for_all','arms_race') then
    update public.black_tide_matches set blue_score=blue_score+case when v_player.team='blue' then 1 else 0 end,red_score=red_score+case when v_player.team='red' then 1 else 0 end where id=p_match_id;
   end if;
  end if;
  v_response:=jsonb_build_object('ok',true,'kind','hit','server_tick',v_tick,'target_id',v_target.user_id,'damage',v_health_damage,'armor_damage',v_armor_absorbed,'killed',v_killed,'hitbox',v_hitbox,'weapon_id',v_player.weapon_id,'attacker_team',v_player.team,'attacker_id',v_uid);
 else
  v_response:=public.bt_host_event(p_match_id,v_payload);
  v_response:=coalesce(v_response,'{}'::jsonb)||jsonb_build_object('server_tick',v_tick);
 end if;
 v_response:=coalesce(v_response,'{}'::jsonb)||jsonb_build_object('event_id',p_event_id,'client_seq',p_client_seq,'duplicate',false);
 update public.black_tide_match_commands set response=v_response where match_id=p_match_id and user_id=v_uid and event_id=p_event_id;
 return v_response;
end;$function$


CREATE OR REPLACE FUNCTION private.bt_battle_pass_headshot_progress()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_delta integer;
BEGIN
  v_delta:=coalesce((NEW.status_effects->>'headshots')::integer,0)-coalesce((OLD.status_effects->>'headshots')::integer,0);
  IF v_delta>0 THEN
    PERFORM private.bt_battle_pass_award(NEW.user_id,25*v_delta,'headshots',v_delta);
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bt_battle_pass_headshot_progress ON public.black_tide_match_players;
CREATE TRIGGER bt_battle_pass_headshot_progress
AFTER UPDATE OF status_effects ON public.black_tide_match_players
FOR EACH ROW EXECUTE FUNCTION private.bt_battle_pass_headshot_progress();

REVOKE ALL ON FUNCTION private.bt_battle_pass_headshot_progress() FROM PUBLIC,anon,authenticated;
