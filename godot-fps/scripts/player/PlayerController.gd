extends CharacterBody3D
class_name BlackTidePlayer
signal eliminated(player: Node3D)
const Weapon=preload("res://scripts/weapons/WeaponSystem.gd")
const CombatMath = preload("res://scripts/core/CombatMath.gd")
const ItemProgression = preload("res://scripts/equipment/ItemProgression.gd")
const RagdollController = preload("res://scripts/player/RagdollController.gd")
var look_delta=Vector2.ZERO
var move_input=Vector2.ZERO
var look_sensitivity := 1.0
var control_settings_refresh := 0.0
var health=100.0
var armor=100.0
var crouched=false
var ads=false
var head: Node3D
var camera: Camera3D
var weapon: Node3D
var step_clock=0.0
var max_health := 100.0
var max_armor := 100.0
var out_of_combat := 0.0
var upgrade_manager: Node
var equipped_mask_id := "mask_default"
var equipped_glove_id := "glove_01"
var equipped_outfit_id := "tactical_default"
var equipped_vest_id := "vest_01"
var first_wound_recovery_used := false
var gear_effect_until_ms := 0
var gear_effect_heal_rate := 0.0
var gear_effect_defense_bonus := 0.0
var gear_effect_speed_bonus := 0.0
var gear_effect_accuracy_bonus := 0.0
var equipment_mobility_bonus := 0.0
var gear_rng := RandomNumberGenerator.new()
var is_eliminated := false
var reload_anim_until_ms := 0
var ragdoll: Node
var last_damage_impulse := Vector3.ZERO
func _ready() -> void:
    upgrade_manager = get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    var saved_state := get_node_or_null("/root/BlackTideGameState")
    if is_instance_valid(saved_state):
        var saved_loadout: Dictionary = saved_state.get("equipped_loadout")
        equipped_mask_id = str(saved_loadout.get("mask",equipped_mask_id))
        equipped_glove_id = str(saved_loadout.get("glove",equipped_glove_id))
        equipped_outfit_id = str(saved_loadout.get("outfit",equipped_outfit_id))
        equipped_vest_id = str(saved_loadout.get("vest",equipped_vest_id))
    gear_rng.randomize()
    _refresh_control_settings()
    head=Node3D.new()
    head.name="Head"
    head.position.y=1.58
    add_child(head)
    camera=Camera3D.new()
    camera.name="Camera3D"
    camera.current=true
    camera.fov=78
    head.add_child(camera)
    weapon=Weapon.new()
    weapon.name="WeaponSystem"
    camera.add_child(weapon)
    weapon.set("equipped_glove_id",equipped_glove_id)
    weapon.position=Vector3(0.32,-0.28,-0.58)
    call_deferred("_setup_ragdoll")
    if not DisplayServer.is_touchscreen_available(): Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
func isolate_first_person_viewmodel(operator_root: Node) -> void:
    if is_instance_valid(camera):
        camera.cull_mask = 1
    if not is_instance_valid(operator_root):
        return
    var pending: Array[Node] = [operator_root]
    while not pending.is_empty():
        var current: Node = pending.pop_back()
        if current is VisualInstance3D:
            (current as VisualInstance3D).layers = 2
        for child in current.get_children():
            pending.append(child)

func _unhandled_input(event: InputEvent) -> void:
    if event is InputEventMouseMotion and Input.mouse_mode==Input.MOUSE_MODE_CAPTURED: look_delta+=event.relative
    elif event is InputEventScreenDrag: look_delta+=event.relative*0.65
    elif event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT: fire()
    elif event is InputEventKey and event.pressed:
        if event.keycode==KEY_ESCAPE: Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
        elif event.keycode==KEY_R: reload()
        elif event.keycode==KEY_CTRL: toggle_crouch()
