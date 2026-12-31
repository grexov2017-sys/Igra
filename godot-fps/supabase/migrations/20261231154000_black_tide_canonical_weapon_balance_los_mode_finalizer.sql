-- Canonical balance generated from godot-fps/data/weapons_balance_manifest.json.
create table if not exists public.black_tide_weapon_balance (weapon_id text primary key, category text not null, damage numeric not null check(damage>=0), rpm numeric not null check(rpm>0), accuracy numeric not null, mobility numeric not null, recoil numeric not null, magazine integer not null check(magazine>=0), enabled boolean not null default true, updated_at timestamptz not null default now());
create table if not exists public.black_tide_weapon_attachments (attachment_id text primary key, kind text not null, damage_delta numeric not null default 0, accuracy_delta numeric not null default 0, recoil_delta numeric not null default 0, mobility_delta numeric not null default 0, magazine_delta integer not null default 0, updated_at timestamptz not null default now());
alter table public.black_tide_weapon_balance enable row level security;
alter table public.black_tide_weapon_attachments enable row level security;
grant select on public.black_tide_weapon_balance,public.black_tide_weapon_attachments to authenticated;
drop policy if exists bt_weapon_balance_read on public.black_tide_weapon_balance;
create policy bt_weapon_balance_read on public.black_tide_weapon_balance for select to authenticated using (true);
drop policy if exists bt_weapon_attachments_read on public.black_tide_weapon_attachments;
create policy bt_weapon_attachments_read on public.black_tide_weapon_attachments for select to authenticated using (true);
insert into public.black_tide_weapon_balance(weapon_id,category,damage,rpm,accuracy,mobility,recoil,magazine,enabled) values ('BT-AR01','assault',36,563,88,73,61,20,true),('BT-AR02','assault',38,464,83,48,42,25,true),('BT-AR03','assault',40,945,78,71,23,30,true),('BT-AR04','assault',42,846,73,94,76,35,true),('BT-AR05','assault',44,747,68,69,57,40,true),('BT-AR06','assault',46,648,63,92,38,45,true),('BT-AR07','assault',48,549,58,67,19,50,true),('BT-AR08','assault',50,450,97,90,72,10,true),('BT-AR09','assault',52,931,92,65,53,15,true),('BT-AR10','assault',54,832,87,88,34,20,true),('BT-AR11','assault',56,733,82,63,87,25,true),('BT-AR12','assault',58,634,77,86,68,30,true),('BT-AR13','assault',25,535,72,61,49,35,true),('BT-AR14','assault',27,436,67,84,30,40,true),('BT-AR15','assault',29,917,62,59,83,45,true),('BT-AR16','assault',31,818,57,82,64,50,true),('BT-AR17','assault',33,719,96,57,45,10,true),('BT-AR18','assault',35,620,91,80,26,15,true),('BT-AR19','assault',37,521,86,55,79,20,true),('BT-AR20','assault',39,422,81,78,60,25,true),('BT-SMG01','smg',28,664,63,84,54,10,true),('BT-SMG02','smg',30,565,58,59,35,15,true),('BT-SMG03','smg',32,466,97,82,88,20,true),('BT-SMG04','smg',34,947,92,57,69,25,true),('BT-SMG05','smg',36,848,87,80,50,30,true),('BT-SMG06','smg',38,749,82,55,31,35,true),('BT-SMG07','smg',40,650,77,78,84,40,true),('BT-SMG08','smg',42,551,72,53,65,45,true),('BT-SMG09','smg',44,452,67,76,46,50,true),('BT-SMG10','smg',46,933,62,51,27,10,true),('BT-SMG11','smg',48,834,57,74,80,15,true),('BT-SMG12','smg',50,735,96,49,61,20,true),('BT-SMG13','smg',52,636,91,72,42,25,true),('BT-SMG14','smg',54,537,86,95,23,30,true),('BT-SMG15','smg',56,438,81,70,76,35,true),('BT-SMG16','smg',58,919,76,93,57,40,true),('BT-SMG17','smg',25,820,71,68,38,45,true),('BT-SMG18','smg',27,721,66,91,19,50,true),('BT-SMG19','smg',29,622,61,66,72,10,true),('BT-SMG20','smg',31,523,56,89,53,15,true),('BT-MG01','lmg',55,765,82,95,47,45,true),('BT-MG02','lmg',57,666,77,70,28,50,true),('BT-MG03','lmg',59,567,72,93,81,10,true),('BT-MG04','lmg',26,468,67,68,62,15,true),('BT-MG05','lmg',28,949,62,91,43,20,true),('BT-MG06','lmg',30,850,57,66,24,25,true),('BT-MG07','lmg',32,751,96,89,77,30,true),('BT-MG08','lmg',34,652,91,64,58,35,true),('BT-MG09','lmg',36,553,86,87,39,40,true),('BT-MG10','lmg',38,454,81,62,20,45,true),('BT-MG11','lmg',40,935,76,85,73,50,true),('BT-MG12','lmg',42,836,71,60,54,10,true),('BT-MG13','lmg',44,737,66,83,35,15,true),('BT-MG14','lmg',46,638,61,58,88,20,true),('BT-MG15','lmg',48,539,56,81,69,25,true),('BT-MG16','lmg',50,440,95,56,50,30,true),('BT-MG17','lmg',52,921,90,79,31,35,true),('BT-MG18','lmg',54,822,85,54,84,40,true),('BT-MG19','lmg',56,723,80,77,65,45,true),('BT-MG20','lmg',58,624,75,52,46,50,true),('BT-SG01','shotgun',102,866,57,58,40,35,true),('BT-SG02','shotgun',94,767,96,81,21,40,true),('BT-SG03','shotgun',86,668,91,56,74,45,true),('BT-SG04','shotgun',78,569,86,79,55,50,true),('BT-SG05','shotgun',70,470,81,54,36,10,true),('BT-SG06','shotgun',107,951,76,77,89,15,true),('BT-SG07','shotgun',99,852,71,52,70,20,true),('BT-SG08','shotgun',91,753,66,75,51,25,true),('BT-SG09','shotgun',83,654,61,50,32,30,true),('BT-SG10','shotgun',75,555,56,73,85,35,true),('BT-SG11','shotgun',112,456,95,48,66,40,true),('BT-SG12','shotgun',104,937,90,71,47,45,true),('BT-SG13','shotgun',96,838,85,94,28,50,true),('BT-SG14','shotgun',88,739,80,69,81,10,true),('BT-SG15','shotgun',80,640,75,92,62,15,true),('BT-SG16','shotgun',72,541,70,67,43,20,true),('BT-SG17','shotgun',109,442,65,90,24,25,true),('BT-SG18','shotgun',101,923,60,65,77,30,true),('BT-SG19','shotgun',93,824,55,88,58,35,true),('BT-SG20','shotgun',85,725,94,63,39,40,true),('BT-SR01','sniper',96,967,76,69,33,25,true),('BT-SR02','sniper',98,868,71,92,86,30,true),('BT-SR03','sniper',100,769,66,67,67,35,true),('BT-SR04','sniper',102,670,61,90,48,40,true),('BT-SR05','sniper',104,571,56,65,29,45,true),('BT-SR06','sniper',106,472,95,88,82,50,true),('BT-SR07','sniper',108,953,90,63,63,10,true),('BT-SR08','sniper',110,854,85,86,44,15,true),('BT-SR09','sniper',112,755,80,61,25,20,true),('BT-SR10','sniper',114,656,75,84,78,25,true),('BT-SR11','sniper',116,557,70,59,59,30,true),('BT-SR12','sniper',83,458,65,82,40,35,true),('BT-SR13','sniper',85,939,60,57,21,40,true),('BT-SR14','sniper',87,840,55,80,74,45,true),('BT-SR15','sniper',89,741,94,55,55,50,true),('BT-SR16','sniper',91,642,89,78,36,10,true),('BT-SR17','sniper',93,543,84,53,89,15,true),('BT-SR18','sniper',95,444,79,76,70,20,true),('BT-SR19','sniper',97,925,74,51,51,25,true),('BT-SR20','sniper',99,826,69,74,32,30,true),('BT-PT01','sidearm',31,488,95,80,26,15,true),('BT-PT02','sidearm',33,969,90,55,79,20,true),('BT-PT03','sidearm',35,870,85,78,60,25,true),('BT-PT04','sidearm',37,771,80,53,41,30,true),('BT-PT05','sidearm',39,672,75,76,22,35,true),('BT-PT06','sidearm',41,573,70,51,75,40,true),('BT-PT07','sidearm',43,474,65,74,56,45,true),('BT-PT08','sidearm',45,955,60,49,37,50,true),('BT-PT09','sidearm',47,856,55,72,18,10,true),('BT-PT10','sidearm',49,757,94,95,71,15,true),('BT-BL01','blade',113,589,70,91,19,0,true),('BT-BL02','blade',90,490,65,66,72,0,true),('BT-BL03','blade',97,971,60,89,53,0,true),('BT-BL04','blade',104,872,55,64,34,0,true),('BT-BL05','blade',111,773,94,87,87,0,true),('BT-BL06','blade',118,674,89,62,68,0,true),('BT-BL07','blade',95,575,84,85,49,0,true),('BT-BL08','blade',102,476,79,60,30,0,true),('BT-BL09','blade',109,957,74,83,83,0,true),('BT-BL10','blade',116,858,69,58,64,0,true) on conflict(weapon_id) do update set category=excluded.category,damage=excluded.damage,rpm=excluded.rpm,accuracy=excluded.accuracy,mobility=excluded.mobility,recoil=excluded.recoil,magazine=excluded.magazine,enabled=true,updated_at=now();
insert into public.black_tide_weapon_attachments(attachment_id,kind,damage_delta,accuracy_delta,recoil_delta,mobility_delta,magazine_delta) values ('optic_open_reflex','optic',0,0,0,0,0),('optic_tube_red_dot','optic',0,3,-7,-5,0),('optic_holographic','optic',0,6,-5,-3,0),('optic_prism_2x','optic',0,1,-3,-1,0),('optic_tactical_4x','optic',0,4,-1,-6,0),('optic_variable_1_6x','optic',0,7,-8,-4,0),('optic_sniper_8x','optic',0,2,-6,-2,0),('optic_thermal','optic',0,5,-4,0,0),('muzzle_suppressor_wrap','muzzle',0,0,-2,-5,0),('muzzle_flash_hider_slots','muzzle',0,3,0,-3,0),('muzzle_recoil_brake','muzzle',0,6,-7,-1,0),('muzzle_booster','muzzle',0,1,-5,-6,0),('muzzle_monolithic_suppressor','muzzle',0,4,-3,-4,0),('muzzle_crown_flash_hider','muzzle',0,7,-1,-2,0),('underbarrel_vertical_grip','underbarrel',0,2,-8,0,0),('underbarrel_angled_stop','underbarrel',0,5,-6,-5,0),('underbarrel_laser_module','underbarrel',0,0,-4,-3,0),('underbarrel_tactical_light','underbarrel',0,3,-2,-1,0),('underbarrel_anpeq_module','underbarrel',0,6,0,-6,0),('underbarrel_bipod','underbarrel',0,1,-7,-4,0),('magazine_steel_standard','magazine',0,4,-5,-2,0),('magazine_polymer_window','magazine',0,7,-3,0,0),('magazine_coupled_pair','magazine',0,2,-1,-5,0),('magazine_extended_45_60','magazine',0,5,-8,-3,15),('magazine_double_drum','magazine',0,0,-6,-1,30) on conflict(attachment_id) do update set kind=excluded.kind,damage_delta=excluded.damage_delta,accuracy_delta=excluded.accuracy_delta,recoil_delta=excluded.recoil_delta,mobility_delta=excluded.mobility_delta,magazine_delta=excluded.magazine_delta,updated_at=now();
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
 v_weapon jsonb;
 v_attachment_damage numeric:=0;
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
end $function$
