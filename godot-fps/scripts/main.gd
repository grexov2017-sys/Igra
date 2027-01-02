extends Node3D
var current_map_root: Node3D
var current_map_id := "shlyuz"
var raid_system: Node3D
var multiplayer_client: Node
var meta_menu: CanvasLayer
var training_range: Node3D
var match_kills := 0
var remote_players: Dictionary = {}
var remote_grenades: Dictionary = {}
const RemoteCombatant = preload("res://scripts/player/RemoteCombatant.gd")
const RemoteGrenade = preload("res://scripts/weapons/RemoteGrenadeReplica.gd")
const Level=preload("res://scripts/world/LevelBuilder.gd")
const Player=preload("res://scripts/player/PlayerController.gd")
const HUD=preload("res://scripts/ui/BattleHUD.gd")
const Audio=preload("res://scripts/audio/AudioManager.gd")
const Radio=preload("res://scripts/audio/RadioVoiceManager.gd")
const Match=preload("res://scripts/core/GameManager.gd")
const Store=preload("res://scripts/store/StoreSystem.gd")
const Progression=preload("res://scripts/core/ProgressionSystem.gd")
const Vehicles=preload("res://scripts/vehicles/VehicleManager.gd")
const Bot=preload("res://scripts/ai/BotAI.gd")
const OSM=preload("res://scripts/world/ShlyuzLevelBuilder.gd")
const Arena=preload("res://scripts/world/TacticalArenaBuilder.gd")
const MapCatalog=preload("res://scripts/world/MapCatalog.gd")
const WeaponCatalogScript=preload("res://scripts/weapons/WeaponCatalog.gd")
const AssetLoader=preload("res://scripts/world/AssetLoader.gd")
const Customizer=preload("res://scripts/player/CharacterCustomizer.gd")
const Grenades=preload("res://scripts/weapons/GrenadeArsenal.gd")
const Mastery=preload("res://scripts/core/MasterySystem.gd")
const ItemUpgrades=preload("res://scripts/equipment/ItemUpgradeManager.gd")
const ItemEffects=preload("res://scripts/equipment/ItemEffectRuntime.gd")
const Glory=preload("res://scripts/core/GloryRoadSystem.gd")
const Multiplayer=preload("res://scripts/core/MultiplayerMatchManager.gd")
const Clans=preload("res://scripts/core/ClanAndLeaderboardSystem.gd")
const Killcam=preload("res://scripts/core/KillcamRecorder.gd")
const Weather=preload("res://scripts/world/WeatherSystem.gd")
const Raid=preload("res://scripts/world/ShlyuzOpenWorld.gd")
const Blueprints=preload("res://scripts/weapons/BlueprintAndWeaponCosmetics.gd")
const SquadVoice=preload("res://scripts/audio/SquadVoiceAdapter.gd")
const BattlePass=preload("res://scripts/ui/BattlePassMenu.gd")
const PlatformStore=preload("res://scripts/store/StorePlatformManager.gd")
const MetaScreens=preload("res://scripts/ui/ProfileAndOperationsMenu.gd")
const SeasonEvents=preload("res://scripts/core/SeasonEventManager.gd")
const CombatFXScript=preload("res://scripts/fx/CombatFX.gd")
const PerformanceMonitorScript=preload("res://scripts/core/MobilePerformanceMonitor.gd")
const PerformanceGuardScript=preload("res://scripts/core/MobilePerformanceGuard.gd")
const DestructibleScript=preload("res://scripts/world/DestructibleSystem.gd")
const ArtDirectionScript=preload("res://scripts/core/ArtDirection.gd")
const InteriorBuilder=preload("res://scripts/world/InteriorComplexBuilder.gd")
const TrainingRangeScript=preload("res://scripts/core/TrainingRangeSystem.gd")
func _ready() -> void:
    await get_tree().process_frame
    await get_tree().process_frame
    name="BlackTide"
    DisplayServer.screen_set_orientation(DisplayServer.SCREEN_LANDSCAPE)
    _environment()
    var performance_monitor := PerformanceMonitorScript.new()
    performance_monitor.name = "MobilePerformanceMonitor"
    add_child(performance_monitor)
    performance_monitor.sample_ready.connect(func(metrics: Dictionary):
        if float(metrics.get("fps", 60.0)) < 30.0:
            push_warning("BLACK TIDE low frame rate: %.1f FPS" % float(metrics.get("fps", 0.0)))
    )
    var combat_fx := CombatFXScript.new()
    combat_fx.name = "CombatFX"
    add_child(combat_fx)
    var performance_guard := PerformanceGuardScript.new()
    performance_guard.name = "MobilePerformanceGuard"
    add_child(performance_guard)
    var destructibles := DestructibleScript.new()
    destructibles.name = "DestructibleSystem"
    add_child(destructibles)
    training_range = TrainingRangeScript.new()
    training_range.name = "TrainingRangeSystem"
    add_child(training_range)
    var cloud_auth_script = preload("res://scripts/store/SupabaseAuthProvider.gd")
    var cloud_auth = cloud_auth_script.new()
    cloud_auth.configure("https://imlhbhmnmitryhonbqhl.supabase.co","sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjyf_Psz")
    _connect_cloud.call_deferred(cloud_auth)
    for pair in [[Audio,"AudioManager"],[Radio,"RadioVoiceManager"],[Match,"GameManager"],[Store,"StoreSystem"],[Progression,"ProgressionSystem"],[AssetLoader,"AssetLoader"]]:
        var node=pair[0].new()
        node.name=pair[1]
        add_child(node)
        await get_tree().process_frame
    var item_upgrade_system=ItemUpgrades.new()
    item_upgrade_system.name="ItemUpgradeManager"
    add_child(item_upgrade_system)
    var item_effect_runtime=ItemEffects.new()
    item_effect_runtime.name="ItemEffectRuntime"
    add_child(item_effect_runtime)
    var mastery_system=Mastery.new()
    mastery_system.name="MasterySystem"
    add_child(mastery_system)
    var glory_system=Glory.new()
    glory_system.name="GloryRoadSystem"
    add_child(glory_system)
    var grenade_system=Grenades.new()
    grenade_system.name="GrenadeArsenal"
    add_child(grenade_system)
    # Heavy OSM geometry is deferred until the player starts a battle.
    var streak_script = preload("res://scripts/core/KillstreakSystem.gd")
    var streak_system = streak_script.new()
    streak_system.name = "KillstreakSystem"
    add_child(streak_system)
    var multiplayer := Multiplayer.new()
    multiplayer.name = "MultiplayerMatchManager"
    add_child(multiplayer)
    multiplayer_client = multiplayer
    multiplayer.match_event_received.connect(_on_multiplayer_event)
    multiplayer.match_snapshot_restored.connect(_on_authoritative_match_snapshot)
    multiplayer.room_joined.connect(_publish_local_loadout)
    multiplayer.offline_fallback.connect(func(): push_warning("Realtime offline: use local bot match fallback."))
    var clans := Clans.new()
    clans.name = "ClanAndLeaderboardSystem"
    add_child(clans)
    var killcam := Killcam.new()
    killcam.name = "KillcamRecorder"
    add_child(killcam)
    var weather := Weather.new()
    weather.name = "WeatherSystem"
    add_child(weather)
    var blueprints := Blueprints.new()
    blueprints.name = "Blueprints"
    add_child(blueprints)
    var voice := SquadVoice.new()
    voice.name = "SquadVoiceAdapter"
    add_child(voice)
    var platform_store := PlatformStore.new()
    platform_store.name = "StorePlatformManager"
    add_child(platform_store)
    var battle_pass := BattlePass.new()
    battle_pass.name = "BattlePassMenu"
    add_child(battle_pass)
    var season_events := SeasonEvents.new()
    season_events.name = "SeasonEventManager"
    add_child(season_events)
    var player: BlackTidePlayer=Player.new()
    player.name = "Player"
    var capsule=CapsuleShape3D.new()
    capsule.radius=0.42
    capsule.height=1.8
    var collision=CollisionShape3D.new()
    collision.shape=capsule
    collision.position.y=0.9
    player.add_child(collision)
    var operator_model=Customizer.new()
    operator_model.name="OperatorCustomizer"
    player.add_child(operator_model)
    # Keep the third-person rig available to remote/killcam cameras, but out of the local FPS camera.
    player.isolate_first_person_viewmodel(operator_model)
    player.position=Vector3(0,2,8)
    add_child(player)
    blueprints.attach_stickers(player.weapon)
    player.weapon.weapon_fired.connect(func(origin: Vector3, direction: Vector3):
        combat_fx.spawn_muzzle(origin + direction.normalized() * 0.55, direction)
    )
    player.weapon.bullet_impact.connect(func(position: Vector3, normal: Vector3, surface: String):
        combat_fx.spawn_impact(position, normal, surface)
        destructibles.hit_at(position, 24.0, "bullet")
    )
    blueprints.attach_weapon_charm(player.weapon)
    get_node("GameManager").round_finished.connect(func(_winner,_a,_b): killcam.play_best_moment(player))
    get_node("GameManager").round_finished.connect(_on_demolition_round_finished)
    get_node("GameManager").match_finished.connect(_on_match_finished.bind(player))
    get_node("GameManager").arms_race_weapon_changed.connect(func(player_id: String, weapon_id: String, _level: int):
        var local_id := str(multiplayer.get("player_id"))
        if player_id != "local_player" and (local_id.is_empty() or player_id != local_id):
            return
        var weapon_catalog := preload("res://scripts/weapons/WeaponCatalog.gd")
        var ladder_item: Dictionary = weapon_catalog.get_weapon(weapon_id)
        if not ladder_item.is_empty():
            player.weapon.call("equip_catalog_weapon", ladder_item)
    )
    player.weapon.kill_confirmed.connect(training_range._on_kill_confirmed)
    player.weapon.kill_confirmed.connect(func(_target, hitbox: String):
        if _target is Node3D and _target.is_in_group("training_target"):
            return
        streak_system.register_kill()
        killcam.record_elimination(player,str(_target))
        multiplayer.publish_killstreak("kill")
        match_kills += 1
        get_node("GameManager").record_player_elimination("local_player","blue",str(player.weapon.get("weapon_type")),hitbox == "head")
        var progression_node := get_node_or_null("ProgressionSystem")
        if progression_node:
            progression_node.record_event("kills")
            if hitbox == "head":
                progression_node.record_event("headshots")
    )
    player.eliminated.connect(_on_player_eliminated)
    var vehicles=Vehicles.new()
    vehicles.name="VehicleManager"
    add_child(vehicles)
    vehicles.setup(player)
    var hud=HUD.new()
    hud.name="BattleHUD"
    add_child(hud)
    hud.setup(player,get_node("GameManager"),get_node("StoreSystem"),vehicles)
    await get_tree().process_frame
    var transform_timer := Timer.new()
    transform_timer.wait_time = 0.1
    transform_timer.timeout.connect(func():
        var planar_speed := Vector2(player.velocity.x,player.velocity.z).length()
        var motion := "reload" if Time.get_ticks_msec()<player.reload_anim_until_ms else ("aim" if player.ads else ("run" if planar_speed>4.0 else ("walk" if planar_speed>0.3 else "idle")))
        multiplayer.publish_transform(player.global_position,player.rotation.y,motion,player.head.rotation.x)
        killcam.record_frame(player)
    )
    add_child(transform_timer)
    transform_timer.start()
    get_node("AudioManager").play_music("lobby")
    get_node("RadioVoiceManager").set_language("ru")
    hud.visible = false
    var lobby_script = preload("res://scripts/ui/Lobby3D.gd")
    var lobby = lobby_script.new()
    lobby.name = "Lobby3D"
    add_child(lobby)
    lobby.section_selected.connect(_on_lobby_section.bind(hud,lobby))
    hud.replay_requested.connect(func(): _on_lobby_section("battle",hud,lobby))
    print("BLACK TIDE MAIN READY")
