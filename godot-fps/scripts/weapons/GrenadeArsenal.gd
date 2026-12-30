extends Node3D
class_name BlackTideGrenadeArsenal
signal detonation(kind: String, position: Vector3)
const TYPES := ["M67-T","V40","Flashbang","Thermite","Cryo","M18 White","Red Smoke","Blue Smoke","Green Smoke","Yellow Smoke","Tear Gas","C4","Claymore"]
var planted_charges: Array[Node3D] = []
var active_projectiles: Array[Node3D] = []
func throw_item(kind: String, origin: Vector3, direction: Vector3, strength: float = 12.0) -> Node3D:
    var body := RigidBody3D.new()
    body.name = kind.replace(" ","_")
    body.mass = 0.45
    body.gravity_scale = 1.0
    body.continuous_cd = true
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
    active_projectiles.append(body)
    if kind == "C4":
        body.body_entered.connect(func(_other): body.freeze = true)
        body.set_meta("sticky_charge",true)
        planted_charges.append(body)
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
    for charge in planted_charges:
        if is_instance_valid(charge) and charge.get_meta("tripwire",false) and charge.global_position.distance_to(at)<3.0:
            _detonate(charge,"Claymore")
func _detonate(body: Node3D,kind: String) -> void:
    if not is_instance_valid(body): return
    var at := body.global_position
    detonation.emit(kind,at)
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
    if kind in ["M67-T","V40","Thermite","C4","Claymore"]:
        _damage_nearby(at,7.0,45.0 if kind == "C4" else 30.0)
    elif kind == "Flashbang":
        var player := get_tree().current_scene.find_child("Player",true,false)
        if player and player.global_position.distance_to(at)<12.0:
            var flash := ColorRect.new()
            flash.color = Color(1,1,1,0.92)
            flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
            get_tree().root.add_child(flash)
            var tween := flash.create_tween()
            tween.tween_property(flash,"color:a",0.0,2.0)
            tween.tween_callback(flash.queue_free)
    if kind in ["M18 White","Red Smoke","Blue Smoke","Green Smoke","Yellow Smoke","Tear Gas","Cryo","Thermite"]:
        var area := Area3D.new()
        var shape_node := CollisionShape3D.new()
        var shape := SphereShape3D.new()
        shape.radius = 5.0
        shape_node.shape = shape
        area.add_child(shape_node)
        get_tree().current_scene.add_child(area)
        area.global_position = at
        get_tree().create_timer(15.0 if kind == "M18 White" else 6.0).timeout.connect(area.queue_free)
    body.queue_free()
func _damage_nearby(at: Vector3,radius: float,damage: float) -> void:
    for node in get_tree().current_scene.get_children():
        if node.has_method("apply_damage") and node is Node3D and node.global_position.distance_to(at)<=radius:
            node.apply_damage(damage)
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
