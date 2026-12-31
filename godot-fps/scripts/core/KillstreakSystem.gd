extends Node3D
const ItemProgression = preload("res://scripts/equipment/ItemProgression.gd")
class_name BlackTideKillstreakSystem
signal streak_changed(kills: int, available: Array[String])
signal streak_activated(kind: String, message: String)
signal tactical_scan(enemy_positions: Array[Vector3])
signal apogee_round_win
const DEFINITIONS: Array[Dictionary] = [
    {"id":"uav","name":"ТАКТИЧЕСКИЙ БПЛА","kills":3,"duration":20.0},
    {"id":"care_package","name":"СБРОС ГРУЗА","kills":4,"duration":0.0},
    {"id":"counter_uav","name":"КОНТР-БПЛА / РЭБ","kills":5,"duration":20.0},
    {"id":"sentry","name":"ТУРЕЛЬ «СТРАЖ»","kills":6,"duration":0.0},
    {"id":"fpv","name":"FPV-КАМИКАДЗЕ","kills":7,"duration":0.0},
    {"id":"mortar","name":"МИНОМЁТНЫЙ ЗАЛП","kills":8,"duration":0.0},
    {"id":"cerberus","name":"РОБОТ «ЦЕРБЕР»","kills":9,"duration":25.0},
    {"id":"shark","name":"ВЕРТОЛЁТ «АКУЛА»","kills":10,"duration":35.0},
    {"id":"juggernaut","name":"ЭКЗОКОСТЮМ «ДЖАГГЕРНАУТ»","kills":12,"duration":45.0},
    {"id":"apogee","name":"УДАР «АПОГЕЙ»","kills":15,"duration":0.0}
]
var kills: int = 0
var used: Dictionary = {}
var selected_streaks: Array[String] = ["uav","sentry","mortar"]
var active_timers: Dictionary = {}
var rng := RandomNumberGenerator.new()
var bonus_unlocks: Dictionary = {}
var uav_node: Node3D
var owner_player: Node3D
var uav_clock: float = 0.0
var upgrade_manager: Node
var active_streak_profile: Dictionary = {}
var streak_damage_multiplier := 1.0
var streak_duration_multiplier := 1.0

func _ready() -> void:
    rng.randomize()
    upgrade_manager = get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    set_process(true)

func _process(delta: float) -> void:
    if active_timers.has("uav"):
        uav_clock += delta
        if uav_clock >= 2.0:
            uav_clock = 0.0
            _scan_enemies()
    for key in active_timers.keys():
        active_timers[key] = maxf(0.0, float(active_timers[key]) - delta)
        if float(active_timers[key]) <= 0.0:
            active_timers.erase(key)
            if key == "uav":
                if is_instance_valid(uav_node): uav_node.queue_free()
                uav_node = null
                streak_activated.emit("uav","БПЛА: разведка завершена")
            elif key == "counter_uav":
                _set_enemy_jamming(false)

func register_kill() -> void:
    kills += 1
    streak_changed.emit(kills, get_available())

func get_available() -> Array[String]:
    var result: Array[String] = []
    for entry in DEFINITIONS:
        var kind: String = str(entry["id"])
        if (kills >= int(entry["kills"]) or bonus_unlocks.has(kind)) and not used.has(kind):
            result.append(kind)
    return result

func set_loadout(first: String, second: String, third: String) -> bool:
    var requested: Array[String] = [first,second,third]
    var unique: Dictionary = {}
    for kind in requested:
        if kind != "" and _definition(kind).is_empty():
            return false
        if kind != "" and unique.has(kind):
            return false
        if kind != "":
            unique[kind] = true
    if requested.size() != 3:
        return false
    selected_streaks = requested
    return true

func activate_selected(slot: int, operator: Node3D) -> bool:
    if slot < 0 or slot >= selected_streaks.size():
        return false
    return activate(selected_streaks[slot], operator)