func _load_map(map_id: String) -> void:
    current_map_id = map_id if MapCatalog.is_valid_map(map_id) else "shlyuz"
    map_id = current_map_id
    if is_instance_valid(current_map_root):
        current_map_root.queue_free()
    current_map_root = null
    if is_instance_valid(raid_system):
        raid_system.queue_free()
    raid_system = null
    if map_id == "shlyuz":
        var osm = OSM.new()
        osm.name = "ShlyuzOSM"
        add_child(osm)
        current_map_root = osm
        if not osm.build_snapshot():
            push_warning("OSM snapshot unavailable; loading a compact Shlyuz fallback")
            osm.queue_free()
            var fallback = Level.new()
            fallback.name = "ShlyuzFallback"
            add_child(fallback)
            fallback.build("shlyuz")
            current_map_root = fallback
        var interior_a := InteriorBuilder.new()
        interior_a.build_sector(Vector3(-24,0,18), "A")
        add_child(interior_a)
        var interior_b := InteriorBuilder.new()
        interior_b.build_sector(Vector3(24,0,-18), "B")
        add_child(interior_b)
        var raid = Raid.new()
        raid.name = "ShlyuzOpenWorld"
        add_child(raid)
        raid_system = raid
    else:
        var arena = Arena.new()
        arena.name = "Map_" + map_id
        add_child(arena)
        arena.build(map_id)
        current_map_root = arena
    _spawn_destructible_map_props()
    _register_existing_destructibles()

