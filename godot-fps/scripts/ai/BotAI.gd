extends CharacterBody3D
class_name BlackTideBot
const Customizer=preload("res://scripts/player/CharacterCustomizer.gd")
const CombatMath = preload("res://scripts/core/CombatMath.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")

signal eliminated(bot: Node3D)

@export var patrol_radius = 18.0
@export var health = 100.0
var armor_durability: float = 80.0
@export var fire_interval = 1.15
var target: Node3D
var agent: NavigationAgent3D
var fire_clock = 0.0
var patrol_clock = 0.0
var alive = true
var rng = RandomNumberGenerator.new()
var melee_weapon_model: Node3D
var tactical_grenade_clock := 7.0
var frag_grenades_left := 1
var smoke_grenades_left := 1

func _ready() -> void:
    rng.randomize()
    set_meta("armor_mitigation",0.15)
    var capsule = CapsuleShape3D.new()
    capsule.radius = 0.38
    capsule.height = 1.8
    var collision = CollisionShape3D.new()
    collision.shape = capsule
    collision.position.y = 0.9
    add_child(collision)
    var visual = CapsuleMesh.new()
    visual.radius = 0.38
    visual.height = 1.8
    var mesh = MeshInstance3D.new()
    mesh.mesh = visual
    var mat = StandardMaterial3D.new()
    mat.albedo_color = Color(0.22, 0.29, 0.23)
    mesh.material_override = mat
    mesh.position.y = 0.9
    mesh.visible = false
    add_child(mesh)
    var operator_model=Customizer.new()
    operator_model.name="BotOperator"
    add_child(operator_model)
    agent = NavigationAgent3D.new()
    agent.path_desired_distance = 1.2
    agent.target_desired_distance = 1.5
    add_child(agent)
    add_to_group("black_tide_bots")
    target = get_node_or_null("/root/BlackTide/Player")
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight":
        set_knife_mode(true)

func _physics_process(delta: float) -> void:
    if not alive:
        return
    patrol_clock -= delta
    fire_clock -= delta
    _try_tactical_grenade(delta)
    if _process_extraction_objective(delta):
        return
    if _process_demolition_objective(delta):
        return
    if _process_capture_objective(delta):
        return
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    var knife_mode := is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight"
    if is_instance_valid(target):
        var distance = global_position.distance_to(target.global_position)
        if knife_mode and distance < 30.0:
            var pursuit_direction := target.global_position - global_position
            pursuit_direction.y = 0.0
            _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
            if distance <= 2.2:
                velocity.x = move_toward(velocity.x, 0.0, 18.0 * delta)
                velocity.z = move_toward(velocity.z, 0.0, 18.0 * delta)
                if fire_clock <= 0.0:
                    _knife_attack()
            else:
                velocity.x = pursuit_direction.normalized().x * 3.2 * 1.12
                velocity.z = pursuit_direction.normalized().z * 3.2 * 1.12
        elif distance < 30.0:
            if distance > 10.0 and patrol_clock <= 0.0:
                _choose_cover_or_flank()
            elif distance <= 10.0:
                velocity.x = move_toward(velocity.x, 0.0, 12.0 * delta)
                velocity.z = move_toward(velocity.z, 0.0, 12.0 * delta)
                _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
                if fire_clock <= 0.0:
                    _shoot()
        elif patrol_clock <= 0.0:
            _patrol()
    if not is_on_floor():
        velocity.y -= 18.0 * delta
    var next = agent.get_next_path_position()
    var navigation_finished := agent.is_navigation_finished() or agent.is_target_reached()
    var movement_multiplier := 1.12 if knife_mode else 1.0
    if Time.get_ticks_msec() < int(get_meta("cryo_slow_until",0)):
        movement_multiplier = float(get_meta("movement_speed_multiplier",0.65))
    if navigation_finished:
        if is_instance_valid(target):
            var pursuit := target.global_position - global_position
            pursuit.y = 0.0
            if pursuit.length() > 10.0 and pursuit.length() < 30.0:
                var direct_direction := pursuit.normalized()
                velocity.x = direct_direction.x * 3.2 * movement_multiplier
                velocity.z = direct_direction.z * 3.2 * movement_multiplier
                _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
            else:
                velocity.x = move_toward(velocity.x, 0.0, 10.0 * delta)
                velocity.z = move_toward(velocity.z, 0.0, 10.0 * delta)
        else:
            velocity.x = move_toward(velocity.x, 0.0, 10.0 * delta)
            velocity.z = move_toward(velocity.z, 0.0, 10.0 * delta)
    else:
        var direction = global_position.direction_to(next)
        velocity.x = direction.x * 3.2 * movement_multiplier
        velocity.z = direction.z * 3.2 * movement_multiplier
        _face_toward(Vector3(next.x, global_position.y, next.z))
    move_and_slide()