func activate(kind: String, operator: Node3D) -> bool:
    var definition: Dictionary = _definition(kind)
    if definition.is_empty() or (kills < int(definition["kills"]) and not bonus_unlocks.has(kind)) or used.has(kind):
        return false
    owner_player = operator
    active_streak_profile = get_streak_profile(kind)
    var streak_stats: Dictionary = active_streak_profile.get("stats",{})
    streak_damage_multiplier = 1.0 + clampf(float(streak_stats.get("damage_pct",0.0))/100.0,0.0,0.5)
    streak_duration_multiplier = 1.0 + clampf(float(streak_stats.get("duration_pct",0.0))/100.0,0.0,0.25)
    _play_streak_audio(kind)
    used[kind] = true
    bonus_unlocks.erase(kind)
    match kind:
        "uav": _activate_uav()
        "care_package": _activate_care_package()
        "counter_uav": _activate_counter_uav()
        "sentry": _activate_sentry()
        "fpv": _activate_fpv()
        "mortar": _activate_mortar()
        "cerberus": _activate_cerberus()
        "shark": _activate_shark()
        "juggernaut": _activate_juggernaut()
        "apogee": _activate_apogee()
    return true

func _definition(kind: String) -> Dictionary:
    for entry in DEFINITIONS:
        if str(entry["id"]) == kind:
            return entry
    return {}

func _root() -> Node3D:
    return get_node_or_null("/root/BlackTide") as Node3D

func _bots() -> Array[Node3D]:
    var result: Array[Node3D] = []
    var root: Node = _root()
    if root == null:
        return result
    for child in root.get_children():
        if child is BlackTideBot and bool(child.get("alive")):
            result.append(child as Node3D)
    return result

func _effect_node(parent: Node3D, at: Vector3, color: Color, scale: float = 1.0) -> Node3D:
    var root := Node3D.new()
    root.position = at
    var shell := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = 0.32 * scale
    mesh.height = 0.64 * scale
    shell.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.emission_enabled = true
    material.emission = color
    material.roughness = 0.4
    shell.material_override = material
    root.add_child(shell)
    var particles := GPUParticles3D.new()
    particles.amount = 36
    particles.lifetime = 1.2
    particles.explosiveness = 0.82
    var process_material := ParticleProcessMaterial.new()
    process_material.direction = Vector3.UP
    process_material.spread = 180.0
    process_material.initial_velocity_min = 1.0
    process_material.initial_velocity_max = 4.0
    process_material.gravity = Vector3(0,-2.5,0)
    process_material.scale_min = 0.025
    process_material.scale_max = 0.08
    particles.process_material = process_material
    particles.emitting = true
    root.add_child(particles)
    parent.add_child(root)
    return root

func _scan_enemies() -> void:
    var positions: Array[Vector3] = []
    for bot in _bots():
        positions.append(bot.global_position)
        bot.set_meta("uav_spotted", true)
        bot.set_meta("uav_spotted_until", Time.get_ticks_msec() + 2000)
    tactical_scan.emit(positions)

func _activate_uav() -> void:
    var root := _root()
    if root == null: return
    var drone := Node3D.new()
    uav_node = drone
    drone.name = "UAV_Recon"
    var body := MeshInstance3D.new()
    var mesh := BoxMesh.new()
    mesh.size = Vector3(1.0,0.18,0.72)
    body.mesh = mesh
    body.material_override = _mat(Color(0.12,0.18,0.2),0.72)
    drone.add_child(body)
    for x in [-0.75,0.75]:
        for z in [-0.48,0.48]:
            var rotor := MeshInstance3D.new()
            var rotor_mesh := CylinderMesh.new()
            rotor_mesh.top_radius = 0.2
            rotor_mesh.bottom_radius = 0.2
            rotor_mesh.height = 0.035
            rotor.mesh = rotor_mesh
            rotor.position = Vector3(x,0.1,z)
            drone.add_child(rotor)
    drone.position = owner_player.global_position + Vector3(0,18,0)
    root.add_child(drone)
    active_timers["uav"] = 20.0*streak_duration_multiplier
    uav_clock = 2.0
    _effect_node(root,drone.position,Color(0.1,0.8,1.0),0.55)
    streak_activated.emit("uav","БПЛА активен: сканирование каждые 2 секунды, 20 секунд")