func _register_existing_destructibles() -> void:
    var system := get_node_or_null("DestructibleSystem")
    if not system:
        return
    for item in get_tree().get_nodes_in_group("destructible"):
        if not item is Node3D or not is_instance_valid(item):
            continue
        var node := item as Node3D
        var kind := str(node.get_meta("destructible_kind", "cover"))
        var hp := float(node.get_meta("destructible_hp", 65.0))
        system.register_object(node, kind, maxf(1.0, hp))

func _spawn_destructible_map_props() -> void:
    if not is_instance_valid(current_map_root):
        return
    var system := get_node_or_null("DestructibleSystem")
    if not system:
        return
    var active_map_id := current_map_id
    var specs: Array[Dictionary] = [
        {"id":active_map_id + ":cover_north_a","kind":"cover","position":Vector3(-7.0,0.65,-9.0),"size":Vector3(3.0,1.3,0.55),"hp":130.0},
        {"id":active_map_id + ":cover_north_b","kind":"cover","position":Vector3(7.0,0.65,-9.0),"size":Vector3(3.0,1.3,0.55),"hp":130.0},
        {"id":active_map_id + ":wall_east","kind":"wall","position":Vector3(12.0,1.5,0.0),"size":Vector3(0.5,3.0,8.0),"hp":420.0},
        {"id":active_map_id + ":door_west","kind":"door","position":Vector3(-12.0,1.1,0.0),"size":Vector3(0.35,2.2,1.5),"hp":180.0},
        {"id":active_map_id + ":window_south","kind":"glass","position":Vector3(0.0,1.5,12.0),"size":Vector3(2.4,1.5,0.08),"hp":35.0},
        {"id":active_map_id + ":cover_south","kind":"cover","position":Vector3(0.0,0.65,8.5),"size":Vector3(4.0,1.3,0.55),"hp":130.0},
        {"id":active_map_id + ":barrel_east","kind":"barrel","position":Vector3(9.0,0.55,5.0),"size":Vector3(0.75,1.1,0.75),"hp":70.0}
    ]
    for spec in specs:
        var body := StaticBody3D.new()
        body.name = "BT_Destructible_" + str(spec.id)
        body.set_meta("destructible_id", str(spec.id))
        var mesh_instance := MeshInstance3D.new()
        var box := BoxMesh.new()
        box.size = spec.size
        mesh_instance.mesh = box
        var material := StandardMaterial3D.new()
        material.albedo_color = Color(0.16,0.22,0.27) if str(spec.kind) in ["wall","door"] else (Color(0.22,0.30,0.31) if str(spec.kind)=="glass" else Color(0.34,0.28,0.19))
        if str(spec.kind)=="glass":
            material.albedo_color = Color(0.24,0.72,0.82,0.42)
            material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
            material.roughness = 0.12
        mesh_instance.material_override = material
        body.add_child(mesh_instance)
        var collision := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = spec.size
        collision.shape = shape
        body.add_child(collision)
        body.position = spec.position
        current_map_root.add_child(body)
        system.register_object(body,str(spec.kind),float(spec.hp))

func _spawn_battle_entities(mode_id: String) -> void:
    if mode_id == "shlyuz_extraction" and not is_instance_valid(raid_system):
        var extraction_raid: Node3D = Raid.new()
        extraction_raid.name = "ShlyuzOpenWorld"
        add_child(extraction_raid)
        raid_system = extraction_raid
    for child in get_children():
        if child.name.begins_with("Bot_") or child.name.begins_with("BombSite_") or child.name == "CapturePoint" or child.name == "CapturePointLabel" or child.name == "OfflineCaptureTimer":
            child.queue_free()
    if mode_id != "training":
        for index in range(4):
            var bot: Node = Bot.new()
            bot.name = "Bot_%02d" % index
            bot.set_meta("bot_role", "defender" if index % 2 == 1 else "attacker")
            bot.position = Vector3(-28 + index * 18, 1, -22 - (index % 2) * 12)
            bot.eliminated.connect(_on_bot_eliminated)
            add_child(bot)
    if mode_id == "demolition":
        _add_bomb_site("A", Vector3(-32, 0.12, -16))
        _add_bomb_site("B", Vector3(32, 0.12, -16))
    elif mode_id == "capture":
        var point := MeshInstance3D.new()
        point.name = "CapturePoint"
        var point_mesh := CylinderMesh.new()
        point_mesh.top_radius = 4.5
        point_mesh.bottom_radius = 4.5
        point_mesh.height = 0.16
        point.mesh = point_mesh
        var point_material := StandardMaterial3D.new()
        point_material.albedo_color = Color(0.10, 0.68, 0.62, 0.72)
        point_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
        point_material.emission_enabled = true
        point_material.emission = Color(0.04, 0.32, 0.30)
        point.material_override = point_material
        point.position = Vector3(0, 0.12, -12)
        add_child(point)
        var point_label := Label3D.new()
        point_label.name = "CapturePointLabel"
        point_label.text = "CAPTURE ZONE"
        point_label.position = Vector3(0, 1.6, -12)
        add_child(point_label)
        var capture_timer := Timer.new()
        capture_timer.name = "OfflineCaptureTimer"
        capture_timer.wait_time = 0.5
        capture_timer.timeout.connect(_update_offline_capture_state)
        add_child(capture_timer)
        capture_timer.start()

