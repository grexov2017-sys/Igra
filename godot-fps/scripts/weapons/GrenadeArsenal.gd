extends Node3D
class_name BlackTideGrenadeArsenal
const ItemProgression = preload("res://scripts/equipment/ItemProgression.gd")
signal detonation(kind: String, position: Vector3)
const TYPES := ["M67-T","V40","Flashbang","Thermite","Cryo","M18 White","Red Smoke","Blue Smoke","Green Smoke","Yellow Smoke","Tear Gas","C4","Claymore"]
var planted_charges: Array[Node3D] = []
var active_projectiles: Array[Node3D] = []
var upgrade_manager: Node
var effect_runtime: Node
var smoke_clouds: Array[Area3D] = []

func _ready() -> void:
    upgrade_manager = get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    effect_runtime = get_node_or_null("/root/BlackTide/ItemEffectRuntime")
func _unhandled_input(event: InputEvent) -> void:
    if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_G:
        detonate_c4()

func throw_item(kind: String, origin: Vector3, direction: Vector3, strength: float = 12.0) -> Node3D:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and not bool(match_rules.call("can_use_grenades")):
        return null
    var body := RigidBody3D.new()
    body.name = kind.replace(" ","_")
    body.mass = 0.45
    body.gravity_scale = 1.0
    body.continuous_cd = true
    body.contact_monitor = kind == "C4"
    body.max_contacts_reported = 4
    var mesh := MeshInstance3D.new()
    var sphere := SphereMesh.new()
    sphere.radius = 0.12
    sphere.height = 0.24
    mesh.mesh = sphere
    var mat := StandardMaterial3D.new()
    mat.albedo_color = _color_for(kind)
    mat.metallic = 0.35
    mat.roughness = 0.55
    mesh.material_override = mat
    body.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := SphereShape3D.new()
    shape.radius = 0.12
    collision.shape = shape
    body.add_child(collision)
    get_tree().current_scene.add_child(body)
    body.global_position = origin
    body.linear_velocity = direction.normalized()*strength + Vector3.UP*4.2
    body.set_meta("grenade_kind",kind)
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    var grenade_id := str(multiplayer_node.get("player_id"))+"-"+str(Time.get_ticks_usec()) if multiplayer_node else str(Time.get_ticks_usec())
    body.set_meta("multiplayer_grenade_id",grenade_id)
    if multiplayer_node:
        multiplayer_node.call("publish","grenade",{"stage":"thrown","id":grenade_id,"grenade_type":kind})
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression:
        progression.record_event("grenades")
    var item_id := "grenade_" + kind.to_lower().replace(" ","_").replace("-","_")
    var item_profile: Dictionary = upgrade_manager.get_profile(item_id,"grenade") if is_instance_valid(upgrade_manager) else ItemProgression.profile(item_id,"grenade",1)
    body.set_meta("item_upgrade_profile",item_profile)
    active_projectiles.append(body)
    if kind == "C4":
        body.body_entered.connect(func(other: Node):
            if not is_instance_valid(body) or body.get_meta("c4_attached", false):
                return
            body.freeze = true
            body.linear_velocity = Vector3.ZERO
            body.angular_velocity = Vector3.ZERO
            body.set_meta("c4_attached", true)
            body.set_meta("remote_ready", true)
            if other is Node3D:
                body.set_meta("attached_surface", str(other.name))
            planted_charges.append(body))
        body.set_meta("sticky_charge",true)
    elif kind == "Claymore":
        body.freeze = true
        body.set_meta("tripwire",true)
        planted_charges.append(body)
    else:
        var delay := 1.2 if kind == "V40" else (2.5 if kind == "Flashbang" else 3.0)
        get_tree().create_timer(delay).timeout.connect(func(): _detonate(body,kind))
    return body
func detonate_c4() -> void:
    for charge in planted_charges:
        if is_instance_valid(charge) and str(charge.get_meta("grenade_kind","")) == "C4":
            _detonate(charge,"C4")
    planted_charges.clear()
