extends Node3D
class_name BlackTideShlyuzRaid
signal extraction_started(seconds: int)
signal extraction_complete(reward: Dictionary)
signal loot_search_started(crate: Node)
signal loot_search_completed(crate: Node, reward: int)
var loot_credits := 0
var loot_items: Array[String] = []
var extraction_seconds := 15.0
var extracting := false
var helicopter: Node3D
var beacon: GPUParticles3D
var searching := false
func _ready() -> void:
    _spawn_loot()
    _make_extraction()
func _spawn_loot() -> void:
    var buildings := get_tree().get_nodes_in_group("shlyuz_buildings")
    if buildings.is_empty():
        for index in range(10):
            _spawn_arena_loot(index, Vector3(float((index % 5) * 12 - 24), 0.5, float((index / 5) * 18 - 9)))
        return
    for i in range(mini(12,buildings.size())):
        var building := buildings[i] as Node3D
        if building == null: continue
        var crate := StaticBody3D.new()
        crate.name = "RaidLoot_%02d" % i
        var mesh := MeshInstance3D.new()
        var box := BoxMesh.new()
        box.size = Vector3(0.8,0.6,0.6)
        mesh.mesh = box
        var mat := StandardMaterial3D.new()
        mat.albedo_color = Color(0.22,0.28,0.3)
        mat.metallic = 0.7
        mat.roughness = 0.45
        mat.uv1_triplanar = true
        mesh.material_override = mat
        crate.add_child(mesh)
        var shape := CollisionShape3D.new()
        var collision := BoxShape3D.new()
        collision.size = box.size
        shape.shape = collision
        crate.add_child(shape)
        var building_center := building.global_position
        if building.get_child_count() > 0 and building.get_child(0) is MeshInstance3D:
            var visual := building.get_child(0) as MeshInstance3D
            building_center = visual.global_transform * visual.get_aabb().get_center()
        crate.position = building_center + Vector3(0,0.5,0)
        add_child(crate)
        crate.add_to_group("raid_loot")
        crate.set_meta("loot_credits",randi_range(80,240))
func _spawn_arena_loot(index: int, at: Vector3) -> void:
    var crate := StaticBody3D.new()
    crate.name = "RaidArenaLoot_%02d" % index
    var mesh := MeshInstance3D.new()
    var box := BoxMesh.new()
    box.size = Vector3(0.8,0.6,0.6)
    mesh.mesh = box
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.22,0.28,0.3)
    material.metallic = 0.7
    material.roughness = 0.45
    mesh.material_override = material
    crate.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = box.size
    collision.shape = shape
    crate.add_child(collision)
    crate.position = at
    crate.set_meta("loot_credits", randi_range(80,240))
    add_child(crate)
    crate.add_to_group("raid_loot")

func search_loot(crate: Node) -> void:
    if searching or crate == null or not crate.is_in_group("raid_loot"): return
    searching = true
    loot_search_started.emit(crate)
    var timer := get_tree().create_timer(1.8)
    await timer.timeout
    if is_instance_valid(crate):
        var reward := int(crate.get_meta("loot_credits",100))
        var match_rules := get_node_or_null("/root/BlackTide/GameManager")
        if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "shlyuz_extraction":
            match_rules.call("add_extraction_loot", "local_player", reward, crate.name)
        else:
            loot_credits += reward
            loot_items.append(crate.name)
        loot_search_completed.emit(crate,reward)
        crate.queue_free()
    searching = false
func collect_loot(crate: Node) -> bool:
    if crate == null or not crate.is_in_group("raid_loot"): return false
    var reward := int(crate.get_meta("loot_credits",100))
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "shlyuz_extraction":
        match_rules.call("add_extraction_loot", "local_player", reward, crate.name)
    else:
        loot_credits += reward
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
    var rotor := MeshInstance3D.new()
    var rotor_mesh := BoxMesh.new()
    rotor_mesh.size = Vector3(5.5,0.08,0.18)
    rotor.mesh = rotor_mesh
    rotor.position.y = 0.55
    helicopter.add_child(rotor)
    var rotor_tween := helicopter.create_tween().set_loops()
    rotor_tween.tween_property(rotor,"rotation:y",TAU,0.12)
func spawn_dropped_loot(at: Vector3, inventory: Dictionary) -> void:
    var crate := StaticBody3D.new()
    crate.name = "DroppedRaidLoot"
    var mesh := MeshInstance3D.new()
    var box := BoxMesh.new()
    box.size = Vector3(0.65,0.45,0.65)
    mesh.mesh = box
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.72,0.48,0.16)
    material.metallic = 0.45
    mesh.material_override = material
    crate.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = box.size
    collision.shape = shape
    crate.add_child(collision)
    crate.global_position = at + Vector3.UP * 0.35
    crate.set_meta("loot_credits", int(inventory.get("credits",0)))
    crate.set_meta("loot_items", inventory.get("items",[]))
    add_child(crate)
    crate.add_to_group("raid_loot")

func begin_extraction() -> void:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "shlyuz_extraction":
        if extracting or not match_rules.call("begin_extraction_hold", "local_player"):
            return
        extracting = true
        extraction_started.emit(10)
        var approach := create_tween()
        approach.tween_property(helicopter,"position",Vector3(0,3,0),3.0)
        match_rules.extraction_state_changed.connect(func(state: String, _left: int):
            if state == "complete":
                extraction_complete.emit({"credits": 500, "items": []})
                extracting = false
            elif state == "interrupted":
                extracting = false
                var retreat := create_tween()
                retreat.tween_property(helicopter,"position",Vector3(0,14,0),2.0)
        )
        return
    if extracting: return
    extracting = true
    extraction_started.emit(15)
    var approach := create_tween()
    approach.tween_property(helicopter,"position",Vector3(0,3,0),4.0)
    await get_tree().create_timer(extraction_seconds).timeout
    if not extracting: return
    extraction_complete.emit({"credits":loot_credits+500,"items":loot_items.duplicate()})
    extracting = false