func _on_demolition_round_finished(_winner: String, _rounds_a: int, _rounds_b: int) -> void:
    await get_tree().create_timer(3.2).timeout
    var match_manager := get_node_or_null("GameManager")
    if not is_instance_valid(match_manager) or str(match_manager.get("mode")) != "demolition" or bool(match_manager.get("match_resolved")):
        return
    for index in range(4):
        var bot_name := "Bot_%02d" % index
        if is_instance_valid(get_node_or_null(bot_name)):
            continue
        var bot: Node = Bot.new()
        bot.name = bot_name
        bot.set_meta("bot_role", "defender" if index % 2 == 1 else "attacker")
        bot.position = Vector3(-28 + index * 18, 1, -22 - (index % 2) * 12)
        bot.eliminated.connect(_on_bot_eliminated)
        add_child(bot)

func _on_bot_eliminated(bot: Node3D) -> void:
    if not is_instance_valid(bot):
        return
    var bot_name := str(bot.name)
    var respawn_position := bot.global_position
    _respawn_bot_after_delay(bot_name, respawn_position)

func _respawn_bot_after_delay(bot_name: String, respawn_position: Vector3) -> void:
    var match_rules := get_node_or_null("GameManager")
    var bot_respawn_delay := 0.05 if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight" else 5.0
    await get_tree().create_timer(bot_respawn_delay).timeout
    if not is_inside_tree():
        return
    var match_manager := get_node_or_null("GameManager")
    if not is_instance_valid(match_manager) or bool(match_manager.get("match_resolved")):
        return
    if str(match_manager.get("mode")) in ["training", "demolition"]:
        return
    if is_instance_valid(get_node_or_null(bot_name)):
        return
    var bot: Node = Bot.new()
    bot.name = bot_name
    bot.position = respawn_position
    bot.eliminated.connect(_on_bot_eliminated)
    add_child(bot)

func _update_offline_capture_state() -> void:
    var match_manager := get_node_or_null("GameManager")
    var player := get_node_or_null("Player") as Node3D
    if not is_instance_valid(match_manager) or not is_instance_valid(player) or bool(match_manager.get("match_resolved")):
        return
    var online_session := is_instance_valid(multiplayer_client) and bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined")) and not str(multiplayer_client.get("match_uuid")).is_empty()
    if online_session:
        return
    var point_position := Vector3(0, 0, -12)
    var blue_present := player.global_position.distance_to(point_position) <= 9.0
    var red_present := false
    for bot in get_children():
        if bot.name.begins_with("Bot_") and bool(bot.get("alive")) and bot is Node3D and bot.global_position.distance_to(point_position) <= 9.0:
            red_present = true
            break
    var owner := str(match_manager.get("capture_owner"))
    var contested := blue_present and red_present
    if blue_present and not red_present:
        owner = "blue"
    elif red_present and not blue_present:
        owner = "red"
    match_manager.call("set_capture_state", owner, 100.0 if owner != "neutral" else 0.0, contested)

func _spawn_trees() -> void:
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if not loader: return
    for at in [Vector3(-92,0,-88),Vector3(92,0,-82),Vector3(-94,0,86),Vector3(94,0,88)]:
        var tree=loader.instantiate_model_or_fallback("tree")
        tree.position=at
        tree.scale=Vector3.ONE*0.7
        add_child(tree)
func _add_bomb_site(site: String,at: Vector3) -> void:
    var marker=MeshInstance3D.new()
    marker.name="BombSite_"+site
    var mesh=CylinderMesh.new()
    mesh.top_radius=2.2
    mesh.bottom_radius=2.2
    mesh.height=0.16
    marker.mesh=mesh
    var mat=StandardMaterial3D.new()
    mat.albedo_color=Color(0.9,0.52,0.12)
    mat.emission_enabled=true
    mat.emission=Color(0.8,0.22,0.03)
    marker.material_override=mat
    marker.position=at
    add_child(marker)
    var label=Label3D.new()
    label.text="SITE "+site
    label.position=at+Vector3(0,1.2,0)
    add_child(label)
func _environment() -> void:
    var world=WorldEnvironment.new()
    var env=Environment.new()
    env.background_mode=Environment.BG_SKY
    var sky=Sky.new()
    var material=ProceduralSkyMaterial.new()
    material.sky_top_color=Color(0.10,0.23,0.34)
    material.sky_horizon_color=Color(0.55,0.64,0.66)
    sky.sky_material=material
    env.sky=sky
    ArtDirectionScript.apply_environment(env)
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color(0.31,0.39,0.48)
    env.ambient_light_energy=0.35
    env.glow_enabled=true
    env.glow_intensity=0.12
    env.ssao_enabled=RenderingServer.get_current_rendering_method()=="forward_plus"
    env.ssao_intensity=2.2
    env.ssao_radius=1.5
    world.environment=env
    world.add_to_group("world_environment")
    add_child(world)
    var sun=DirectionalLight3D.new()
    sun.rotation_degrees=Vector3(-48,-32,0)
    sun.light_energy=1.25
    sun.shadow_enabled=true
    sun.add_to_group("adaptive_shadow")
    sun.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
    sun.directional_shadow_blend_splits=true
    sun.directional_shadow_max_distance=180.0
    sun.shadow_bias=0.035
    add_child(sun)