func _activate_care_package() -> void:
    var root := _root()
    if root == null: return
    var drop := Node3D.new()
    drop.name = "CarePackage"
    var crate := MeshInstance3D.new()
    var box := BoxMesh.new()
    box.size = Vector3(1.3,1.0,1.3)
    crate.mesh = box
    crate.material_override = _mat(Color(0.18,0.24,0.2),0.65)
    drop.add_child(crate)
    drop.position = owner_player.global_position + Vector3(5,22,-4)
    root.add_child(drop)
    var tween := create_tween()
    tween.tween_property(drop,"position:y",0.9,3.0).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
    var reward_ids: Array[String] = ["fpv","mortar","cerberus","shark","juggernaut","apogee"]
    var reward: String = reward_ids[rng.randi_range(0,reward_ids.size()-1)]
    bonus_unlocks[reward] = true
    var beacon := _effect_node(root,owner_player.global_position + Vector3(5,1,-4),Color(1.0,0.24,0.08),0.8)
    beacon.name = "CarePackageSmokeBeacon"
    streak_activated.emit("care_package","Груз доставлен. Контейнер содержит: " + str(_definition(reward).get("name",reward)))

func _activate_counter_uav() -> void:
    active_timers["counter_uav"] = 20.0*streak_duration_multiplier
    _set_enemy_jamming(true)
    var root := _root()
    if root:
        _effect_node(root,owner_player.global_position + Vector3.UP*3,Color(0.35,0.15,0.85),1.3)
    streak_activated.emit("counter_uav","РЭБ подавляет радар противника 20 секунд")

func _set_enemy_jamming(enabled: bool) -> void:
    for bot in _bots():
        bot.set_meta("radar_jammed",enabled)

func _activate_sentry() -> void:
    var root := _root()
    if root == null: return
    var turret := Node3D.new()
    turret.name = "SentryTurret"
    turret.position = owner_player.global_position + owner_player.global_transform.basis.x*2.0
    var base := MeshInstance3D.new()
    var base_mesh := CylinderMesh.new()
    base_mesh.top_radius = 0.42
    base_mesh.bottom_radius = 0.55
    base_mesh.height = 0.55
    base.mesh = base_mesh
    base.position.y = 0.28
    base.material_override = _mat(Color(0.13,0.18,0.17),0.72)
    turret.add_child(base)
    var head := Node3D.new()
    head.position.y = 0.7
    turret.add_child(head)
    var gun := MeshInstance3D.new()
    var gun_mesh := BoxMesh.new()
    gun_mesh.size = Vector3(0.18,0.18,1.1)
    gun.mesh = gun_mesh
    gun.position.z = -0.5
    gun.material_override = _mat(Color(0.08,0.1,0.11),0.8)
    head.add_child(gun)
    var legs := MeshInstance3D.new()
    var leg_mesh := CylinderMesh.new()
    leg_mesh.top_radius = 0.035
    leg_mesh.bottom_radius = 0.055
    leg_mesh.height = 1.0
    legs.mesh = leg_mesh
    legs.position = Vector3(0,-0.3,0)
    turret.add_child(legs)
    root.add_child(turret)
    var ammo := {"count":150}
    _run_turret(turret,head,ammo)

func _run_turret(turret: Node3D, head: Node3D, ammo: Dictionary) -> void:
    var duration := 35.0*streak_duration_multiplier
    while duration > 0.0 and ammo.count > 0 and is_instance_valid(turret):
        var target: Node3D = _nearest_bot(turret.global_position,35.0)
        if target:
            head.look_at(target.global_position + Vector3.UP,Vector3.UP)
            _apply_streak_damage(target,18.0)
            ammo.count = int(ammo.count)-1
            _effect_node(turret,head.global_position + Vector3(0,0,-0.7),Color(1.0,0.55,0.15),0.15)
        await get_tree().create_timer(0.24).timeout
        duration -= 0.24
    if is_instance_valid(turret):
        turret.queue_free()

func _activate_fpv() -> void:
    var root := _root()
    if root == null: return
    var drone := Node3D.new()
    drone.name = "FPVStrikeDrone"
    var shell := MeshInstance3D.new()
    var body := BoxMesh.new()
    body.size = Vector3(0.55,0.18,0.55)
    shell.mesh = body
    shell.material_override = _mat(Color(0.06,0.1,0.11),0.65)
    drone.add_child(shell)
    drone.position = owner_player.global_position + owner_player.global_transform.basis.z*-8.0 + Vector3.UP*3
    root.add_child(drone)
    _effect_node(root,drone.position,Color(0.25,0.9,0.35),0.4)
    await get_tree().create_timer(2.0).timeout
    _damage_radius(drone.global_position,18.0,120.0)
    if is_instance_valid(drone): drone.queue_free()
    streak_activated.emit("fpv","FPV-дрон поразил цель")

