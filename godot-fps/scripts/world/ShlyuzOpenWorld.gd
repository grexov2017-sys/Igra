extends Node3D
class_name BlackTideShlyuzRaid
signal extraction_started(seconds: int)
signal extraction_complete(reward: Dictionary)
var loot_credits := 0
var loot_items: Array[String] = []
var extraction_seconds := 15.0
var extracting := false
var helicopter: Node3D
var beacon: GPUParticles3D
func _ready() -> void:
    _spawn_loot()
    _make_extraction()
func _spawn_loot() -> void:
    var buildings := get_tree().get_nodes_in_group("shlyuz_buildings")
    for i in range(mini(12,buildings.size())):
        var building := buildings[i] as Node3D
        var crate := StaticBody3D.new()
        crate.name = "RaidLoot_%02d" % i
        var mesh := MeshInstance3D.new()
        var box := BoxMesh.new()
        box.size = Vector3(0.8,0.6,0.6)
        mesh.mesh = box
        var mat := StandardMaterial3D.new()
        mat.albedo_color = Color(0.22,0.28,0.3)
        mat.metallic = 0.7
        mesh.material_override = mat
        crate.add_child(mesh)
        var shape := CollisionShape3D.new()
        var collision := BoxShape3D.new()
        collision.size = box.size
        shape.shape = collision
        crate.add_child(shape)
        crate.position = building.global_position + Vector3(0,0.5,0)
        add_child(crate)
        crate.add_to_group("raid_loot")
        crate.set_meta("loot_credits",randi_range(80,240))
func collect_loot(crate: Node) -> bool:
    if not crate.is_in_group("raid_loot"): return false
    loot_credits += int(crate.get_meta("loot_credits",100))
    loot_items.append(crate.name)
    crate.queue_free()
    return true
func _make_extraction() -> void:
    var pad := MeshInstance3D.new()
    var mesh := CylinderMesh.new()
    mesh.top_radius = 4.0
    mesh.bottom_radius = 4.0
    mesh.height = 0.15
    pad.mesh = mesh
    pad.position = Vector3(0,0.1,0)
    add_child(pad)
    beacon = GPUParticles3D.new()
    beacon.amount = 50
    beacon.emitting = true
    beacon.position = Vector3(0,1,0)
    var pm := ParticleProcessMaterial.new()
    pm.direction = Vector3(0,1,0)
    pm.initial_velocity_min = 1.0
    pm.initial_velocity_max = 3.0
    beacon.process_material = pm
    beacon.draw_pass_1 = SphereMesh.new()
    add_child(beacon)
    helicopter = Node3D.new()
    helicopter.name = "ExtractionHelicopter"
    helicopter.position = Vector3(0,14,0)
    add_child(helicopter)
    var body := MeshInstance3D.new()
    var body_mesh := BoxMesh.new()
    body_mesh.size = Vector3(4,0.8,1.3)
    body.mesh = body_mesh
    helicopter.add_child(body)
func begin_extraction() -> void:
    if extracting: return
    extracting = true
    extraction_started.emit(15)
    var tw := create_tween()
    tw.tween_property(helicopter,"position",Vector3(0,3,0),4.0)
    await get_tree().create_timer(extraction_seconds).timeout
    if not extracting: return
    extraction_complete.emit({"credits":loot_credits+500,"items":loot_items.duplicate()})
    extracting = false