func _on_lobby_section(section: String, hud: BlackTideHUD, lobby: BlackTideLobby) -> void:
    if is_instance_valid(meta_menu):
        meta_menu.visible = false
    match section:
        "battle":
            lobby.call("_restore_saved_loadout_indices")
            lobby.call("_refresh_loadout")
            hud.close_menu_panels()
            match_kills = 0
            var player := get_node_or_null("Player") as BlackTidePlayer
            if is_instance_valid(player):
                if not lobby.masks.is_empty() and not lobby.gloves.is_empty() and not lobby.outfits.is_empty() and not lobby.vests.is_empty():
                    player.set_equipment(str(lobby.masks[lobby.mask_index].get("id","mask_default")),str(lobby.gloves[lobby.glove_index].get("id","glove_01")),str(lobby.outfits[lobby.outfit_index].get("id","tactical_default")),str(lobby.vests[lobby.vest_index].get("id","vest_01")))
                if player.weapon and not lobby.weapons.is_empty():
                    var selected_weapon: Dictionary = lobby.weapons[lobby.weapon_index]
                    var game_state := get_node_or_null("/root/BlackTideGameState")
                    var selected_loadout: Dictionary = {}
                    if is_instance_valid(game_state):
                        var selected_loadout_value: Variant = game_state.get("equipped_loadout")
                        if selected_loadout_value is Dictionary:
                            selected_loadout = selected_loadout_value.duplicate(true)
                    var primary_data: Dictionary = WeaponCatalogScript.get_weapon(str(selected_loadout.get("weapon", selected_weapon.get("id", "BT-AR01"))))
                    var secondary_data: Dictionary = WeaponCatalogScript.get_weapon(str(selected_loadout.get("secondary", "")))
                    var knife_data: Dictionary = WeaponCatalogScript.get_weapon(str(selected_loadout.get("knife", "")))
                    if primary_data.is_empty():
                        primary_data = selected_weapon
                    if player.weapon.has_method("configure_loadout"):
                        player.weapon.call("configure_loadout", primary_data, secondary_data, knife_data)
                    else:
                        player.weapon.call("equip_catalog_weapon", primary_data)
                    player.weapon.call("set_equipment_glove",str(lobby.gloves[lobby.glove_index].get("id","glove_01")))
                    player.set_meta("selected_specialization", str(selected_loadout.get("specialization", "assault")))
                    player.set_meta("selected_consumables", str(selected_loadout.get("consumables", "stim_pack")))
                    player.set_meta("selected_grenade_count", int(selected_loadout.get("grenades", 2)))
                    player.set_meta("selected_stimulant_count", int(selected_loadout.get("stimulants", 1)))
                    if is_instance_valid(multiplayer_client):
                        multiplayer_client.call("publish","loadout",{"weapon_id":str(selected_weapon.get("id","BT-AR01")),"skin_id":str(selected_weapon.get("skin_id",""))})
            _load_map(lobby.selected_map_id)
            # Let render transforms and the physics broadphase settle before spawning the player.
            await get_tree().process_frame
            await get_tree().physics_frame
            if is_instance_valid(player):
                player.global_position = Vector3(0.0, 2.0, 8.0)
                player.velocity = Vector3.ZERO
                player.global_rotation = Vector3.ZERO
            if lobby.selected_mode == "training":
                training_range.start_drill(player.weapon)
            else:
                training_range.stop_drill()
            _spawn_trees()
            _spawn_battle_entities(lobby.selected_mode)
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(true)
            get_node("GameManager").start_match(lobby.selected_mode,lobby.selected_map_id)
        "arsenal":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud._open_arsenal()
            ArtDirectionScript.style_ui(hud)
            ArtDirectionScript.style_ui(hud)
        "mastery":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud._open_mastery()
            ArtDirectionScript.style_ui(hud)
            ArtDirectionScript.style_ui(hud)
        "glory":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud._open_glory()
            ArtDirectionScript.style_ui(hud)
            ArtDirectionScript.style_ui(hud)
        "settings":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud._open_settings()
            ArtDirectionScript.style_ui(hud)
            ArtDirectionScript.style_ui(hud)
        "series":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud._open_killstreaks()
            ArtDirectionScript.style_ui(hud)
            ArtDirectionScript.style_ui(hud)
        "upgrades":
            get_node("Lobby3D").visible = false
            hud.visible = false
            hud.set_combat_hud_visible(false)
            hud.close_menu_panels()
            var upgrade_menu_script = preload("res://scripts/ui/ItemUpgradeMenu.gd")
            var upgrade_menu = upgrade_menu_script.new()
            upgrade_menu.name = "ItemUpgradeMenu"
            add_child(upgrade_menu)
            ArtDirectionScript.style_ui(upgrade_menu)
            ArtDirectionScript.style_ui(upgrade_menu)
            upgrade_menu.tree_exited.connect(func():
                if is_instance_valid(get_node_or_null("Lobby3D")):
                    get_node("Lobby3D").visible = true
            )
        "profile", "rating", "contracts", "events", "friends", "equipment", "store":
            if meta_menu == null:
                meta_menu = MetaScreens.new()
                meta_menu.name = "ProfileAndOperationsMenu"
                add_child(meta_menu)
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud.close_menu_panels()
            meta_menu.open_page("equipment" if section == "equipment" else ("store" if section == "store" else section))
            ArtDirectionScript.style_ui(meta_menu)
            ArtDirectionScript.style_ui(meta_menu)
        "battlepass":
            get_node("Lobby3D").visible = false
            hud.visible = true
            hud.set_combat_hud_visible(false)
            hud.close_menu_panels()
            var battle_pass_menu := get_node_or_null("BattlePassMenu")
            if battle_pass_menu:
                battle_pass_menu.open_menu()