func _process_capture_objective(delta: float) -> bool:
    var match_manager := get_node_or_null("/root/BlackTide/GameManager")
    if not is_instance_valid(match_manager) or str(match_manager.get("mode")) != "capture" or bool(match_manager.get("match_resolved")):
        return false
    var network_manager := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(network_manager) and bool(network_manager.get("connected")) and bool(network_manager.get("joined")) and not str(network_manager.get("match_uuid")).is_empty():
        return false
    var point_position := Vector3(0, 0, -12)
    var distance := global_position.distance_to(point_position)
    if distance > 7.0:
        agent.target_position = point_position
        var next_position := agent.get_next_path_position()
        var direction := global_position.direction_to(next_position) if not agent.is_navigation_finished() else global_position.direction_to(point_position)
        direction.y = 0.0
        velocity.x = direction.x * 3.2
        velocity.z = direction.z * 3.2
        _face_toward(Vector3(point_position.x, global_position.y, point_position.z))
    else:
        velocity.x = move_toward(velocity.x, 0.0, 12.0 * delta)
        velocity.z = move_toward(velocity.z, 0.0, 12.0 * delta)
        if is_instance_valid(target) and global_position.distance_to(target.global_position) <= 12.0 and fire_clock <= 0.0:
            _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
            _shoot()
    if not is_on_floor():
        velocity.y -= 18.0 * delta
    move_and_slide()
    return true

func _process_demolition_objective(delta: float) -> bool:
    var match_manager := get_node_or_null("/root/BlackTide/GameManager")
    if not is_instance_valid(match_manager) or str(match_manager.get("mode")) != "demolition" or bool(match_manager.get("match_resolved")) or str(match_manager.get("bomb_state")) == "round_over":
        return false
    var network_manager := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(network_manager) and bool(network_manager.get("connected")) and bool(network_manager.get("joined")) and not str(network_manager.get("match_uuid")).is_empty():
        return false
    var site := str(match_manager.get("bomb_site"))
    var site_position := Vector3(-32, 0, -16) if site == "A" else Vector3(32, 0, -16)
    agent.target_position = site_position
    var distance := global_position.distance_to(site_position)
    var bomb_state := str(match_manager.get("bomb_state"))
    var bot_role := str(get_meta("bot_role", "attacker"))
    if distance <= 6.0:
        if bomb_state == "idle" and bot_role == "attacker":
            match_manager.call("begin_bot_plant", site)
        elif bomb_state == "planted" and bot_role == "defender":
            match_manager.call("begin_bot_defuse", site)
        else:
            velocity.x = move_toward(velocity.x, 0.0, 14.0 * delta)
            velocity.z = move_toward(velocity.z, 0.0, 14.0 * delta)
            if is_instance_valid(target) and global_position.distance_to(target.global_position) <= 12.0 and fire_clock <= 0.0:
                _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
                _shoot()
    else:
        var direction := global_position.direction_to(agent.get_next_path_position())
        if agent.is_navigation_finished():
            direction = global_position.direction_to(site_position)
        direction.y = 0.0
        velocity.x = direction.x * 3.0
        velocity.z = direction.z * 3.0
        _face_toward(Vector3(site_position.x, global_position.y, site_position.z))
    if not is_on_floor():
        velocity.y -= 18.0 * delta
    move_and_slide()
    return true

func _patrol() -> void:
    var offset = Vector3(rng.randf_range(-patrol_radius, patrol_radius), 0, rng.randf_range(-patrol_radius, patrol_radius))
    agent.target_position = global_position + offset
    patrol_clock = rng.randf_range(3.0, 6.0)

