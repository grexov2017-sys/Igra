ALTER TABLE public.black_tide_grenade_states ADD COLUMN IF NOT EXISTS last_simulated_at timestamptz NOT NULL DEFAULT now();
CREATE OR REPLACE FUNCTION private.bt_tick_active_grenades(p_now timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  g record; target record; owner_team text;
  steps integer; step_no integer; age numeric; fuse numeric;
  x numeric; y numeric; z numeric; vx numeric; vy numeric; vz numeric;
  nx numeric; ny numeric; nz numeric; dist numeric; radius numeric; base_damage numeric;
  damage numeric; armor_hit numeric; health_hit numeric; killed boolean;
  affected jsonb; result jsonb; event_payload jsonb; effect_until timestamptz;
  detonated_count integer:=0;
BEGIN
  FOR g IN
    SELECT gs.*,mm.map_id,mm.server_tick
    FROM public.black_tide_grenade_states gs
    JOIN public.black_tide_matches mm ON mm.id=gs.match_id
    WHERE gs.status='flying' AND mm.status='active'
    ORDER BY gs.thrown_at
    FOR UPDATE OF gs SKIP LOCKED
  LOOP
    SELECT team INTO owner_team FROM public.black_tide_match_players WHERE match_id=g.match_id AND user_id=g.owner_user_id;
    IF owner_team IS NULL THEN
      UPDATE public.black_tide_grenade_states SET status='expired' WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
      CONTINUE;
    END IF;
    steps:=least(20,greatest(0,floor(extract(epoch from (p_now-g.last_simulated_at))*20)::integer));
    x:=(g.position->>0)::numeric; y:=(g.position->>1)::numeric; z:=(g.position->>2)::numeric;
    vx:=(g.velocity->>0)::numeric; vy:=(g.velocity->>1)::numeric; vz:=(g.velocity->>2)::numeric;
    FOR step_no IN 1..steps LOOP
      nx:=x+vx*0.05; ny:=y+vy*0.05-0.0225; nz:=z+vz*0.05;
      vy:=vy-0.9;
      IF ny<=0.12 THEN
        ny:=0.12; vy:=abs(vy)*0.42; vx:=vx*0.72; vz:=vz*0.72;
        IF abs(vy)<0.7 THEN vy:=0; vx:=vx*0.75; vz:=vz*0.75; END IF;
      ELSIF NOT private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array(nx,ny,nz)) THEN
        nx:=x; ny:=y; nz:=z; vx:=-vx*0.48; vy:=abs(vy)*0.35; vz:=-vz*0.48;
      END IF;
      x:=nx; y:=ny; z:=nz;
    END LOOP;
    UPDATE public.black_tide_grenade_states
      SET position=jsonb_build_array(x,y,z),velocity=jsonb_build_array(vx,vy,vz),last_simulated_at=g.last_simulated_at+(steps*interval '50 milliseconds')
      WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
    age:=greatest(0,extract(epoch from (p_now-g.thrown_at)));
    fuse:=CASE g.grenade_type WHEN 'V40' THEN 1.2 WHEN 'Flashbang' THEN 2.5 WHEN 'C4' THEN 1e9 WHEN 'Claymore' THEN 1e9 ELSE 3.0 END;
    IF age<fuse THEN CONTINUE; END IF;
    affected:='[]'::jsonb;
    IF g.grenade_type IN ('M67-T','V40','Thermite') THEN
      radius:=CASE WHEN g.grenade_type='Thermite' THEN 5.0 ELSE 7.0 END;
      base_damage:=CASE WHEN g.grenade_type='Thermite' THEN 24.0 ELSE 30.0 END;
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 FOR UPDATE LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=radius AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          damage:=base_damage*greatest(0,1-dist/radius);
          armor_hit:=least(target.armor,damage*0.65);
          health_hit:=damage*0.35+greatest(0,damage*0.65-armor_hit);
          killed:=target.health-health_hit<=0;
          UPDATE public.black_tide_match_players SET armor=greatest(0,armor-armor_hit),health=greatest(0,health-health_hit),deaths=deaths+CASE WHEN killed THEN 1 ELSE 0 END WHERE match_id=g.match_id AND user_id=target.user_id;
          IF killed THEN
            UPDATE public.black_tide_match_players SET kills=kills+1 WHERE match_id=g.match_id AND user_id=g.owner_user_id;
            UPDATE public.black_tide_matches SET blue_score=blue_score+CASE WHEN owner_team='blue' THEN 1 ELSE 0 END,red_score=red_score+CASE WHEN owner_team='red' THEN 1 ELSE 0 END WHERE id=g.match_id;
          END IF;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'damage',health_hit,'armor_damage',armor_hit,'killed',killed));
        END IF;
      END LOOP;
    ELSIF g.grenade_type='Flashbang' THEN
      effect_until:=p_now+interval '2500 milliseconds';
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=12 AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          UPDATE public.black_tide_match_players SET status_effects=coalesce(status_effects,'{}'::jsonb)||jsonb_build_object('flash_blind_until',extract(epoch from effect_until)) WHERE match_id=g.match_id AND user_id=target.user_id;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'effect','flash','until',extract(epoch from effect_until)));
        END IF;
      END LOOP;
    ELSIF g.grenade_type IN ('Cryo','Tear Gas') THEN
      effect_until:=p_now+interval '6 seconds';
      FOR target IN SELECT * FROM public.black_tide_match_players WHERE match_id=g.match_id AND team<>owner_team AND health>0 LOOP
        dist:=sqrt(power((target.position->>0)::numeric-x,2)+power((target.position->>1)::numeric+0.9-y,2)+power((target.position->>2)::numeric-z,2));
        IF dist<=5 AND private.bt_line_of_sight_clear(g.map_id,jsonb_build_array(x,y,z),jsonb_build_array((target.position->>0)::numeric,(target.position->>1)::numeric+0.9,(target.position->>2)::numeric)) THEN
          UPDATE public.black_tide_match_players SET status_effects=coalesce(status_effects,'{}'::jsonb)||CASE WHEN g.grenade_type='Cryo' THEN jsonb_build_object('cryo_slow_until',extract(epoch from effect_until)) ELSE jsonb_build_object('gas_exposure_until',extract(epoch from effect_until)) END WHERE match_id=g.match_id AND user_id=target.user_id;
          affected:=affected||jsonb_build_array(jsonb_build_object('user_id',target.user_id,'effect',lower(g.grenade_type),'until',extract(epoch from effect_until)));
        END IF;
      END LOOP;
    END IF;
    UPDATE public.black_tide_grenade_states SET status='detonated',position=jsonb_build_array(x,y,z),detonated_at=p_now WHERE match_id=g.match_id AND grenade_id=g.grenade_id;
    result:=jsonb_build_object('ok',true,'kind','grenade','stage','detonated','id',g.grenade_id,'grenade_type',g.grenade_type,'position',jsonb_build_array(x,y,z),'affected',affected,'server_tick',g.server_tick);
    event_payload:=jsonb_build_object('kind','grenade','stage','detonated','id',g.grenade_id,'grenade_type',g.grenade_type,'player_id',g.owner_user_id);
    UPDATE public.black_tide_matches SET state=state||jsonb_build_object('last_grenade',result) WHERE id=g.match_id;
    PERFORM realtime.send(jsonb_build_object('kind','server_result','event',event_payload,'result',result),'server_result','bt_room_'||g.match_id::text,true);
    detonated_count:=detonated_count+1;
  END LOOP;
  RETURN detonated_count;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_tick_active_grenades(timestamptz) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.bt_player_capsules_clear(p_match_id uuid,p_user_id uuid,p_from jsonb,p_to jsonb,p_radius numeric DEFAULT 0.42,p_height numeric DEFAULT 1.8)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_player record;
  x0 numeric; z0 numeric; x1 numeric; z1 numeric;
  dx numeric; dz numeric; denom numeric; t numeric;
  closest_x numeric; closest_z numeric; horizontal_sq numeric;
  path_min_y numeric; path_max_y numeric;