func _process(delta: float) -> void:
    out_of_combat += delta
    if Time.get_ticks_msec() < gear_effect_until_ms:
        health = minf(max_health,health+gear_effect_heal_rate*delta)
    else:
        gear_effect_heal_rate = 0.0
        gear_effect_defense_bonus = 0.0
        gear_effect_speed_bonus = 0.0
        gear_effect_accuracy_bonus = 0.0
        set_meta("gear_accuracy_bonus",0.0)
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    if out_of_combat >= 5.0:
        var mask_stats: Dictionary = _item_profile(equipped_mask_id,"mask").get("stats",{})
        var glove_stats: Dictionary = _item_profile(equipped_glove_id,"glove").get("stats",{})
        var outfit_stats: Dictionary = _item_profile(equipped_outfit_id,"outfit").get("stats",{})
        var vest_stats: Dictionary = _item_profile(equipped_vest_id,"vest").get("stats",{})
        var regen := float(mask_stats.get("regen_hp_per_sec",0.0)) + float(glove_stats.get("regen_hp_per_sec",0.0)) + float(outfit_stats.get("regen_hp_per_sec",0.0)) + float(vest_stats.get("regen_hp_per_sec",0.0))
        if mastery: regen += float(mastery.get_modifier("regeneration"))
        health = minf(max_health, health + regen * delta)

func _physics_process(delta: float) -> void:
    if is_eliminated:
        velocity = Vector3.ZERO
        return
    var axis=move_input if move_input.length()>0.05 else Input.get_vector("move_left","move_right","move_forward","move_back")
    control_settings_refresh -= delta
    if control_settings_refresh <= 0.0:
        _refresh_control_settings()
        control_settings_refresh = 1.0
    rotate_y(-look_delta.x*0.0022*look_sensitivity)
    head.rotation.x=clampf(head.rotation.x-look_delta.y*0.0022*look_sensitivity,deg_to_rad(-82),deg_to_rad(82))
    look_delta=Vector2.ZERO
    var speed=3.0 if crouched else 5.2
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules):
        speed *= float(match_rules.call("get_movement_multiplier"))
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    if mastery: speed *= 1.0 + float(mastery.get_modifier("run_speed"))
    speed *= 1.0 + gear_effect_speed_bonus + equipment_mobility_bonus
    var cryo_until := int(get_meta("cryo_slow_until",0))
    if cryo_until > Time.get_ticks_msec():
        speed *= 0.65
    elif cryo_until > 0:
        set_meta("cryo_slow_until",0)
    var now_msec := Time.get_ticks_msec()
    var weapon_frozen_until := int(get_meta("weapon_frozen_until",0))
    if weapon_frozen_until > now_msec:
        speed = 0.0
    else:
        if weapon_frozen_until > 0:
            set_meta("weapon_frozen_until",0)
        var weapon_slow_until := int(get_meta("weapon_slow_until",0))
        if weapon_slow_until > now_msec:
            speed *= clampf(float(get_meta("weapon_slow_multiplier",1.0)),0.35,1.0)
        elif weapon_slow_until > 0:
            set_meta("weapon_slow_until",0)
            set_meta("weapon_slow_multiplier",1.0)
    var direction=(transform.basis*Vector3(axis.x,0,axis.y)).normalized()
    velocity.x=move_toward(velocity.x,direction.x*speed,22*delta)
    velocity.z=move_toward(velocity.z,direction.z*speed,22*delta)
    if not is_on_floor(): velocity.y-=18*delta
    elif Input.is_action_just_pressed("jump"): velocity.y=6
    move_and_slide()
    _footsteps(delta,direction.length())
    var operator_animator := find_child("OperatorRigAnimator",true,false)
    if operator_animator and operator_animator.has_method("set_motion_state"):
        var planar_speed := Vector2(velocity.x,velocity.z).length()
        var motion := "reload" if Time.get_ticks_msec()<reload_anim_until_ms else ("aim" if ads else ("run" if planar_speed>4.0 else ("walk" if planar_speed>0.3 else "idle")))
        operator_animator.call("set_motion_state",motion)
func _refresh_control_settings() -> void:
    var settings := ConfigFile.new()
    if settings.load("user://settings.cfg") == OK:
        var configured := float(settings.get_value("control","sensitivity",50))
        look_sensitivity = clampf(configured,1.0,100.0)/50.0
    else:
        look_sensitivity = 1.0