func _choose_cover_or_flank() -> void:
    if not is_instance_valid(target):
        _patrol()
        return
    var space := get_world_3d().direct_space_state
    var best_cover := Vector3.ZERO
    var best_score := INF
    var away := global_position - target.global_position
    away.y = 0.0
    away = away.normalized()
    for index in range(12):
        var angle := TAU * float(index) / 12.0
        var candidate := global_position + Vector3(cos(angle), 0.0, sin(angle)) * 5.5
        var query := PhysicsRayQueryParameters3D.create(
            target.global_position + Vector3.UP * 1.25,
            candidate + Vector3.UP * 1.3
        )
        query.exclude = [self, target]
        var obstruction := space.intersect_ray(query)
        if obstruction.is_empty():
            continue
        var score := candidate.distance_to(global_position) + candidate.distance_to(target.global_position) * 0.08
        if score < best_score:
            best_score = score
            best_cover = candidate
    if best_score < INF:
        agent.target_position = best_cover
    else:
        var side := -1.0 if rng.randf() < 0.5 else 1.0
        var flank := away.rotated(Vector3.UP, deg_to_rad(rng.randf_range(45.0, 90.0)) * side)
        agent.target_position = target.global_position + flank * 8.0
    patrol_clock = rng.randf_range(2.0, 3.5)

func _process_extraction_objective(delta: float) -> bool:
    var manager := get_node_or_null("/root/BlackTide/GameManager")
    if not is_instance_valid(manager) or str(manager.get("mode")) != "shlyuz_extraction" or bool(manager.get("match_resolved")):
        return false
    var network := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(network) and bool(network.get("connected")) and bool(network.get("joined")) and not str(network.get("match_uuid")).is_empty():
        return false
    var nearest_loot: Node3D
    var nearest_distance := INF
    for loot in get_tree().get_nodes_in_group("extraction_loot"):
        if loot is Node3D and is_instance_valid(loot):
            var distance := global_position.distance_to(loot.global_position)
            if distance < nearest_distance:
                nearest_distance = distance
                nearest_loot = loot
    var destination: Vector3 = manager.get("extraction_zone_position")
    if is_instance_valid(nearest_loot) and nearest_distance > 1.8:
        destination = nearest_loot.global_position
    agent.target_position = destination
    var next := agent.get_next_path_position()
    var direction := global_position.direction_to(next) if not agent.is_navigation_finished() else global_position.direction_to(destination)
    direction.y = 0.0
    velocity.x = direction.x * 3.0
    velocity.z = direction.z * 3.0
    if is_instance_valid(target) and global_position.distance_to(target.global_position) < 14.0 and fire_clock <= 0.0:
        _face_toward(Vector3(target.global_position.x, global_position.y, target.global_position.z))
        _shoot()
    if not is_on_floor():
        velocity.y -= 18.0 * delta
    move_and_slide()
    return true

func set_knife_mode(enabled: bool) -> void:
    if enabled:
        if is_instance_valid(melee_weapon_model):
            return
        melee_weapon_model = WeaponBuilder.build({"id":"BT-BL01","category":"blade"},0)
        melee_weapon_model.name = "IssuedKnife_BT_BL01"
        melee_weapon_model.scale = Vector3.ONE * 0.42
        melee_weapon_model.position = Vector3(0.34,1.05,-0.28)
        add_child(melee_weapon_model)
    elif is_instance_valid(melee_weapon_model):
        melee_weapon_model.queue_free()
        melee_weapon_model = null

func _knife_attack() -> void:
    fire_clock = 0.8
    if is_instance_valid(target) and target.has_method("apply_damage") and global_position.distance_to(target.global_position) <= 2.5:
        target.call("apply_damage", 28.0)

func _face_toward(point: Vector3) -> void:
    if not is_inside_tree():
        return
    var flat_target := Vector3(point.x, global_position.y, point.z)
    if flat_target.distance_squared_to(global_position) > 0.0001:
        look_at(flat_target, Vector3.UP)