BEGIN
  IF jsonb_typeof(p_from)<>'array' OR jsonb_array_length(p_from)<>3 OR jsonb_typeof(p_to)<>'array' OR jsonb_array_length(p_to)<>3 OR p_radius<=0 OR p_height<=p_radius*2 THEN
    RAISE EXCEPTION 'invalid_player_capsule_path';
  END IF;
  x0:=(p_from->>0)::numeric; z0:=(p_from->>2)::numeric;
  x1:=(p_to->>0)::numeric; z1:=(p_to->>2)::numeric;
  dx:=x1-x0; dz:=z1-z0; denom:=dx*dx+dz*dz;
  path_min_y:=least((p_from->>1)::numeric,(p_to->>1)::numeric);
  path_max_y:=greatest((p_from->>1)::numeric,(p_to->>1)::numeric)+p_height;
  FOR v_player IN SELECT user_id,position FROM public.black_tide_match_players WHERE match_id=p_match_id AND user_id<>p_user_id AND health>0 LOOP
    IF path_min_y < (v_player.position->>1)::numeric+p_height AND path_max_y > (v_player.position->>1)::numeric THEN
      IF denom<0.000001 THEN
        t:=0;
      ELSE
        t:=greatest(0,least(1,(((v_player.position->>0)::numeric-x0)*dx+((v_player.position->>2)::numeric-z0)*dz)/denom));
      END IF;
      closest_x:=x0+t*dx; closest_z:=z0+t*dz;
      horizontal_sq:=power((v_player.position->>0)::numeric-closest_x,2)+power((v_player.position->>2)::numeric-closest_z,2);
      IF horizontal_sq < power(p_radius*2,2) THEN RETURN false; END IF;
    END IF;
  END LOOP;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION private.bt_player_capsules_clear(uuid,uuid,jsonb,jsonb,numeric,numeric) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.bt_host_event(p_match_id uuid, p_event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_match public.black_tide_matches%rowtype;
 v_target public.black_tide_match_players%rowtype;
 v_source public.black_tide_match_players%rowtype;
 v_kind text; v_response jsonb;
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
 v_weapon jsonb;
 v_attachment_damage numeric:=0;
 v_yaw numeric; v_pitch numeric;
 v_grenade_id text; v_grenade_type text; v_grenade_stage text;
 v_grenade_pos jsonb; v_grenade_velocity jsonb; v_next_pos jsonb; v_grenade_thrown_at timestamptz;
 v_elapsed_ticks integer; v_step integer; v_age numeric; v_fuse numeric;
 v_gx numeric; v_gy numeric; v_gz numeric; v_gvx numeric; v_gvy numeric; v_gvz numeric;
 v_nx numeric; v_ny numeric; v_nz numeric; v_blast_radius numeric; v_blast_damage numeric;
 v_affected jsonb:='[]'::jsonb; v_effect_until timestamptz;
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
   v_authoritative_winner:=private.bt_mode_winner(p_match_id);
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
   if not private.bt_capsule_path_clear(v_match.map_id,v_pos,v_pos,0.42,1.8) AND private.bt_player_capsules_clear(p_match_id,auth.uid(),v_pos,v_pos,0.42,1.8) then raise exception 'respawn_inside_geometry'; end if;
   update public.black_tide_match_players set health=100,armor=100,position=v_pos,position_initialized=true,last_event_at=v_now,last_shot_at=null,last_hit_at=null where match_id=p_match_id and user_id=v_source.user_id;
 elsif v_kind='position' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null then raise exception 'unknown_player'; end if;
   v_pos:=v_source.position; v_target_pos:=p_event->'position';
   v_dist:=sqrt(power((v_pos->>0)::numeric-(v_target_pos->>0)::numeric,2)+power((v_pos->>1)::numeric-(v_target_pos->>1)::numeric,2)+power((v_pos->>2)::numeric-(v_target_pos->>2)::numeric,2));
   v_elapsed:=least(1.0,greatest(0.1,extract(epoch from (v_now-v_source.last_event_at))));
   if v_source.position_initialized and v_dist>8.5*v_elapsed+1.0 then raise exception 'movement_speed_exceeded'; end if;
   if v_source.position_initialized and not private.bt_capsule_path_clear(v_match.map_id,v_pos,v_target_pos,0.42,1.8) AND private.bt_player_capsules_clear(p_match_id,auth.uid(),v_pos,v_target_pos,0.42,1.8) then raise exception 'movement_capsule_collision'; end if;
   update public.black_tide_match_players set position=p_event->'position',position_initialized=true,rotation=p_event->'rotation',animation=left(coalesce(p_event->>'animation','idle'),24),last_event_at=v_now where match_id=p_match_id and user_id=v_source.user_id;
 elsif v_kind='loadout' then
   update public.black_tide_match_players set weapon_id=left(coalesce(p_event->>'weapon_id','BT-AR01'),48),skin_id=left(coalesce(p_event->>'skin_id',''),64) where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
 elsif v_kind='shot' then
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=(p_event->>'player_id')::uuid;
   if v_source.user_id is null then raise exception 'unknown_shooter'; end if;
   select rpm into v_rpm from public.black_tide_weapon_balance where weapon_id=v_source.weapon_id and enabled;
   if v_rpm is null then raise exception 'unknown_weapon_balance'; end if;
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
   if not private.bt_line_of_sight_clear(v_match.map_id,v_pos,v_target_pos) then raise exception 'line_of_sight_blocked'; end if;
   select damage into v_base_damage from public.black_tide_weapon_balance where weapon_id=v_source.weapon_id and enabled;
   if v_base_damage is null then raise exception 'unknown_weapon_balance'; end if;
   select coalesce(sum(a.damage_delta),0) into v_attachment_damage from public.black_tide_weapon_attachments a where a.attachment_id in (select jsonb_array_elements_text(coalesce(p_event->'attachments','[]'::jsonb)));
   v_base_damage:=greatest(0,v_base_damage+v_attachment_damage);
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
   select * into v_source from public.black_tide_match_players where match_id=p_match_id and user_id=auth.uid();
   v_grenade_id:=left(coalesce(p_event->>'id',''),96);
   v_grenade_type:=coalesce(p_event->>'grenade_type','');
   v_grenade_stage:=coalesce(p_event->>'stage','');
   if v_source.user_id is null or v_grenade_id='' or v_grenade_type not in ('M67-T','V40','Flashbang','Thermite','Cryo','M18 White','Red Smoke','Blue Smoke','Green Smoke','Yellow Smoke','Tear Gas','C4','Claymore') then raise exception 'invalid_grenade_event'; end if;
   if v_grenade_stage='thrown' then
     if exists(select 1 from public.black_tide_grenade_states where match_id=p_match_id and grenade_id=v_grenade_id) then raise exception 'grenade_id_already_used'; end if;
     v_yaw:=coalesce((v_source.rotation->>1)::numeric,0);
     v_pitch:=coalesce((v_source.rotation->>0)::numeric,0);
     v_gx:=(v_source.position->>0)::numeric;
     v_gy:=(v_source.position->>1)::numeric+1.25;
     v_gz:=(v_source.position->>2)::numeric;
     v_gvx:=-sin(v_yaw)*cos(v_pitch)*12.0;
     v_gvy:=sin(v_pitch)*12.0+4.2;
     v_gvz:=-cos(v_yaw)*cos(v_pitch)*12.0;
     v_grenade_pos:=jsonb_build_array(v_gx,v_gy,v_gz);
     v_grenade_velocity:=jsonb_build_array(v_gvx,v_gvy,v_gvz);
     insert into public.black_tide_grenade_states(match_id,grenade_id,owner_user_id,grenade_type,status,position,velocity,thrown_at,last_simulated_at)
     values(p_match_id,v_grenade_id,auth.uid(),v_grenade_type,'flying',v_grenade_pos,v_grenade_velocity,v_now,v_now);
     v_response:=jsonb_build_object('ok',true,'kind','grenade','stage','thrown','id',v_grenade_id,'grenade_type',v_grenade_type,'position',v_grenade_pos,'velocity',v_grenade_velocity,'server_tick',v_match.server_tick);
   elsif v_grenade_stage='detonated' then
     select position,velocity,thrown_at into v_grenade_pos,v_grenade_velocity,v_now
       from public.black_tide_grenade_states where match_id=p_match_id and grenade_id=v_grenade_id and owner_user_id=auth.uid() and status='flying' for update;
     if not found then raise exception 'grenade_not_active'; end if;
     v_age:=greatest(0,extract(epoch from (clock_timestamp()-v_now)));
     v_fuse:=case v_grenade_type when 'V40' then 1.2 when 'Flashbang' then 2.5 when 'C4' then 0.0 when 'Claymore' then 0.0 else 3.0 end;
     if extract(epoch from (clock_timestamp()-v_grenade_thrown_at))+0.05<v_fuse then raise exception 'grenade_fuse_not_elapsed'; end if;
     v_elapsed_ticks:=least(200,greatest(0,floor(v_age/0.05)::integer));
     v_gx:=(v_grenade_pos->>0)::numeric; v_gy:=(v_grenade_pos->>1)::numeric; v_gz:=(v_grenade_pos->>2)::numeric;
     v_gvx:=(v_grenade_velocity->>0)::numeric; v_gvy:=(v_grenade_velocity->>1)::numeric; v_gvz:=(v_grenade_velocity->>2)::numeric;
     for v_step in 1..v_elapsed_ticks loop
       v_nx:=v_gx+v_gvx*0.05; v_ny:=v_gy+v_gvy*0.05-0.5*18.0*0.05*0.05; v_nz:=v_gz+v_gvz*0.05;
       v_gvy:=v_gvy-18.0*0.05;
       if v_ny<=0.12 then
         v_ny:=0.12; v_gvy:=abs(v_gvy)*0.42; v_gvx:=v_gvx*0.72; v_gvz:=v_gvz*0.72;
         if abs(v_gvy)<0.7 then v_gvy:=0; v_gvx:=v_gvx*0.75; v_gvz:=v_gvz*0.75; end if;
       elsif not private.bt_line_of_sight_clear(v_match.map_id,jsonb_build_array(v_gx,v_gy,v_gz),jsonb_build_array(v_nx,v_ny,v_nz)) then
         v_nx:=v_gx; v_ny:=v_gy; v_nz:=v_gz; v_gvx:=-v_gvx*0.48; v_gvy:=abs(v_gvy)*0.35; v_gvz:=-v_gvz*0.48;
       end if;
       v_gx:=v_nx; v_gy:=v_ny; v_gz:=v_nz;
     end loop;
     v_grenade_pos:=jsonb_build_array(v_gx,v_gy,v_gz);
     if v_grenade_type in ('M67-T','V40','Thermite','C4','Claymore') then
       v_blast_radius:=case when v_grenade_type='C4' then 8.0 else 7.0 end;
       v_blast_damage:=case when v_grenade_type='C4' then 45.0 else 30.0 end;
       for v_target in select * from public.black_tide_match_players where match_id=p_match_id and team<>v_source.team and health>0 for update loop
         v_dist:=sqrt(power((v_target.position->>0)::numeric-v_gx,2)+power((v_target.position->>1)::numeric+0.9-v_gy,2)+power((v_target.position->>2)::numeric-v_gz,2));
         if v_dist<=v_blast_radius and private.bt_line_of_sight_clear(v_match.map_id,v_grenade_pos,jsonb_build_array((v_target.position->>0)::numeric,(v_target.position->>1)::numeric+0.9,(v_target.position->>2)::numeric)) then
           v_damage:=v_blast_damage*greatest(0,1-v_dist/v_blast_radius);
           v_armor_absorbed:=least(v_target.armor,v_damage*0.65);
           v_health_damage:=v_damage*0.35+greatest(0,v_damage*0.65-v_armor_absorbed);
           v_killed:=v_target.health-v_health_damage<=0;
           update public.black_tide_match_players set armor=greatest(0,armor-v_armor_absorbed),health=greatest(0,health-v_health_damage),deaths=deaths+case when v_killed then 1 else 0 end where match_id=p_match_id and user_id=v_target.user_id;
           if v_killed then
             update public.black_tide_match_players set kills=kills+1 where match_id=p_match_id and user_id=auth.uid();
             update public.black_tide_matches set blue_score=blue_score+case when v_source.team='blue' then 1 else 0 end,red_score=red_score+case when v_source.team='red' then 1 else 0 end where id=p_match_id;
           end if;
           v_affected:=v_affected||jsonb_build_array(jsonb_build_object('user_id',v_target.user_id,'damage',v_health_damage,'armor_damage',v_armor_absorbed,'killed',v_killed));
         end if;
       end loop;
     elsif v_grenade_type='Flashbang' then
       v_effect_until:=clock_timestamp()+interval '2500 milliseconds';
       for v_target in select * from public.black_tide_match_players where match_id=p_match_id and team<>v_source.team and health>0 loop
         v_dist:=sqrt(power((v_target.position->>0)::numeric-v_gx,2)+power((v_target.position->>1)::numeric+0.9-v_gy,2)+power((v_target.position->>2)::numeric-v_gz,2));
         if v_dist<=12 and private.bt_line_of_sight_clear(v_match.map_id,v_grenade_pos,jsonb_build_array((v_target.position->>0)::numeric,(v_target.position->>1)::numeric+0.9,(v_target.position->>2)::numeric)) then
           update public.black_tide_match_players set status_effects=coalesce(status_effects,'{}'::jsonb)||jsonb_build_object('flash_blind_until',extract(epoch from v_effect_until)) where match_id=p_match_id and user_id=v_target.user_id;
           v_affected:=v_affected||jsonb_build_array(jsonb_build_object('user_id',v_target.user_id,'effect','flash','until',extract(epoch from v_effect_until)));
         end if;
       end loop;
     end if;
     update public.black_tide_grenade_states set status='detonated',position=v_grenade_pos,detonated_at=clock_timestamp() where match_id=p_match_id and grenade_id=v_grenade_id;
     v_response:=jsonb_build_object('ok',true,'kind','grenade','stage','detonated','id',v_grenade_id,'grenade_type',v_grenade_type,'position',v_grenade_pos,'affected',v_affected,'server_tick',v_match.server_tick);
   else
     raise exception 'invalid_grenade_stage';
   end if;
   update public.black_tide_matches set state=state||jsonb_build_object('last_grenade',v_response) where id=p_match_id;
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
end $function$
;


CREATE OR REPLACE FUNCTION public.bt_server_tick_all()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
  v_now timestamptz:=clock_timestamp();
  v_count integer:=0;
  v_max_tick bigint:=0;
  v_grenades integer:=0;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' THEN
    RAISE EXCEPTION 'server_role_required' USING errcode='42501';
  END IF;
  UPDATE public.black_tide_matches
  SET server_tick=greatest(server_tick,floor(extract(epoch from (v_now-tick_epoch))*tick_rate)::bigint)
  WHERE status='active';
  UPDATE public.black_tide_match_players p
  SET health=greatest(0,p.health-0.1),deaths=p.deaths+CASE WHEN p.health<=0.1 THEN 1 ELSE 0 END
  WHERE p.health>0 AND EXISTS(SELECT 1 FROM public.black_tide_matches m WHERE m.id=p.match_id AND m.status='active')
    AND coalesce((p.status_effects->>'gas_exposure_until')::numeric,0)>extract(epoch from v_now);
  GET DIAGNOSTICS v_count=ROW_COUNT;
  v_grenades:=private.bt_tick_active_grenades(v_now);
  SELECT coalesce(max(server_tick),0) INTO v_max_tick FROM public.black_tide_matches WHERE status='active';
  RETURN jsonb_build_object('ok',true,'server_time',v_now,'tick_rate',20,'active_matches_touched',v_count,'grenades_detonated',v_grenades,'max_server_tick',v_max_tick);
END;
$function$;
REVOKE ALL ON FUNCTION public.bt_server_tick_all() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bt_server_tick_all() TO service_role;

alter table public.black_tide_matches add column if not exists server_tick bigint not null default 0, add column if not exists tick_rate integer not null default 20 check (tick_rate between 10 and 60), add column if not exists tick_epoch timestamptz not null default clock_timestamp();
alter table public.black_tide_match_players add column if not exists last_shot_tick bigint not null default 0, add column if not exists last_shot_origin jsonb, add column if not exists last_shot_direction jsonb;

CREATE OR REPLACE FUNCTION public.bt_match_command(p_match_id uuid, p_event_id uuid, p_client_seq bigint, p_event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_uid uuid:=auth.uid(); v_player public.black_tide_match_players%rowtype; v_target public.black_tide_match_players%rowtype; v_match public.black_tide_matches%rowtype; v_existing public.black_tide_match_commands%rowtype;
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
 select * into v_match from public.black_tide_matches where id=p_match_id for update;
 if not found or v_match.status not in ('waiting','active') then raise exception 'match_not_open'; end if;
 v_tick:=greatest(v_match.server_tick,floor(extract(epoch from (v_now-v_match.tick_epoch))*v_match.tick_rate)::bigint);
 update public.black_tide_matches set server_tick=v_tick where id=p_match_id;
 v_payload:=p_event-'event_id'-'client_seq'; v_kind:=coalesce(v_payload->>'kind','');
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
  select * into v_target from public.black_tide_match_players where match_id=p_match_id and user_id=(v_payload->>'target_id')::uuid;
  if v_target.user_id is null or v_target.team=v_player.team or v_target.health<=0 then raise exception 'invalid_target'; end if;
  if v_player.last_shot_at is null or extract(epoch from (v_now-v_player.last_shot_at))>0.35 or (v_player.last_hit_at is not null and v_player.last_hit_at>=v_player.last_shot_at) then raise exception 'shot_not_authorized'; end if;
  v_origin_x:=(v_player.last_shot_origin->>0)::numeric; v_origin_y:=(v_player.last_shot_origin->>1)::numeric; v_origin_z:=(v_player.last_shot_origin->>2)::numeric;
  v_dir_x:=(v_player.last_shot_direction->>0)::numeric; v_dir_y:=(v_player.last_shot_direction->>1)::numeric; v_dir_z:=(v_player.last_shot_direction->>2)::numeric;
  v_to_x:=(v_target.position->>0)::numeric-v_origin_x; v_to_y:=(v_target.position->>1)::numeric+0.95-v_origin_y; v_to_z:=(v_target.position->>2)::numeric-v_origin_z;
  v_projection:=v_to_x*v_dir_x+v_to_y*v_dir_y+v_to_z*v_dir_z;
  if v_projection<=0 or v_projection>150 then raise exception 'ray_target_out_of_range'; end if;
  v_perp:=sqrt(greatest(0,v_to_x*v_to_x+v_to_y*v_to_y+v_to_z*v_to_z-v_projection*v_projection));
  if v_perp>0.85 then raise exception 'shot_ray_missed_target'; end if;
  if not private.bt_line_of_sight_clear(v_match.map_id,jsonb_build_array(v_origin_x,v_origin_y,v_origin_z),jsonb_build_array(v_origin_x+v_dir_x*v_projection,v_origin_y+v_dir_y*v_projection,v_origin_z+v_dir_z*v_projection)) then raise exception 'line_of_sight_blocked'; end if;
  select damage into v_base_damage from public.black_tide_weapon_balance where weapon_id=v_player.weapon_id and enabled;
  if v_base_damage is null then raise exception 'unknown_weapon_balance'; end if;
  v_damage:=least(100,greatest(0,v_base_damage*greatest(0,1-greatest(0,v_projection-35)/115)));
  v_armor_absorbed:=least(v_target.armor,v_damage*0.65); v_health_damage:=v_damage*0.35+greatest(0,v_damage*0.65-v_armor_absorbed); v_killed:=v_target.health-v_health_damage<=0;
  update public.black_tide_match_players set armor=greatest(0,armor-v_armor_absorbed),health=greatest(0,health-v_health_damage),deaths=deaths+case when v_killed then 1 else 0 end where match_id=p_match_id and user_id=v_target.user_id;
  update public.black_tide_match_players set last_hit_at=v_now where match_id=p_match_id and user_id=v_uid;
  if v_killed then
   update public.black_tide_match_players set kills=kills+1 where match_id=p_match_id and user_id=v_uid;
   update public.black_tide_matches set blue_score=blue_score+case when v_player.team='blue' then 1 else 0 end,red_score=red_score+case when v_player.team='red' then 1 else 0 end where id=p_match_id;
  end if;
  v_response:=jsonb_build_object('ok',true,'kind','hit','server_tick',v_tick,'target_id',v_target.user_id,'damage',v_health_damage,'armor_damage',v_armor_absorbed,'killed',v_killed,'hitbox','chest');
 else
  v_response:=public.bt_host_event(p_match_id,v_payload);
  v_response:=coalesce(v_response,'{}'::jsonb)||jsonb_build_object('server_tick',v_tick);
 end if;
 v_response:=coalesce(v_response,'{}'::jsonb)||jsonb_build_object('event_id',p_event_id,'client_seq',p_client_seq,'duplicate',false);
 update public.black_tide_match_commands set response=v_response where match_id=p_match_id and user_id=v_uid and event_id=p_event_id;
 return v_response;
end;$function$


CREATE OR REPLACE FUNCTION public.bt_match_snapshot(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid(); v_match public.black_tide_matches%rowtype; v_player public.black_tide_match_players%rowtype; v_last_seq bigint; v_players jsonb;
begin
 if v_uid is null then raise exception 'authentication_required' using errcode='42501'; end if;
 select * into v_match from public.black_tide_matches where id=p_match_id for share;
 if not found or not exists(select 1 from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid) then raise exception 'match_membership_required' using errcode='42501'; end if;
 select * into v_player from public.black_tide_match_players where match_id=p_match_id and user_id=v_uid;
 select coalesce(max(client_seq),0) into v_last_seq from public.black_tide_match_commands where match_id=p_match_id and user_id=v_uid;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',p.user_id,'team',p.team,'position',p.position,'rotation',p.rotation,'health',p.health,'armor',p.armor,'weapon_id',p.weapon_id,'animation',p.animation,'ammo_in_mag',p.ammo_in_mag,'reserve_ammo',p.reserve_ammo,'reload_until',p.reload_until,'kills',p.kills,'deaths',p.deaths,'status_effects',p.status_effects) order by p.joined_at),'[]'::jsonb) into v_players from public.black_tide_match_players p where p.match_id=p_match_id;
 return jsonb_build_object('ok',true,'match_id',p_match_id,'status',v_match.status,'map_id',v_match.map_id,'mode',v_match.mode,'state',v_match.state,'blue_score',v_match.blue_score,'red_score',v_match.red_score,'winner',v_match.winner,'server_tick',v_match.server_tick,'tick_rate',v_match.tick_rate,'server_time',clock_timestamp(),'last_client_seq',v_last_seq,'self',jsonb_build_object('user_id',v_uid,'position',v_player.position,'rotation',v_player.rotation,'health',v_player.health,'armor',v_player.armor,'weapon_id',v_player.weapon_id,'ammo_in_mag',v_player.ammo_in_mag,'reserve_ammo',v_player.reserve_ammo,'reload_until',v_player.reload_until,'status_effects',v_player.status_effects),'players',v_players);
end;$function$


revoke all on function public.bt_match_snapshot(uuid) from public,anon;
grant execute on function public.bt_match_snapshot(uuid) to authenticated;
revoke all on function public.bt_match_command(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.bt_match_command(uuid,uuid,bigint,jsonb) to authenticated;