func _footsteps(delta: float,moving: float) -> void:
    if not is_on_floor() or moving<0.1: step_clock=0; return
    step_clock+=delta
    if step_clock>0.48:
        step_clock=0
        var hit=get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(global_position+Vector3.UP*0.2,global_position+Vector3.DOWN))
        var surface="concrete"
        if hit and hit.collider.has_meta("surface"): surface=str(hit.collider.get_meta("surface"))
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_footstep(global_position,surface)
func fire() -> void:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and not bool(match_rules.call("can_use_firearms")) and str(weapon.get("weapon_type")) != "blade":
        return
    if is_eliminated:
        return
    var operator_animator := find_child("OperatorRigAnimator",true,false)
    if operator_animator and operator_animator.has_method("trigger_recoil"):
        operator_animator.call("trigger_recoil",0.12)
    weapon.call("fire")
func reload() -> void:
    reload_anim_until_ms = Time.get_ticks_msec()+1900
    var operator_animator := find_child("OperatorRigAnimator",true,false)
    if operator_animator and operator_animator.has_method("trigger_reload"):
        operator_animator.call("trigger_reload")
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if multiplayer_node:
        multiplayer_node.call("publish","animation",{"animation":"reload"})
    weapon.call("reload")
func jump() -> void:
    if is_on_floor(): velocity.y=6
func toggle_ads() -> void:
    ads = not ads
    var configured_fov := 78.0
    var settings := ConfigFile.new()
    if settings.load("user://settings.cfg") == OK:
        configured_fov = float(settings.get_value("media", "fov", 78.0))
    var target_fov := configured_fov * 0.62 if ads else configured_fov
    if is_instance_valid(weapon):
        weapon.set("base_camera_fov", configured_fov)
        var modifiers: Dictionary = weapon.get("attachment_modifiers")
        var optic_zoom := float(modifiers.get("zoom_fov", 0.0))
        if ads and optic_zoom <= 0.0:
            var installed: Dictionary = weapon.get("equipped_attachments")
            var optic: Dictionary = installed.get("optic", {})
            var optic_id := str(optic.get("id", ""))
            if optic_id.contains("8x"):
                optic_zoom = 12.0
            elif optic_id.contains("4x"):
                optic_zoom = 24.0
            elif optic_id.contains("2x"):
                optic_zoom = 42.0
        if ads and optic_zoom > 0.0:
            target_fov = optic_zoom
        if weapon.has_method("set_aiming"):
            weapon.call("set_aiming", ads)
    if is_instance_valid(camera):
        create_tween().tween_property(camera, "fov", target_fov, 0.16)
func toggle_crouch() -> void:
    crouched=not crouched
    head.position.y=1.12 if crouched else 1.58
func throw_grenade() -> void:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and not bool(match_rules.call("can_use_grenades")):
        return
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_ui_tone(180,0.12)
func _setup_ragdoll() -> void:
    var skeleton := find_child("OperatorSkeleton", true, false) as Skeleton3D
    if skeleton == null:
        return
    ragdoll = RagdollController.new()
    ragdoll.name = "RagdollController"
    add_child(ragdoll)
    if not ragdoll.setup(skeleton):
        ragdoll.queue_free()
        ragdoll = null