func _activate_mortar() -> void:
    var root := _root()
    if root == null: return
    var center := owner_player.global_position + -owner_player.global_transform.basis.z*24.0
    for index in range(6):
        var offset := Vector3(rng.randf_range(-7,7),0,rng.randf_range(-7,7))
        var point := center + offset
        await get_tree().create_timer(0.42).timeout
        _effect_node(root,point+Vector3.UP*0.8,Color(1.0,0.35,0.08),1.1)
        _damage_radius(point,8.0,75.0)
    streak_activated.emit("mortar","Шесть ударов по сектору завершены")

func _activate_cerberus() -> void:
    var root := _root()
    if root == null: return
    var robot := Node3D.new()
    robot.name = "CerberusCombatRobot"
    var chassis := MeshInstance3D.new()
    var body := BoxMesh.new()
    body.size = Vector3(0.9,0.35,1.1)
    chassis.mesh = body
    chassis.material_override = _mat(Color(0.12,0.17,0.16),0.8)
    robot.add_child(chassis)
    for x in [-0.42,0.42]:
        for z in [-0.42,0.42]:
            var leg := MeshInstance3D.new()
            var leg_mesh := CylinderMesh.new()
            leg_mesh.top_radius = 0.055
            leg_mesh.bottom_radius = 0.075
            leg_mesh.height = 0.75
            leg.mesh = leg_mesh
            leg.position = Vector3(x,-0.45,z)
            robot.add_child(leg)
    robot.position = owner_player.global_position + Vector3(2,1,1)
    root.add_child(robot)
    _effect_node(root,robot.global_position,Color(0.25,0.85,0.4),0.45)
    _run_cerberus(robot)

func _run_cerberus(robot: Node3D) -> void:
    var remaining := 25.0*streak_duration_multiplier
    while remaining > 0.0 and is_instance_valid(robot):
        var target: Node3D = _nearest_bot(robot.global_position,30.0)
        if target:
            robot.look_at(target.global_position,Vector3.UP)
            _apply_streak_damage(target,20.0)
        await get_tree().create_timer(1.0).timeout
        remaining -= 1.0
    if is_instance_valid(robot): robot.queue_free()

func _activate_shark() -> void:
    var root := _root()
    if root == null: return
    var helicopter := Node3D.new()
    helicopter.name = "SharkSupportHelicopter"
    var fuselage := MeshInstance3D.new()
    var hull := BoxMesh.new()
    hull.size = Vector3(1.7,0.85,3.6)
    fuselage.mesh = hull
    fuselage.material_override = _mat(Color(0.14,0.2,0.17),0.7)
    helicopter.add_child(fuselage)
    var rotor := MeshInstance3D.new()
    var blade := BoxMesh.new()
    blade.size = Vector3(5.5,0.06,0.18)
    rotor.mesh = blade
    rotor.position.y = 0.65
    helicopter.add_child(rotor)
    helicopter.position = owner_player.global_position + Vector3(0,18,-8)
    root.add_child(helicopter)
    _effect_node(root,helicopter.global_position,Color(0.55,0.68,0.7),0.55)
    _run_shark(helicopter,rotor)

func _run_shark(helicopter: Node3D, rotor: Node3D) -> void:
    var remaining := 35.0*streak_duration_multiplier
    var angle := 0.0
    while remaining > 0.0 and is_instance_valid(helicopter):
        angle += 0.22
        helicopter.position = owner_player.global_position + Vector3(cos(angle)*24.0,18.0,sin(angle)*24.0)
        helicopter.look_at(owner_player.global_position,Vector3.UP)
        rotor.rotate_y(1.8)
        var target: Node3D = _nearest_bot(helicopter.global_position,55.0)
        if target:
            _apply_streak_damage(target,12.0)
        await get_tree().create_timer(1.0).timeout
        remaining -= 1.0
    if is_instance_valid(helicopter): helicopter.queue_free()