func trigger_tripwire(at: Vector3) -> void:
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(multiplayer_node) and not str(multiplayer_node.get("match_uuid")).is_empty():
        return
    for charge in planted_charges:
        if is_instance_valid(charge) and charge.get_meta("tripwire",false) and charge.global_position.distance_to(at)<3.0:
            _detonate(charge,"Claymore")
func _detonate(body: Node3D,kind: String) -> void:
    if not is_instance_valid(body): return
    var at := body.global_position
    var item_profile: Dictionary = body.get_meta("item_upgrade_profile",{})
    var item_stats: Dictionary = item_profile.get("stats",{})
    var damage_multiplier := 1.0 + clampf(float(item_stats.get("damage_pct",0.0))/100.0,0.0,0.5)
    var radius_bonus := clampf(float(item_stats.get("status_radius",0.0)),0.0,2.0)
    var duration_multiplier := 1.0 + clampf(float(item_stats.get("duration_pct",0.0))/100.0,0.0,0.3)
    detonation.emit(kind,at)
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if multiplayer_node and kind == "C4":
        multiplayer_node.call("publish","grenade",{"stage":"detonated","id":str(body.get_meta("multiplayer_grenade_id","")),"grenade_type":kind})
    var fx := GPUParticles3D.new()
    fx.amount = 48
    fx.lifetime = 0.7 if kind != "M18 White" else 15.0
    fx.one_shot = kind not in ["M18 White","Red Smoke","Blue Smoke","Green Smoke","Yellow Smoke","Tear Gas","Cryo"]
    var particles := ParticleProcessMaterial.new()
    particles.direction = Vector3.UP
    particles.spread = 180.0
    particles.initial_velocity_min = 1.5
    particles.initial_velocity_max = 7.0
    particles.gravity = Vector3(0,1.2,0)
    particles.color = _color_for(kind)
    fx.process_material = particles
    var sphere := SphereMesh.new()
    sphere.radius = 0.7
    fx.draw_pass_1 = sphere
    get_tree().current_scene.add_child(fx)
    fx.global_position = at
    fx.emitting = true
    var online_session := is_instance_valid(multiplayer_node) and not str(multiplayer_node.get("match_uuid")).is_empty()
    if not online_session and kind in ["M67-T","V40","Thermite","C4","Claymore"]:
        _damage_nearby(at,7.0+radius_bonus,(45.0 if kind == "C4" else 30.0)*damage_multiplier,item_profile)
        var destructibles := get_node_or_null("/root/BlackTide/DestructibleSystem")
        if destructibles and destructibles.has_method("blast"):
            destructibles.blast(at,7.0+radius_bonus,32.0*damage_multiplier)
    elif not online_session and kind == "Flashbang":
        for enemy in get_tree().current_scene.get_children():
            if enemy is Node3D and enemy.has_method("apply_damage") and enemy.global_position.distance_to(at)<12.0+radius_bonus:
                enemy.set_meta("flash_blind_until",Time.get_ticks_msec()+int(2.5*duration_multiplier*1000.0))
        var player := get_tree().current_scene.find_child("Player",true,false)
        if player and player.global_position.distance_to(at)<12.0+radius_bonus:
            var flash := ColorRect.new()
            flash.color = Color(1,1,1,0.92)
            flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
            get_tree().root.add_child(flash)
            var tween := flash.create_tween()
            tween.tween_property(flash,"color:a",0.0,2.0*duration_multiplier)
            tween.tween_callback(flash.queue_free)
    if not online_session and kind in ["M18 White","Red Smoke","Blue Smoke","Green Smoke","Yellow Smoke","Tear Gas","Cryo","Thermite"]:
        var area := Area3D.new()
        area.set_meta("grenade_kind",kind)
        area.add_to_group("vision_smoke")
        area.set_meta("vision_blocker", true)
        area.set_meta("item_upgrade_profile",item_profile)
        area.set_meta("effect_radius",6.5+radius_bonus)
        var shape_node := CollisionShape3D.new()
        var shape := SphereShape3D.new()
        shape.radius = 6.5+radius_bonus
        shape_node.shape = shape
        area.add_child(shape_node)
        get_tree().current_scene.add_child(area)
        area.global_position = at
        var area_duration: float = (15.0 if kind == "M18 White" else 6.0) * duration_multiplier
        if kind in ["M18 White", "Red Smoke", "Blue Smoke", "Green Smoke", "Yellow Smoke"]:
            smoke_clouds.append(area)
            _spawn_dense_smoke_visual(at, _color_for(kind), 6.5 + radius_bonus, area_duration)
        if kind == "Cryo" or kind == "Tear Gas":
            _apply_grenade_control_effect(at,5.0+radius_bonus,kind,area_duration,item_profile)
        get_tree().create_timer(area_duration).timeout.connect(area.queue_free)
    body.queue_free()