func apply_damage(amount: float, impulse: Vector3 = Vector3.ZERO) -> void:
    last_damage_impulse = impulse
    if is_eliminated:
        return
    out_of_combat = 0.0
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    var mask_stats: Dictionary = _item_profile(equipped_mask_id,"mask").get("stats",{})
    var glove_stats: Dictionary = _item_profile(equipped_glove_id,"glove").get("stats",{})
    var outfit_stats: Dictionary = _item_profile(equipped_outfit_id,"outfit").get("stats",{})
    var vest_stats: Dictionary = _item_profile(equipped_vest_id,"vest").get("stats",{})
    var defense_bonus := float(mask_stats.get("defense_pct",0.0)) + float(glove_stats.get("defense_pct",0.0)) + float(outfit_stats.get("defense_pct",0.0)) + float(vest_stats.get("defense_pct",0.0))
    defense_bonus -= float(mask_stats.get("tradeoff_defense_pct",0.0)) + float(glove_stats.get("tradeoff_defense_pct",0.0)) + float(outfit_stats.get("tradeoff_defense_pct",0.0)) + float(vest_stats.get("tradeoff_defense_pct",0.0))
    var incoming := maxf(0.0,amount)
    if mastery: defense_bonus += float(mastery.get_modifier("damage_resist")) * 100.0
    defense_bonus += gear_effect_defense_bonus*100.0
    incoming *= 1.0 - clampf(defense_bonus/100.0,0.0,0.55)
    var split: Dictionary = CombatMath.split_armor_damage(incoming,armor)
    armor = float(split["armor_remaining"])
    var health_damage := float(split["health_damage"])
    health = maxf(0.0,health-health_damage)
    if health_damage > 0.0 and not first_wound_recovery_used:
        first_wound_recovery_used = true
        var restore_pct := float(mask_stats.get("first_wound_restore_pct",0.0)) + float(glove_stats.get("first_wound_restore_pct",0.0)) + float(outfit_stats.get("first_wound_restore_pct",0.0)) + float(vest_stats.get("first_wound_restore_pct",0.0))
        health = minf(max_health,health+max_health*clampf(restore_pct/100.0,0.0,0.2))
    var hp_bonus := float(mask_stats.get("max_hp_pct",0.0)) + float(glove_stats.get("max_hp_pct",0.0)) + float(outfit_stats.get("max_hp_pct",0.0)) + float(vest_stats.get("max_hp_pct",0.0))
    if mastery:
        hp_bonus += float(mastery.get_modifier("max_hp"))
        max_armor = 100.0 + float(mastery.get_modifier("max_armor"))
    max_health = 100.0 * (1.0 + clampf(hp_bonus/100.0,0.0,0.5))
    health = minf(health,max_health)
    _trigger_equipment_effects([_item_profile(equipped_mask_id,"mask"),_item_profile(equipped_glove_id,"glove"),_item_profile(equipped_outfit_id,"outfit"),_item_profile(equipped_vest_id,"vest")])
    if health <= 0.0 and not is_eliminated:
        is_eliminated = true
        if is_instance_valid(ragdoll):
            ragdoll.activate(last_damage_impulse, global_position + Vector3.UP)
        eliminated.emit(self)

func respawn(spawn_position: Vector3) -> void:
    if is_instance_valid(ragdoll):
        ragdoll.reset_simulation()
    is_eliminated = false
    global_position = spawn_position
    velocity = Vector3.ZERO
    health = max_health
    armor = max_armor
    out_of_combat = 0.0
    first_wound_recovery_used = false
    gear_effect_until_ms = 0
    gear_effect_heal_rate = 0.0
    gear_effect_defense_bonus = 0.0
    gear_effect_speed_bonus = 0.0
    gear_effect_accuracy_bonus = 0.0
    set_meta("gear_accuracy_bonus",0.0)
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if multiplayer_node:
        multiplayer_node.call("publish","respawn",{"position":[spawn_position.x,spawn_position.y,spawn_position.z]})

