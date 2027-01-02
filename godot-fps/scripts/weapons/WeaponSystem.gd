extends Node3D
class_name BlackTideWeapon
const CombatMath = preload("res://scripts/core/CombatMath.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const WeaponBuilder = preload("res://scripts/weapons/WeaponForge120.gd")
const ItemProgression = preload("res://scripts/equipment/ItemProgression.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
signal ammo_changed(current: int,reserve: int)
signal kill_confirmed(target: Node3D, hitbox: String)
signal weapon_fired(origin: Vector3, direction: Vector3)
signal bullet_impact(position: Vector3, normal: Vector3, surface: String)
var ammo=30
var reserve=120
var cooldown=0.0
var reloading=false
var camera: Camera3D
var flash: OmniLight3D
var imported_model: Node3D
var procedural_model: Node3D
var weapon_type="assault"
var magazine_size=30
var mastery: Node
var upgrade_manager: Node
var effect_runtime: Node
var weapon_id := "BT-AR01"
var equipped_glove_id := "glove_01"
var weapon_base_damage := 26.0
var weapon_rpm := 545.0
var rng := RandomNumberGenerator.new()
var equipped_attachments: Dictionary = {}
var primary_weapon_data: Dictionary = {}
var secondary_weapon_data: Dictionary = {}
var knife_weapon_data: Dictionary = {}
var active_loadout_slot := "primary"
var selected_ammo_type: String = "standard"
var aiming: bool = false
var base_camera_fov: float = 75.0
var attachment_modifiers: Dictionary = {"damage":0.0,"recoil":0.0,"horizontal_recoil":0.0,"accuracy":0.0,"magazine":0.0,"reload":0.0,"sound":1.0,"flash":1.0,"zoom_fov":0.0,"hip_spread":0.0,"rpm":0.0,"armor_penetration":0.0,"mobility":0.0}
func _ready() -> void:
    camera=get_parent() as Camera3D
    mastery=get_node_or_null("/root/BlackTide/MasterySystem")
    upgrade_manager=get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    effect_runtime=get_node_or_null("/root/BlackTide/ItemEffectRuntime")
    rng.randomize()
    if is_instance_valid(camera):
        base_camera_fov = camera.fov
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var imported=loader.instantiate_model_or_fallback("assault_rifle")
        if imported.has_meta("external_asset"):
            imported_model=imported
            imported.scale=Vector3.ONE*0.2
            imported.rotation.y=PI
            imported.position=Vector3(0,-0.05,-0.35)
            add_child(imported)
            ammo_changed.emit(ammo,reserve)
            _restore_saved_weapon()
            return
    procedural_model = WeaponBuilder.build({"id":"BT-AR01","category":"assault"},0)
    procedural_model.name = "DetailedProceduralWeapon"
    add_child(procedural_model)
    flash=OmniLight3D.new()
    flash.light_color=Color(1,0.62,0.18)
    flash.light_energy=0
    flash.omni_range=4
    flash.position.z=-0.78
    add_child(flash)
    ammo_changed.emit(ammo,reserve)
    _restore_saved_weapon()

func _restore_saved_weapon() -> void:
    var game_state := get_node_or_null("/root/BlackTideGameState")
    if not is_instance_valid(game_state):
        return
    var saved_id := str(game_state.get("equipped_weapon_id"))
    if saved_id.is_empty() or saved_id == weapon_id:
        return
    var saved_data := WeaponCatalog.get_weapon(saved_id)
    if not saved_data.is_empty():
        equip_catalog_weapon(saved_data)

func _process(delta: float) -> void:
    cooldown=maxf(0,cooldown-delta)
    if is_instance_valid(flash): flash.light_energy=move_toward(flash.light_energy,0,delta*80)
func fire() -> void:
    if cooldown>0 or (ammo<=0 and weapon_type != "blade") or reloading:
        if ammo<=0: reload()
        return
    var effective_rpm: float = maxf(120.0, weapon_rpm * (1.0 + float(attachment_modifiers.get("rpm", 0.0)) / 100.0))
    cooldown=0.82 if weapon_type=="sniper" else (0.065 if weapon_type=="minigun" else 60.0/effective_rpm)
    if weapon_type != "blade":
        ammo-=1
    _animate_weapon_mechanism(false)
    ammo_changed.emit(ammo,reserve)
    if is_instance_valid(flash): flash.light_energy = 4.0 * float(attachment_modifiers.get("flash", 1.0))
    var recoil_strength := 0.09
    match weapon_type:
        "sniper": recoil_strength = 0.22
        "shotgun": recoil_strength = 0.19
        "lmg","minigun": recoil_strength = 0.07
        "smg": recoil_strength = 0.055
        "sidearm": recoil_strength = 0.12
        "blade": recoil_strength = 0.025
    recoil_strength *= clampf(1.0 + float(attachment_modifiers.get("recoil", 0.0)) / 100.0, 0.35, 1.5)
    var horizontal_recoil: float = recoil_strength * clampf(1.0 + float(attachment_modifiers.get("horizontal_recoil", 0.0)) / 100.0, 0.35, 1.5) * rng.randf_range(-0.65, 0.65)
    var recoil := create_tween()
    recoil.set_parallel(true)
    recoil.tween_property(self,"position:y",-0.28+recoil_strength*0.65,0.035)
    recoil.tween_property(self,"position:x",horizontal_recoil*0.22,0.035)
    recoil.tween_property(self,"position:z",-0.58-recoil_strength*0.9,0.035)
    recoil.tween_property(self,"rotation:x",-recoil_strength,0.035)
    recoil.chain().tween_property(self,"position:y",-0.28,0.13)
    recoil.parallel().tween_property(self,"position:z",-0.58,0.13)
    recoil.parallel().tween_property(self,"position:x",0.0,0.13)
    recoil.parallel().tween_property(self,"rotation:x",0.0,0.13)
    var start=camera.global_position
    var item_profile: Dictionary = upgrade_manager.get_profile(weapon_id,"weapon") if is_instance_valid(upgrade_manager) else ItemProgression.profile(weapon_id,"weapon",1)
    var item_stats: Dictionary = item_profile.get("stats",{})
    var glove_profile: Dictionary = upgrade_manager.get_profile(equipped_glove_id,"glove") if is_instance_valid(upgrade_manager) else ItemProgression.profile(equipped_glove_id,"glove",1)
    var glove_stats: Dictionary = glove_profile.get("stats",{})
    var operator := camera.get_parent().get_parent() as Node3D
    var temporary_aim_bonus := float(operator.get_meta("gear_accuracy_bonus",0.0)) if is_instance_valid(operator) else 0.0
    var equipped_aim_bonus := float(operator.get_meta("equipment_accuracy_bonus",0.0)) if is_instance_valid(operator) else 0.0
    var accuracy_bonus := float(item_stats.get("accuracy_pct",0.0)) + float(glove_stats.get("accuracy_pct",0.0)) + temporary_aim_bonus + equipped_aim_bonus - float(item_stats.get("tradeoff_accuracy_pct",0.0)) - float(glove_stats.get("tradeoff_accuracy_pct",0.0))
    var spread := maxf(0.0008,0.0045*(1.0-clampf((accuracy_bonus + float(attachment_modifiers.get("accuracy", 0.0)))/100.0,0.0,0.75)))
    if not aiming:
        spread *= clampf(1.0 - float(attachment_modifiers.get("hip_spread", 0.0)) / 100.0, 0.45, 1.0)
    var aim_direction := -camera.global_transform.basis.z + camera.global_transform.basis.x*rng.randf_range(-spread,spread) + camera.global_transform.basis.y*rng.randf_range(-spread,spread)
    weapon_fired.emit(start, aim_direction.normalized())
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if multiplayer_node and multiplayer_node.has_method("publish_shot"):
        multiplayer_node.call("publish_shot",start,aim_direction,weapon_id)
    var query=PhysicsRayQueryParameters3D.create(start,start+aim_direction.normalized()*150)
    query.exclude=[camera.get_parent().get_parent()]
    query.collide_with_areas = true
    var max_range := 2.4 if weapon_type == "blade" else 150.0
    query.to = start + aim_direction.normalized() * max_range
    var hit=camera.get_world_3d().direct_space_state.intersect_ray(query)
    if hit:
        var impact_node := hit.collider as Node
        var surface_type := str(impact_node.get_meta("surface_type", "concrete")) if impact_node else "concrete"
        bullet_impact.emit(hit.position, hit.normal, surface_type)
        var destructibles := get_node_or_null("/root/BlackTide/DestructibleSystem")
        if destructibles and destructibles.has_method("hit_at"):
            destructibles.call("hit_at", hit.position, 24.0, "bullet")
    if hit and hit.collider is Node3D and hit.collider.has_meta("multiplayer_user_id"):
        if multiplayer_node and multiplayer_node.has_method("publish_hit"):
            multiplayer_node.call("publish_hit",str(hit.collider.get_meta("multiplayer_user_id")),str(hit.collider.get_meta("hitbox","chest")))
    elif hit and hit.collider is Node and hit.collider.has_method("apply_damage"):
        var target := hit.collider as Node3D
        var was_alive := bool(target.get("alive"))
        var base_damage: float = 42.0 if weapon_type == "blade" else (weapon_base_damage if weapon_type != "minigun" else 42.0)
        base_damage *= maxf(0.1, 1.0 + float(attachment_modifiers.get("damage", 0.0)) / 100.0)
        base_damage *= float(_ammo_profile().get("damage_multiplier", 1.0))
        var hitbox: String = str(target.get_meta("hitbox","chest"))
        var mastery_bonus: float = float(mastery.get_modifier("assault_damage")) if mastery and weapon_type=="assault" else 0.0
        var distance_m: float = start.distance_to(hit.position)
        var ammo_data: Dictionary = _ammo_profile()
        var armor_mitigation: float = maxf(0.0, float(target.get_meta("armor_mitigation",0.0)) - float(ammo_data.get("armor_penetration", 0.0)) - float(attachment_modifiers.get("armor_penetration", 0.0)))
        var item_damage_bonus := float(item_stats.get("damage_pct",0.0))
        var damage: float = CombatMath.calculate_damage(base_damage,hitbox,distance_m,35.0,150.0,1.0,mastery_bonus + item_damage_bonus/100.0,armor_mitigation)
        var match_manager := get_node_or_null("/root/BlackTide/GameManager")
        if match_manager and match_manager.has_method("get_damage_multiplier"):
            damage *= float(match_manager.call("get_damage_multiplier"))
        target.call("apply_damage",damage)
        if is_instance_valid(effect_runtime):
            effect_runtime.call("try_apply",target,item_profile)
        if is_instance_valid(effect_runtime) and effect_runtime.has_method("apply_weapon_hit"):
            effect_runtime.call("apply_weapon_hit",target,weapon_id)
        if was_alive and not bool(target.get("alive")):
            kill_confirmed.emit(target, hitbox)
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_weapon_shot(start, float(attachment_modifiers.get("sound", 1.0)) < 0.7)
func reload() -> void:
    if reloading or ammo==magazine_size or reserve<=0: return
    reloading=true
    _animate_weapon_mechanism(true)
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_reload_stage(0)
    var reload_bonus: float = 0.0
    if is_instance_valid(upgrade_manager):
        var reload_profile: Dictionary = upgrade_manager.get_profile(weapon_id,"weapon")
        var reload_stats: Dictionary = reload_profile.get("stats",{})
        reload_bonus += float(reload_stats.get("reload_pct",0.0))/100.0
    var glove_profile: Dictionary = upgrade_manager.get_profile(equipped_glove_id,"glove") if is_instance_valid(upgrade_manager) else ItemProgression.profile(equipped_glove_id,"glove",1)
    reload_bonus += float(glove_profile.get("stats",{}).get("reload_pct",0.0))/100.0
    if mastery:
        if weapon_type=="sniper":
            reload_bonus += float(mastery.get_modifier("sniper_reload"))
        else:
            reload_bonus += float(mastery.get_modifier("rifle_reload"))
    reload_bonus = clampf(reload_bonus,0.0,0.65)
    var reload_base := 1.15
    match weapon_type:
        "sniper": reload_base = 1.75
        "shotgun": reload_base = 1.35
        "lmg": reload_base = 1.8
        "smg": reload_base = 0.95
        "sidearm": reload_base = 0.9
    reload_bonus = clampf(reload_bonus + float(attachment_modifiers.get("reload", 0.0)) / 100.0, 0.0, 0.75)
    var reload_duration := reload_base*(1.0-reload_bonus)
    var reload_animation := create_tween()
    reload_animation.tween_property(self,"position:y",-0.43,reload_duration*0.16)
    reload_animation.parallel().tween_property(self,"rotation:x",deg_to_rad(-18.0),reload_duration*0.16)
    reload_animation.tween_interval(reload_duration*0.56)
    reload_animation.tween_property(self,"position:y",-0.28,reload_duration*0.28)
    reload_animation.parallel().tween_property(self,"rotation:x",0.0,reload_duration*0.28)
    await get_tree().create_timer(reload_duration*0.52).timeout
    if audio: audio.play_reload_stage(1)
    await get_tree().create_timer(reload_duration*0.48).timeout
    var loaded=mini(magazine_size-ammo,reserve)
    ammo+=loaded
    reserve-=loaded
    if audio: audio.play_reload_stage(2)
    reloading=false
    ammo_changed.emit(ammo,reserve)

func equip_catalog_weapon(data: Dictionary) -> bool:
    if data.is_empty():
        return false
    var next_id := str(data.get("id","")).strip_edges()
    var category := str(data.get("category","assault")).to_lower()
    if next_id.is_empty() or category not in ["assault","smg","lmg","shotgun","sniper","sidearm","blade"]:
        return false
    weapon_id = next_id
    weapon_type = category
    weapon_base_damage = float(data.get("damage",26.0))
    weapon_rpm = float(data.get("rpm",545.0))
    magazine_size = maxi(1,int(data.get("magazine",30)))
    _recalculate_attachment_modifiers()
    magazine_size = maxi(1, magazine_size + int(attachment_modifiers.get("magazine", 0.0)))
    if mastery:
        magazine_size = maxi(1,int(round(float(magazine_size)*(1.0+float(mastery.get_modifier("ammo_capacity"))))))
    ammo = magazine_size
    reserve = 0 if category == "blade" else (magazine_size * 4 if category in ["assault","smg","sidearm"] else magazine_size * 3)
    reloading = false
    cooldown = 0.0
    if is_instance_valid(imported_model):
        imported_model.queue_free()
        imported_model = null
    if is_instance_valid(procedural_model):
        procedural_model.queue_free()
        procedural_model = null
    var builder := WeaponBuilder
    procedural_model = builder.build(data,0)
    procedural_model.name = "Equipped_" + next_id.replace("-","_")
    add_child(procedural_model)
    ammo_changed.emit(ammo,reserve)
    return true

func configure_loadout(primary_data: Dictionary, secondary_data: Dictionary, knife_data: Dictionary = {}) -> bool:
    if primary_data.is_empty():
        return false
    primary_weapon_data = primary_data.duplicate(true)
    secondary_weapon_data = secondary_data.duplicate(true)
    knife_weapon_data = knife_data.duplicate(true)
    active_loadout_slot = "primary"
    return equip_catalog_weapon(primary_weapon_data)

func toggle_weapon() -> void:
    if not primary_weapon_data.is_empty() and not secondary_weapon_data.is_empty():
        var next_slot := "primary"
        if active_loadout_slot == "primary":
            next_slot = "secondary"
        elif active_loadout_slot == "secondary" and not knife_weapon_data.is_empty():
            next_slot = "knife"
        var next_data: Dictionary = primary_weapon_data
        if next_slot == "secondary":
            next_data = secondary_weapon_data
        elif next_slot == "knife":
            next_data = knife_weapon_data
        if equip_catalog_weapon(next_data):
            active_loadout_slot = next_slot
        return
    weapon_type="sniper" if weapon_type=="assault" else "assault"
    weapon_id = "BT-SR01" if weapon_type=="sniper" else "BT-AR01"
    weapon_base_damage = 88.0 if weapon_type=="sniper" else 26.0
    if is_instance_valid(imported_model):
        imported_model.queue_free()
        imported_model=null
    if is_instance_valid(procedural_model):
        procedural_model.queue_free()
        procedural_model=null
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var kind="sniper_rifle" if weapon_type=="sniper" else "assault_rifle"
        var model=loader.instantiate_model_or_fallback(kind)
        if model.has_meta("external_asset"):
            imported_model=model
            model.scale=Vector3.ONE*(0.07 if weapon_type=="sniper" else 0.2)
            model.rotation.y=PI
            model.position=Vector3(0,-0.05,-0.35)
            add_child(model)
        else:
            procedural_model = WeaponBuilder.build({"id":"BT-SR01" if weapon_type=="sniper" else "BT-AR01","category":"sniper" if weapon_type=="sniper" else "assault"},1 if weapon_type=="sniper" else 0)
            procedural_model.name = "DetailedProceduralWeapon"
            add_child(procedural_model)
    else:
        procedural_model = MeshGen.make_weapon({"id":"BT-SR01" if weapon_type=="sniper" else "BT-AR01"},1 if weapon_type=="sniper" else 0)
        procedural_model.name = "DetailedProceduralWeapon"
        add_child(procedural_model)
    magazine_size=5 if weapon_type=="sniper" else 30
    if mastery: magazine_size = int(round(float(magazine_size) * (1.0 + float(mastery.get_modifier("ammo_capacity")))))
    ammo=magazine_size
    reserve=25 if weapon_type=="sniper" else 120
    cooldown=0.0
    ammo_changed.emit(ammo,reserve)

func enable_minigun(duration: float) -> void:
    weapon_type = "minigun"
    magazine_size = 999999
    ammo = magazine_size
    reserve = 0
    cooldown = 0.0
    ammo_changed.emit(ammo,reserve)
    await get_tree().create_timer(maxf(1.0,duration)).timeout
    if is_instance_valid(self) and weapon_type == "minigun":
        weapon_type = "assault"
        magazine_size = 30
        ammo = mini(ammo,magazine_size)
        reserve = 120
        ammo_changed.emit(ammo,reserve)


func set_equipment_glove(glove_id: String) -> void:
    equipped_glove_id = glove_id


func equip_attachment(kind: String, model_index: int) -> bool:
    if not is_instance_valid(procedural_model):
        return false
    var mounted := WeaponBuilder.Attachments.mount_attachment(procedural_model, kind, model_index)
    return is_instance_valid(mounted)


func equip_attachment_id(attachment_id: String) -> bool:
    var found: Dictionary = {}
    for entry in WeaponCatalog.attachments():
        if str(entry.get("id", "")) == attachment_id:
            found = entry
            break
    if found.is_empty():
        return false
    equipped_attachments[str(found.get("kind", ""))] = found.duplicate(true)
    _recalculate_attachment_modifiers()
    if str(found.get("kind", "")) == "magazine":
        var base_data: Dictionary = WeaponCatalog.get_weapon(weapon_id)
        var old_capacity: int = magazine_size
        magazine_size = maxi(1, int(base_data.get("magazine", old_capacity)) + int(attachment_modifiers.get("magazine", 0.0)))
        ammo = mini(magazine_size, ammo + maxi(0, magazine_size - old_capacity))
        ammo_changed.emit(ammo, reserve)
    return true

func clear_attachment_slot(slot: String) -> void:
    equipped_attachments.erase(slot)
    _recalculate_attachment_modifiers()

func _recalculate_attachment_modifiers() -> void:
    attachment_modifiers = {"damage":0.0,"recoil":0.0,"horizontal_recoil":0.0,"accuracy":0.0,"magazine":0.0,"reload":0.0,"sound":1.0,"flash":1.0,"zoom_fov":0.0,"hip_spread":0.0,"rpm":0.0,"armor_penetration":0.0,"mobility":0.0}
    for value in equipped_attachments.values():
        if not (value is Dictionary):
            continue
        var item: Dictionary = value
        var item_id: String = str(item.get("id", ""))
        var item_kind: String = str(item.get("kind", ""))
        attachment_modifiers["damage"] = float(attachment_modifiers["damage"]) + float(item.get("damage_delta", 0.0))
        attachment_modifiers["recoil"] = float(attachment_modifiers["recoil"]) + float(item.get("recoil_delta", 0.0))
        attachment_modifiers["horizontal_recoil"] = float(attachment_modifiers["horizontal_recoil"]) + float(item.get("recoil_delta", 0.0)) * 0.72
        attachment_modifiers["accuracy"] = float(attachment_modifiers["accuracy"]) + float(item.get("accuracy_delta", 0.0))
        attachment_modifiers["magazine"] = float(attachment_modifiers["magazine"]) + float(item.get("magazine_delta", 0.0))
        attachment_modifiers["mobility"] = float(attachment_modifiers["mobility"]) + float(item.get("mobility_delta", 0.0))
        if item_id.contains("suppressor"):
            attachment_modifiers["sound"] = minf(float(attachment_modifiers["sound"]), 0.28)
            attachment_modifiers["flash"] = 0.0
            attachment_modifiers["damage"] = float(attachment_modifiers["damage"]) - 2.0
        elif item_id.contains("flash_hider"):
            attachment_modifiers["flash"] = minf(float(attachment_modifiers["flash"]), 0.12)
        elif item_id.contains("recoil_brake"):
            attachment_modifiers["recoil"] = float(attachment_modifiers["recoil"]) - 6.0
        if item_id.contains("laser") or item_id.contains("anpeq"):
            attachment_modifiers["hip_spread"] = maxf(float(attachment_modifiers["hip_spread"]), 22.0)
        if item_kind == "optic":
            var target_fov: float = 60.0
            if item_id.contains("8x"):
                target_fov = 12.0
            elif item_id.contains("4x"):
                target_fov = 24.0
            elif item_id.contains("2x"):
                target_fov = 42.0
            elif item_id.contains("thermal"):
                target_fov = 35.0
            elif item_id.contains("variable"):
                target_fov = 30.0
            attachment_modifiers["zoom_fov"] = target_fov
        if item_kind == "magazine":
            if item_id.contains("extended"):
                attachment_modifiers["reload"] = -8.0
            elif item_id.contains("drum"):
                attachment_modifiers["reload"] = -15.0
        if item_id.contains("booster"):
            attachment_modifiers["rpm"] = 5.0
    if is_instance_valid(camera) and not aiming:
        camera.fov = base_camera_fov

func set_aiming(enabled: bool) -> void:
    aiming = enabled
    var zoom_fov: float = float(attachment_modifiers.get("zoom_fov", 0.0))
    if enabled and zoom_fov <= 0.0:
        var optic: Dictionary = equipped_attachments.get("optic", {})
        var optic_id := str(optic.get("id", ""))
        if optic_id.contains("8x"):
            zoom_fov = 12.0
        elif optic_id.contains("4x"):
            zoom_fov = 24.0
        elif optic_id.contains("2x"):
            zoom_fov = 42.0
        elif optic_id.contains("thermal"):
            zoom_fov = 35.0
        elif optic_id.contains("variable"):
            zoom_fov = 30.0
    if is_instance_valid(camera):
        var target_fov: float = base_camera_fov
        if enabled:
            target_fov = zoom_fov if zoom_fov > 0.0 else base_camera_fov * 0.62
        # Apply the authoritative optic FOV synchronously. A delayed tween can be
        # interrupted by menu/HUD camera updates and leave ADS at an intermediate zoom.
        camera.fov = clampf(target_fov, 1.0, 179.0)

func set_ammo_type(ammo_type: String) -> bool:
    if ammo_type not in ["standard", "hollow_point", "armor_piercing", "subsonic"]:
        return false
    selected_ammo_type = ammo_type
    return true

func _ammo_profile() -> Dictionary:
    match selected_ammo_type:
        "hollow_point":
            return {"damage_multiplier": 1.18, "armor_penetration": -0.08, "range_multiplier": 0.88}
        "armor_piercing":
            return {"damage_multiplier": 0.94, "armor_penetration": 0.42, "range_multiplier": 1.12}
        "subsonic":
            return {"damage_multiplier": 0.88, "armor_penetration": 0.0, "range_multiplier": 1.08}
        _:
            return {"damage_multiplier": 1.0, "armor_penetration": 0.0}

func _animate_weapon_mechanism(is_reload: bool) -> void:
    if not is_instance_valid(procedural_model):
        return
    var bolt := procedural_model.find_child("bolt", true, false) as Node3D
    var pump := procedural_model.find_child("pump_slide", true, false) as Node3D
    var belt := procedural_model.find_child("belt_feed", true, false) as Node3D
    var magazine := procedural_model.find_child("magazine", true, false) as Node3D
    var moving: Node3D = bolt if is_instance_valid(bolt) else pump if is_instance_valid(pump) else belt
    if is_instance_valid(moving):
        var original := moving.position
        var distance := 0.075 if not is_reload else 0.13
        var tween := create_tween()
        tween.tween_property(moving, "position:z", original.z + distance, 0.045)
        tween.tween_property(moving, "position:z", original.z, 0.07)
    if is_reload and is_instance_valid(magazine):
        var start := magazine.position
        var tween_mag := create_tween()
        tween_mag.tween_property(magazine, "position:y", start.y - 0.18, 0.12)
        tween_mag.tween_interval(0.18)
        tween_mag.tween_property(magazine, "position:y", start.y, 0.16)