func _connect_cloud(provider: RefCounted) -> void:
    var session: Dictionary = await provider.sign_in_guest()
    if session.is_empty():
        push_warning("BLACK TIDE cloud profile is offline; local save remains active.")
        var offline_lobby := get_node_or_null("Lobby3D")
        if offline_lobby:
            offline_lobby.call("set_network_status",false)
        if is_instance_valid(multiplayer_client):
            multiplayer_client.call("close_room")
        return
    while not is_instance_valid(multiplayer_client) or get_node_or_null("ClanAndLeaderboardSystem") == null or get_node_or_null("StorePlatformManager") == null or get_node_or_null("BattlePassMenu") == null or get_node_or_null("SeasonEventManager") == null:
        await get_tree().process_frame
    if is_instance_valid(multiplayer_client):
        multiplayer_client.call("configure", "https://imlhbhmnmitryhonbqhl.supabase.co", "sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjyf_Psz", str(provider.get("user_id")), str(provider.get("token")))
        multiplayer_client.call("join_5v5", "shlyuz-public")
    var wallet_state := get_node_or_null("/root/BlackTideGameState")
    if wallet_state and wallet_state.has_method("configure_cloud_session"):
        wallet_state.call("configure_cloud_session","https://imlhbhmnmitryhonbqhl.supabase.co","sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjyf_Psz",str(provider.get("token")),str(provider.get("user_id")))
    var battle_pass_node := get_node_or_null("BattlePassMenu")
    if battle_pass_node:
        battle_pass_node.call_deferred("_sync_cloud_pass")
    var season_event_node := get_node_or_null("SeasonEventManager")
    if season_event_node:
        season_event_node.call_deferred("_sync_cloud_tasks")
    var store_platform := get_node_or_null("StorePlatformManager")
    if store_platform:
        store_platform.configure_verification("https://imlhbhmnmitryhonbqhl.supabase.co","sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjyf_Psz",str(provider.get("token")))
    var clan_node := get_node_or_null("ClanAndLeaderboardSystem")
    if clan_node:
        clan_node.configure_cloud("https://imlhbhmnmitryhonbqhl.supabase.co","sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjyf_Psz",str(provider.get("token")),str(provider.get("user_id")))
    await provider.load_progress()
    await get_tree().create_timer(2.0).timeout
    var online_lobby := get_node_or_null("Lobby3D")
    if online_lobby and is_instance_valid(multiplayer_client):
        online_lobby.call("set_network_status",bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined")))

func _on_match_finished(winner: String, _rounds_a: int, _rounds_b: int, player: BlackTidePlayer) -> void:
    var active_mode := str(get_node("GameManager").get("mode")) if is_instance_valid(get_node_or_null("GameManager")) else "team_deathmatch"
    var won := winner == "blue" or (active_mode in ["free_for_all", "arms_race"] and winner == "local_player")
    if is_instance_valid(multiplayer_client):
        multiplayer_client.call("publish","finish",{"winner":winner,"state":{"rounds_a":_rounds_a,"rounds_b":_rounds_b}})
        var authoritative_match_id := str(multiplayer_client.get("match_uuid"))
        if not authoritative_match_id.is_empty():
            var finalized: bool = await multiplayer_client.call("wait_for_match_finalized",5.0)
            if finalized:
                var wallet_state := get_node_or_null("/root/BlackTideGameState")
                if wallet_state and wallet_state.has_method("claim_match_reward"):
                    wallet_state.call("claim_match_reward",authoritative_match_id)
            else:
                push_warning("BLACK TIDE match reward claim deferred: server finalization was not confirmed.")
    var progression_node := get_node_or_null("ProgressionSystem")
    if progression_node:
        progression_node.award_match(match_kills,won)
    var glory_node := get_node_or_null("GloryRoadSystem")
    if glory_node:
        glory_node.record_match(won)
    var clan_node := get_node_or_null("ClanAndLeaderboardSystem")
    if clan_node and won:
        clan_node.add_cups("BT-01",25)
    var radio_node := get_node_or_null("RadioVoiceManager")
    if radio_node:
        radio_node.announce("victory" if won else "enemy_down")
    var recorder := get_node_or_null("KillcamRecorder")
    if recorder and is_instance_valid(player):
        recorder.play_best_moment(player)
    var online_match := is_instance_valid(multiplayer_client) and bool(multiplayer_client.get("connected"))
    if online_match:
        await get_tree().create_timer(8.0).timeout
        if is_instance_valid(multiplayer_client):
            multiplayer_client.call("close_room")
            multiplayer_client.call("join_5v5","shlyuz-public")

func _on_player_eliminated(player: BlackTidePlayer) -> void:
    var progression_node := get_node_or_null("ProgressionSystem")
    if progression_node:
        progression_node.record_event("deaths")
    var match_node := get_node_or_null("GameManager")
    var online_session := is_instance_valid(multiplayer_client) and bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined")) and not str(multiplayer_client.get("match_uuid")).is_empty()
    if match_node and not online_session:
        match_node.record_elimination("red")
    var match_rules := get_node_or_null("GameManager")
    var respawn_delay := 0.05 if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight" else 4.0
    await get_tree().create_timer(respawn_delay).timeout
    if not is_instance_valid(player) or not is_instance_valid(match_node):
        return
    if bool(match_node.get("match_resolved")):
        return
    if is_instance_valid(multiplayer_client) and bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined")) and not str(multiplayer_client.get("match_uuid")).is_empty():
        multiplayer_client.call("publish","respawn",{})
        return
    player.respawn(Vector3(0,2,8))

func _apply_authoritative_status_effects(target: Node, effects: Dictionary) -> void:
    if not is_instance_valid(target):
        return
    var now_epoch := float(Time.get_unix_time_from_system())
    var now_ticks := Time.get_ticks_msec()
    var cryo_until := float(effects.get("cryo_slow_until",0.0))
    if cryo_until > now_epoch:
        target.set_meta("cryo_slow_until",now_ticks+roundi((cryo_until-now_epoch)*1000.0))
    var flash_until := float(effects.get("flash_blind_until",0.0))
    if target.name == "Player" and flash_until > now_epoch:
        var flash_overlay := ColorRect.new()
        flash_overlay.color = Color(1,1,1,0.92)
        flash_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
        get_tree().root.add_child(flash_overlay)
        var flash_tween := flash_overlay.create_tween()
        flash_tween.tween_property(flash_overlay,"color:a",0.0,flash_until-now_epoch)
        flash_tween.tween_callback(flash_overlay.queue_free)

func _on_authoritative_match_snapshot(state: Dictionary) -> void:
    var self_state: Dictionary = state.get("self",{})
    var local_player := get_node_or_null("Player") as BlackTidePlayer
    if is_instance_valid(local_player):
        var position_data: Array = self_state.get("position",[])
        if position_data.size() >= 3:
            local_player.global_position = Vector3(float(position_data[0]),float(position_data[1]),float(position_data[2]))
            local_player.velocity = Vector3.ZERO
        var rotation_data: Array = self_state.get("rotation",[])
        if rotation_data.size() >= 2:
            local_player.rotation.y = float(rotation_data[1])
            local_player.head.rotation.x = clampf(float(rotation_data[0]),deg_to_rad(-82.0),deg_to_rad(82.0))
        local_player.health = float(self_state.get("health",local_player.health))
        local_player.armor = float(self_state.get("armor",local_player.armor))
        local_player.is_eliminated = local_player.health <= 0.0
        _apply_authoritative_status_effects(local_player,self_state.get("status_effects",{}))
        if is_instance_valid(local_player.weapon):
            local_player.weapon.set("ammo",int(self_state.get("ammo_in_mag",int(local_player.weapon.get("ammo")))))
            local_player.weapon.set("reserve",int(self_state.get("reserve_ammo",int(local_player.weapon.get("reserve")))))
            local_player.weapon.emit_signal("ammo_changed",int(local_player.weapon.get("ammo")),int(local_player.weapon.get("reserve")))
    var roster: Variant = state.get("players",[])
    if roster is Array:
        for item in roster:
            if not item is Dictionary:
                continue
            var uid := str(item.get("user_id",""))
            var local_uid := str(multiplayer_client.get("player_id")) if is_instance_valid(multiplayer_client) else ""
            if uid.is_empty() or uid == local_uid:
                continue
            var remote: BlackTideRemoteCombatant = remote_players.get(uid)
            if not is_instance_valid(remote):
                remote = RemoteCombatant.new()
                remote.name = "RemotePlayer_"+uid.left(8)
                remote.configure_remote(uid)
                add_child(remote)
                remote_players[uid] = remote
            remote.apply_snapshot(item)
            remote.health = float(item.get("health",remote.health))
            remote.armor = float(item.get("armor",remote.armor))
            _apply_authoritative_status_effects(remote,item.get("status_effects",{}))
            remote.visible = remote.health > 0.0

func _on_multiplayer_event(event: Dictionary) -> void:
    var event_kind := str(event.get("kind",""))
    if event_kind == "server_reject":
        var rejected_data: Dictionary = event.get("data",{})
        var rejected_event: Dictionary = rejected_data.get("event",{})
        var rejected_kind := str(rejected_event.get("kind",""))
        if rejected_kind in ["bomb_plant","bomb_defuse"]:
            var game_manager := get_node_or_null("GameManager")
            if game_manager:
                game_manager.rollback_bomb_action(rejected_kind)
        return
    if event_kind != "server_result":
        return
    var data: Dictionary = event.get("data",{})
    var source_event: Dictionary = data.get("event",{})
    var result: Dictionary = data.get("result",{})
    var source_kind := str(source_event.get("kind",""))
    var uid := str(source_event.get("player_id",""))
    var local_uid := str(multiplayer_client.get("player_id")) if is_instance_valid(multiplayer_client) else ""
    if source_kind == "position" and not uid.is_empty() and uid != local_uid:
        var remote: BlackTideRemoteCombatant = remote_players.get(uid)
        if not is_instance_valid(remote):
            remote = RemoteCombatant.new()
            remote.name = "RemotePlayer_"+uid.left(8)
            remote.configure_remote(uid)
            add_child(remote)
            remote_players[uid] = remote
        remote.apply_snapshot(source_event)
    elif source_kind == "respawn":
        var authoritative_respawn_event: Dictionary = source_event.duplicate(true)
        var respawn_position_data: Array = result.get("position",source_event.get("position",[]))
        authoritative_respawn_event["position"] = respawn_position_data
        authoritative_respawn_event["health"] = int(result.get("health",100))
        authoritative_respawn_event["armor"] = int(result.get("armor",100))
        if uid == local_uid:
            if respawn_position_data.size() >= 3:
                var local_respawn := get_node_or_null("Player") as BlackTidePlayer
                if is_instance_valid(local_respawn):
                    local_respawn.respawn(Vector3(float(respawn_position_data[0]),float(respawn_position_data[1]),float(respawn_position_data[2])))
                    local_respawn.health = float(result.get("health",100))
                    local_respawn.armor = float(result.get("armor",100))
        else:
            var respawned_remote: BlackTideRemoteCombatant = remote_players.get(uid)
            if is_instance_valid(respawned_remote):
                respawned_remote.apply_respawn(authoritative_respawn_event)
    elif source_kind == "loadout" and remote_players.has(uid):
        var remote_loadout: BlackTideRemoteCombatant = remote_players[uid]
        remote_loadout.weapon_id = str(source_event.get("weapon_id",remote_loadout.weapon_id))
        remote_loadout.apply_snapshot({"weapon_id":remote_loadout.weapon_id})
    elif source_kind == "animation" and remote_players.has(uid):
        var remote_animation: BlackTideRemoteCombatant = remote_players[uid]
        remote_animation.animation_state = str(source_event.get("animation","idle"))
    elif source_kind == "shot" and remote_players.has(uid):
        var remote_shooter: BlackTideRemoteCombatant = remote_players[uid]
        remote_shooter.trigger_remote_recoil()
    elif source_kind in ["bomb_plant","bomb_defuse"]:
        var match_node := get_node_or_null("GameManager")
        if match_node:
            match_node.apply_remote_bomb_event(source_kind,str(source_event.get("site","A")),int(source_event.get("seconds",35)))
    elif source_kind == "grenade":
        var grenade_id := str(source_event.get("id",""))
        var stage := str(source_event.get("stage",""))
        var position_data: Array = result.get("position",source_event.get("position",[]))
        if position_data.size() >= 3:
            var grenade_position := Vector3(float(position_data[0]),float(position_data[1]),float(position_data[2]))
            if uid != local_uid and stage == "thrown" and not grenade_id.is_empty() and not remote_grenades.has(grenade_id):
                var velocity_data: Array = result.get("velocity",source_event.get("velocity",[]))
                var grenade_velocity := Vector3.ZERO
                if velocity_data.size() >= 3:
                    grenade_velocity = Vector3(float(velocity_data[0]),float(velocity_data[1]),float(velocity_data[2]))
                var replica: BlackTideRemoteGrenadeReplica = RemoteGrenade.new()
                replica.name = "RemoteGrenade_"+grenade_id.left(12)
                add_child(replica)
                replica.configure_replica(grenade_id,str(result.get("grenade_type",source_event.get("grenade_type","M67-T"))),grenade_position,grenade_velocity)
                remote_grenades[grenade_id] = replica
            elif stage == "detonated" and remote_grenades.has(grenade_id):
                var replica: BlackTideRemoteGrenadeReplica = remote_grenades[grenade_id]
                replica.apply_detonation(grenade_position)
                remote_grenades.erase(grenade_id)
        if stage == "detonated":
            var affected_players: Array = result.get("affected",[])
            for affected_value in affected_players:
                if not affected_value is Dictionary:
                    continue
                var affected_id := str(affected_value.get("user_id",""))
                if bool(affected_value.get("killed",false)):
                    var grenade_progression := get_node_or_null("ProgressionSystem")
                    if grenade_progression:
                        var grenade_assists: Array = affected_value.get("assist_ids", [])
                        if grenade_assists.has(local_uid):
                            grenade_progression.record_assist()
                        if uid == local_uid and bool(affected_value.get("domination", false)):
                            grenade_progression.record_dominance()
                        if affected_id == local_uid and uid == local_uid:
                            grenade_progression.record_event("suicides")
                    if uid == local_uid:
                        match_kills += 1
                        var grenade_match_node := get_node_or_null("GameManager")
                        if grenade_match_node:
                            grenade_match_node.record_player_elimination(uid,str(result.get("attacker_team","")),"grenade",false)
                var effect_kind := str(affected_value.get("effect",""))
                var effect_until := float(affected_value.get("until",0.0))
                var effect_remaining_ms := maxi(0,roundi((effect_until-Time.get_unix_time_from_system())*1000.0))
                if affected_id == local_uid:
                    var local_blast_target := get_node_or_null("Player") as BlackTidePlayer
                    if is_instance_valid(local_blast_target):
                        local_blast_target.apply_server_damage(float(affected_value.get("damage",0.0)),float(affected_value.get("armor_damage",0.0)))
                        if effect_kind == "cryo":
                            local_blast_target.set_meta("cryo_slow_until",Time.get_ticks_msec()+effect_remaining_ms)
                        elif effect_kind == "flash" and effect_remaining_ms > 0:
                            var flash_overlay := ColorRect.new()
                            flash_overlay.color = Color(1,1,1,0.92)
                            flash_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
                            get_tree().root.add_child(flash_overlay)
                            var flash_tween := flash_overlay.create_tween()
                            flash_tween.tween_property(flash_overlay,"color:a",0.0,float(effect_remaining_ms)/1000.0)
                            flash_tween.tween_callback(flash_overlay.queue_free)
                elif remote_players.has(affected_id):
                    var remote_blast_target: BlackTideRemoteCombatant = remote_players[affected_id]
                    remote_blast_target.apply_server_result({"damage":affected_value.get("damage",0.0),"armor_damage":affected_value.get("armor_damage",0.0),"killed":affected_value.get("killed",false)})
                    if effect_kind == "cryo":
                        remote_blast_target.set_meta("cryo_slow_until",Time.get_ticks_msec()+effect_remaining_ms)
                    elif effect_kind == "flash":
                        remote_blast_target.set_meta("flash_blind_until",Time.get_ticks_msec()+effect_remaining_ms)
    elif source_kind == "destructible":
        var destructible_system := get_node_or_null("DestructibleSystem")
        if destructible_system and destructible_system.has_method("apply_authoritative_state"):
            destructible_system.apply_authoritative_state(str(source_event.get("object_id","")),float(result.get("hp",0.0)),bool(result.get("destroyed",false)),int(result.get("revision",0)),str(result.get("source","bullet")))
    elif source_kind == "hit":
        var target_id := str(result.get("target_id",source_event.get("target_id","")) )
        if target_id == local_uid:
            var local_player := get_node_or_null("Player") as BlackTidePlayer
            if local_player:
                local_player.apply_server_damage(float(result.get("damage",0.0)),float(result.get("armor_damage",0.0)))
        elif remote_players.has(target_id):
            var remote_target: BlackTideRemoteCombatant = remote_players[target_id]
            remote_target.apply_server_result(result)
        if bool(result.get("killed",false)):
            var authoritative_attacker_id := str(result.get("attacker_id",""))
            if authoritative_attacker_id == local_uid:
                match_kills += 1
            var progression_node := get_node_or_null("ProgressionSystem")
            if progression_node:
                if authoritative_attacker_id == target_id and target_id == local_uid:
                    progression_node.record_event("suicides")
                var assist_ids: Array = result.get("assist_ids", [])
                if assist_ids.has(local_uid):
                    progression_node.record_assist()
                if bool(result.get("domination", false)):
                    progression_node.record_dominance()
            var match_node := get_node_or_null("GameManager")
            if match_node:
                var attacker_team := str(result.get("attacker_team",""))
                var attacker_weapon_id := str(result.get("weapon_id",""))
                var attacker_weapon_class := "sniper" if attacker_weapon_id.begins_with("BT-SR") else ("smg" if attacker_weapon_id.begins_with("BT-SMG") else "rifle")
                match_node.record_player_elimination(authoritative_attacker_id,attacker_team,attacker_weapon_class,str(result.get("hitbox","chest")) == "head")

func _publish_local_loadout() -> void:
    var player := get_node_or_null("Player") as BlackTidePlayer
    if not is_instance_valid(player) or not is_instance_valid(multiplayer_client) or player.weapon == null:
        return
    multiplayer_client.call("publish","loadout",{"weapon_id":str(player.weapon.get("weapon_id")),"skin_id":str(player.weapon.get_meta("skin_id",""))})
