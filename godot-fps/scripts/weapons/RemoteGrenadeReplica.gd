extends RigidBody3D
class_name BlackTideRemoteGrenadeReplica

var grenade_id := ""
var kind := "M67-T"

func configure_replica(id: String, grenade_kind: String, at: Vector3, velocity_value: Vector3) -> void:
    grenade_id = id
    kind = grenade_kind
    var visual := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = 0.12
    mesh.height = 0.24
    visual.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = _color_for(kind)
    material.metallic = 0.42
    material.roughness = 0.46
    visual.material_override = material
    add_child(visual)
    var collision := CollisionShape3D.new()
    var shape := SphereShape3D.new()
    shape.radius = 0.12
    collision.shape = shape
    add_child(collision)
    mass = 0.45
    continuous_cd = true
    global_position = at
    linear_velocity = velocity_value

func apply_detonation(at: Vector3) -> void:
    global_position = at
    var flash := OmniLight3D.new()
    flash.light_color = _color_for(kind)
    flash.light_energy = 4.0
    flash.omni_range = 8.0
    add_child(flash)
    var tween := create_tween()
    tween.tween_property(flash,"light_energy",0.0,0.35)
    tween.tween_callback(queue_free)

func _color_for(value: String) -> Color:
    if value.contains("Red"): return Color(0.9,0.12,0.08)
    if value.contains("Blue"): return Color(0.08,0.35,0.95)
    if value.contains("Green") or value == "Tear Gas": return Color(0.12,0.75,0.22)
    if value.contains("Yellow"): return Color(0.95,0.72,0.08)
    if value == "Flashbang": return Color(1.0,1.0,0.9)
    if value == "Cryo": return Color(0.28,0.85,1.0)
    if value == "Thermite": return Color(1.0,0.25,0.04)
    return Color(0.22,0.25,0.28)