func _try_tactical_grenade(delta: float) -> void:
    tactical_grenade_clock -= delta
    if tactical_grenade_clock > 0.0 or not is_instance_valid(target):
        return
    var distance := global_position.distance_to(target.global_position)
    if distance < 5.0 or distance > 22.0:
        tactical_grenade_clock = 2.0
        return
    var arsenal := get_node_or_null("/root/BlackTide/GrenadeArsenal")
    if not is_instance_valid(arsenal) or not arsenal.has_method("throw_item"):
        tactical_grenade_clock = 4.0
        return
    var grenade_kind := ""
    if smoke_grenades_left > 0 and distance >= 12.0 and not _is_smoke_obscured(global_position + Vector3.UP, target.global_position + Vector3.UP):
        grenade_kind = "M18 White"
        smoke_grenades_left -= 1
    elif frag_grenades_left > 0 and distance <= 17.0:
        grenade_kind = "M67-T"
        frag_grenades_left -= 1
    if grenade_kind.is_empty():
        tactical_grenade_clock = 5.0
        return
    var launch_origin := global_position + Vector3.UP * 1.25
    var launch_direction := target.global_position - launch_origin
    launch_direction.y = clampf(launch_direction.length() * 0.12, 1.2, 3.2)
    arsenal.call("throw_item", grenade_kind, launch_origin, launch_direction.normalized(), 11.5)
    tactical_grenade_clock = rng.randf_range(14.0, 20.0)

func _is_smoke_obscured(origin: Vector3, destination: Vector3) -> bool:
    var segment: Vector3 = destination - origin
    var length_sq: float = segment.length_squared()
    if length_sq <= 0.0001:
        return false
    for cloud in get_tree().get_nodes_in_group("vision_smoke"):
        if not is_instance_valid(cloud) or not (cloud is Node3D):
            continue
        var center: Vector3 = (cloud as Node3D).global_position
        var t: float = clampf((center - origin).dot(segment) / length_sq, 0.0, 1.0)
        var closest: Vector3 = origin + segment * t
        var radius: float = float(cloud.get_meta("effect_radius", 5.0))
        if closest.distance_to(center) <= radius:
            return true
    return false

func _shoot() -> void:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight":
        _knife_attack()
        return
    fire_clock = fire_interval
    if Time.get_ticks_msec() < int(get_meta("flash_blind_until",0)):
        return
    if not is_instance_valid(target):
        return
    var origin = global_position + Vector3.UP * 1.45
    var end = target.global_position + Vector3.UP
    if _is_smoke_obscured(origin, end):
        return
    var query = PhysicsRayQueryParameters3D.create(origin, end)
    var hit = get_world_3d().direct_space_state.intersect_ray(query)
    if hit and hit.collider == target:
        target.call("apply_damage", 8.0)
    var flash = OmniLight3D.new()
    flash.light_color = Color(1.0, 0.55, 0.18)
    flash.light_energy = 2.5
    flash.omni_range = 4.0
    flash.position = Vector3(0, 1.5, -0.45)
    add_child(flash)
    get_tree().create_timer(0.06).timeout.connect(flash.queue_free)

func apply_damage(amount: float) -> void:
    if not alive:
        return
    if is_instance_valid(target):
        _choose_cover_or_flank()
    var split: Dictionary = CombatMath.split_armor_damage(amount,armor_durability)
    armor_durability = float(split["armor_remaining"])
    health -= float(split["health_damage"])
    if health <= 0.0:
        _ragdoll()

func _ragdoll() -> void:
    alive = false
    eliminated.emit(self)
    var impulse = Vector3(rng.randf_range(-2.0, 2.0), 4.5, rng.randf_range(-2.0, 2.0))
    for index in range(5):
        var body = RigidBody3D.new()
        var shape = BoxShape3D.new()
        shape.size = Vector3(0.24, 0.42, 0.22)
        var collision = CollisionShape3D.new()
        collision.shape = shape
        body.add_child(collision)
        var mesh = MeshInstance3D.new()
        var box = BoxMesh.new()
        box.size = shape.size
        mesh.mesh = box
        body.add_child(mesh)
        body.position = global_position + Vector3(rng.randf_range(-0.25, 0.25), 0.35 + index * 0.22, 0)
        get_parent().add_child(body)
        body.apply_impulse(impulse * rng.randf_range(0.5, 1.2))
    queue_free()