func _damage_nearby(at: Vector3, radius: float, damage: float, item_profile: Dictionary = {}) -> void:
    var root: Node = get_tree().current_scene
    if root == null:
        return
    for node in root.get_children():
        if not (node is Node3D) or not node.has_method("apply_damage"):
            continue
        var target: Node3D = node as Node3D
        var distance: float = target.global_position.distance_to(at)
        if distance > radius:
            continue
        var query := PhysicsRayQueryParameters3D.create(at, target.global_position + Vector3.UP * 0.8)
        query.collide_with_areas = false
        if target is CollisionObject3D:
            query.exclude = [(target as CollisionObject3D).get_rid()]
        var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(query)
        if not hit.is_empty():
            continue
        var falloff: float = clampf(1.0 - distance / maxf(radius, 0.01), 0.15, 1.0)
        target.call("apply_damage", damage * falloff)
        if is_instance_valid(effect_runtime) and not item_profile.is_empty():
            effect_runtime.call("try_apply", target, item_profile)

func _spawn_dense_smoke_visual(at: Vector3, tint: Color, radius: float, duration: float) -> void:
    var cloud := Node3D.new()
    cloud.name = "DenseVisionSmoke"
    get_tree().current_scene.add_child(cloud)
    cloud.global_position = at
    for i in range(7):
        var puff := MeshInstance3D.new()
        var mesh := SphereMesh.new()
        mesh.radius = radius * (0.48 + float(i % 3) * 0.08)
        mesh.height = mesh.radius * 1.7
        puff.mesh = mesh
        var material := StandardMaterial3D.new()
        material.albedo_color = Color(tint.r, tint.g, tint.b, 0.72)
        material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
        material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
        puff.material_override = material
        puff.position = Vector3(cos(float(i) * TAU / 7.0) * radius * 0.32, 0.35 + float(i % 3) * 0.7, sin(float(i) * TAU / 7.0) * radius * 0.32)
        cloud.add_child(puff)
    var tween := cloud.create_tween()
    tween.tween_interval(maxf(1.0, duration))
    tween.tween_callback(cloud.queue_free)

func _apply_grenade_control_effect(at: Vector3, radius: float, kind: String, duration: float, item_profile: Dictionary) -> void:
    var root := get_tree().current_scene
    if root == null:
        return
    for node in root.get_children():
        if not node is Node3D or not node.has_method("apply_damage") or node.global_position.distance_to(at)>radius:
            continue
        if kind == "Cryo":
            node.set_meta("cryo_slow_until",Time.get_ticks_msec()+int(duration*1000.0))
            node.set_meta("movement_speed_multiplier",0.65)
        elif kind == "Tear Gas":
            node.set_meta("gas_exposure_until",Time.get_ticks_msec()+int(duration*1000.0))
            if is_instance_valid(effect_runtime):
                effect_runtime.call("try_apply",node,item_profile)
func _color_for(kind: String) -> Color:
    if kind.contains("Red"): return Color(0.9,0.12,0.08)
    if kind.contains("Blue"): return Color(0.08,0.35,0.95)
    if kind.contains("Green") or kind == "Tear Gas": return Color(0.12,0.75,0.22)
    if kind.contains("Yellow"): return Color(0.95,0.72,0.08)
    if kind == "Flashbang": return Color(1.0,1.0,0.9)
    if kind == "Cryo": return Color(0.28,0.85,1.0)
    if kind == "Thermite": return Color(1.0,0.25,0.04)
    if kind == "M18 White": return Color(0.88,0.9,0.94,0.75)
    return Color(0.22,0.25,0.28)