func _trigger_equipment_effects(profiles: Array[Dictionary]) -> void:
    if Time.get_ticks_msec() < gear_effect_until_ms:
        return
    for profile in profiles:
        var effect: Dictionary = profile.get("effect",{})
        var chance := float(effect.get("trigger_chance_pct",0.0))
        if gear_rng.randf()*100.0 >= chance:
            continue
        var duration := clampf(float(effect.get("duration_sec",3.0)),3.0,12.0)
        var total := clampf(float(effect.get("damage_total",10.0)),10.0,40.0)
        var kind := str(effect.get("kind","tactical_rhythm"))
        gear_effect_until_ms = Time.get_ticks_msec()+int(duration*1000.0)
        gear_effect_heal_rate = 0.0
        gear_effect_defense_bonus = 0.0
        gear_effect_speed_bonus = 0.0
        gear_effect_accuracy_bonus = 0.0
        match kind:
            "regeneration","vitality":
                gear_effect_heal_rate = total/duration
            "barrier":
                gear_effect_defense_bonus = clampf(total/200.0,0.05,0.2)
            "adrenaline":
                gear_effect_speed_bonus = clampf(total/250.0,0.04,0.16)
            "aim_focus":
                gear_effect_accuracy_bonus = clampf(total/200.0,0.04,0.18)
                set_meta("gear_accuracy_bonus",gear_effect_accuracy_bonus*100.0)
            "tactical_rhythm":
                gear_effect_heal_rate = (total*0.25)/duration
                gear_effect_speed_bonus = 0.03
            "damage_over_time":
                gear_effect_defense_bonus = 0.04
                gear_effect_heal_rate = (total*0.35)/duration
        return

func _item_profile(item_id: String, category: String) -> Dictionary:
    if is_instance_valid(upgrade_manager):
        return upgrade_manager.call("get_profile",item_id,category)
    return ItemProgression.profile(item_id,category,1)

func set_equipment(mask_id: String, glove_id: String, outfit_id: String = "tactical_default", vest_id: String = "vest_01") -> void:
    equipped_mask_id = mask_id
    equipped_glove_id = glove_id
    equipped_outfit_id = outfit_id
    equipped_vest_id = vest_id
    first_wound_recovery_used = false
    var mask_stats: Dictionary = _item_profile(mask_id,"mask").get("stats",{})
    var glove_stats: Dictionary = _item_profile(glove_id,"glove").get("stats",{})
    var outfit_stats: Dictionary = _item_profile(outfit_id,"outfit").get("stats",{})
    var vest_stats: Dictionary = _item_profile(vest_id,"vest").get("stats",{})
    var hp_bonus := float(mask_stats.get("max_hp_pct",0.0)) + float(glove_stats.get("max_hp_pct",0.0)) + float(outfit_stats.get("max_hp_pct",0.0)) + float(vest_stats.get("max_hp_pct",0.0))
    var aim_bonus := float(mask_stats.get("accuracy_pct",0.0)) + float(glove_stats.get("accuracy_pct",0.0)) + float(outfit_stats.get("accuracy_pct",0.0)) + float(vest_stats.get("accuracy_pct",0.0))
    aim_bonus -= float(mask_stats.get("tradeoff_accuracy_pct",0.0)) + float(glove_stats.get("tradeoff_accuracy_pct",0.0)) + float(outfit_stats.get("tradeoff_accuracy_pct",0.0)) + float(vest_stats.get("tradeoff_accuracy_pct",0.0))
    var mobility_bonus := float(mask_stats.get("mobility_pct",0.0)) + float(glove_stats.get("mobility_pct",0.0)) + float(outfit_stats.get("mobility_pct",0.0)) + float(vest_stats.get("mobility_pct",0.0))
    mobility_bonus -= float(mask_stats.get("tradeoff_mobility_pct",0.0)) + float(glove_stats.get("tradeoff_mobility_pct",0.0)) + float(outfit_stats.get("tradeoff_mobility_pct",0.0)) + float(vest_stats.get("tradeoff_mobility_pct",0.0))
    equipment_mobility_bonus = clampf(mobility_bonus/100.0,-0.1,0.2)
    set_meta("equipment_accuracy_bonus",aim_bonus)
    max_health = 100.0 * (1.0 + clampf(hp_bonus/100.0,0.0,0.5))
    health = minf(health,max_health)

func apply_server_damage(health_damage: float, armor_damage: float = 0.0) -> void:
    if is_eliminated:
        return
    armor = maxf(0.0,armor-maxf(0.0,armor_damage))
    health = maxf(0.0,health-maxf(0.0,health_damage))
    out_of_combat = 0.0
    if health <= 0.0:
        is_eliminated = true
        eliminated.emit(self)