func _activate_juggernaut() -> void:
    if not is_instance_valid(owner_player): return
    owner_player.set("health",500.0)
    owner_player.set("armor",300.0)
    owner_player.set("max_health",500.0)
    owner_player.set("max_armor",300.0)
    var exosuit := Node3D.new()
    exosuit.name = "JuggernautExosuitArmor"
    var armor_material := _mat(Color(0.08,0.12,0.13),0.82)
    for side in [-1.0,1.0]:
        var shoulder := MeshInstance3D.new()
        var plate := BoxMesh.new()
        plate.size = Vector3(0.36,0.28,0.42)
        shoulder.mesh = plate
        shoulder.material_override = armor_material
        shoulder.position = Vector3(side*0.52,1.48,0.0)
        exosuit.add_child(shoulder)
    var chest := MeshInstance3D.new()
    var chest_plate := BoxMesh.new()
    chest_plate.size = Vector3(0.72,0.62,0.28)
    chest.mesh = chest_plate
    chest.material_override = armor_material
    chest.position = Vector3(0,1.18,-0.18)
    exosuit.add_child(chest)
    owner_player.add_child(exosuit)
    _effect_node(_root(),owner_player.global_position+Vector3.UP*1.2,Color(0.35,0.75,0.9),0.65)
    var weapon: Node = owner_player.get_node_or_null("Head/Camera3D/WeaponSystem")
    if weapon and weapon.has_method("enable_minigun"):
        weapon.call("enable_minigun",45.0*streak_duration_multiplier)
    await get_tree().create_timer(45.0*streak_duration_multiplier).timeout
    if is_instance_valid(exosuit): exosuit.queue_free()
    streak_activated.emit("juggernaut","Джаггернаут: 500 HP / 300 брони, миниган активен 45 секунд")

func _activate_apogee() -> void:
    var root := _root()
    if root == null: return
    _effect_node(root,owner_player.global_position+Vector3.UP*8,Color(1.0,0.95,0.75),3.0)
    for bot in _bots():
        bot.call("apply_damage",100000.0)
    apogee_round_win.emit()
    var manager := root.get_node_or_null("GameManager")
    if manager and manager.has_method("_finish_round"):
        manager.call("_finish_round","blue")
    streak_activated.emit("apogee","АПОГЕЙ: сектор очищен, раунд выигран")

func _apply_streak_damage(target: Node3D, base_damage: float) -> void:
    if not is_instance_valid(target) or not target.has_method("apply_damage"):
        return
    target.call("apply_damage",base_damage*streak_damage_multiplier)
    var effects := get_node_or_null("/root/BlackTide/ItemEffectRuntime")
    if effects and not active_streak_profile.is_empty():
        effects.call("try_apply",target,active_streak_profile)

func _damage_radius(center: Vector3, radius: float, damage: float) -> void:
    for bot in _bots():
        if bot.global_position.distance_to(center) <= radius:
            _apply_streak_damage(bot,damage)
            var effects := get_node_or_null("/root/BlackTide/ItemEffectRuntime")
            if effects and not active_streak_profile.is_empty():
                effects.call("try_apply",bot,active_streak_profile)

func _nearest_bot(center: Vector3, radius: float) -> Node3D:
    var selected: Node3D
    var best: float = radius
    for bot in _bots():
        var distance: float = bot.global_position.distance_to(center)
        if distance < best:
            best = distance
            selected = bot
    return selected

func _mat(color: Color, metal: float) -> StandardMaterial3D:
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = metal
    material.roughness = 0.42
    return material

func _play_streak_audio(kind: String) -> void:
    var root := _root()
    if root == null:
        return
    var audio := root.get_node_or_null("AudioManager")
    if audio and audio.has_method("play_ui_tone"):
        var frequencies: Dictionary = {"uav":620.0,"care_package":330.0,"counter_uav":180.0,"sentry":760.0,"fpv":920.0,"mortar":110.0,"cerberus":260.0,"shark":145.0,"juggernaut":480.0,"apogee":70.0}
        audio.call("play_ui_tone",float(frequencies.get(kind,760.0)),0.32)

func get_streak_profile(kind: String) -> Dictionary:
    if is_instance_valid(upgrade_manager):
        return upgrade_manager.call("get_profile",kind,"killstreak")
    return ItemProgression.profile(kind,"killstreak",1)

func upgrade_streak(kind: String) -> Dictionary:
    if not is_instance_valid(upgrade_manager):
        upgrade_manager = get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    if not is_instance_valid(upgrade_manager):
        return {"ok":false,"reason":"upgrade_manager_unavailable"}
    return upgrade_manager.call("upgrade",kind,"killstreak")
