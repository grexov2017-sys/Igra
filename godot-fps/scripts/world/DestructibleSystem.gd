extends Node3D
class_name BlackTideDestructibleSystem

signal object_destroyed(kind: String, position: Vector3)
const FX_PATH := "/root/BlackTide/CombatFX"
var hit_radius := 1.65
var max_live_debris := 72
var _debris_count := 0
var _destroyed_ids: Dictionary = {}

func register_object(node: Node3D, kind: String = "cover", hit_points: float = 65.0) -> void:
    if not is_instance_valid(node):
        return
    node.add_to_group("destructible")
    node.set_meta("destructible_kind", kind)
    node.set_meta("destructible_hp", hit_points)
    node.set_meta("destructible_max_hp", hit_points)
    node.set_meta("destructible_registered", true)

func hit_at(world_position: Vector3, damage: float = 24.0, source: String = "bullet") -> bool:
    var target: Node3D = null
    var best := hit_radius
    for candidate in get_tree().get_nodes_in_group("destructible"):
        if not candidate is Node3D or not is_instance_valid(candidate):
            continue
        if bool(candidate.get_meta("destroyed", false)):
            continue
        var distance := (candidate as Node3D).global_position.distance_to(world_position)
        if distance < best:
            best = distance
            target = candidate as Node3D
    if target == null:
        return false
    var kind := str(target.get_meta("destructible_kind", "cover"))
    var hp := float(target.get_meta("destructible_hp", 60.0)) - damage
    target.set_meta("destructible_hp", hp)
    if kind == "glass":
        _shatter_glass(target)
        return true
    if hp <= 0.0:
        _destroy(target, kind, source)
    elif kind == "barrel" and source == "explosion":
        _destroy(target, kind, source)
    return true

func blast(world_position: Vector3, radius: float, damage: float) -> void:
    var targets := get_tree().get_nodes_in_group("destructible")
    for item in targets:
        if item is Node3D and is_instance_valid(item):
            var node := item as Node3D
            if node.global_position.distance_to(world_position) <= radius:
                hit_at(node.global_position, damage, "explosion")

func _destroy(target: Node3D, kind: String, source: String) -> void:
    if bool(target.get_meta("destroyed", false)):
        return
    target.set_meta("destroyed", true)
    var at := target.global_position
    var size := Vector3.ONE
    if target is MeshInstance3D and (target as MeshInstance3D).mesh is BoxMesh:
        size = (target as MeshInstance3D).mesh.get_aabb().size
    var fx := get_node_or_null(FX_PATH)
    if fx and fx.has_method("spawn_destruction"):
        var debris_material: Material = null
        if target is MeshInstance3D:
            debris_material = (target as MeshInstance3D).material_override
        fx.spawn_destruction(at, size, debris_material)
    object_destroyed.emit(kind, at)
    target.queue_free()
    if kind == "barrel":
        blast(at, 5.5, 48.0)
    if source == "explosion":
        _spawn_scorch(at)

func _shatter_glass(target: Node3D) -> void:
    if bool(target.get_meta("destroyed", false)):
        return
    target.set_meta("destroyed", true)
    var at := target.global_position
    var parent := target.get_parent()
    for i in range(12):
        if _debris_count >= max_live_debris:
            break
        var shard := RigidBody3D.new()
        shard.name = "GlassShard"
        shard.mass = 0.08
        shard.gravity_scale = 1.0
        var mesh := BoxMesh.new()
        mesh.size = Vector3(0.08,0.12,0.018)
        var material := StandardMaterial3D.new()
        material.albedo_color = Color(0.32,0.78,0.84,0.42)
        material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
        material.roughness = 0.12
        material.metallic = 0.08
        var visual := MeshInstance3D.new()
        visual.mesh = mesh
        visual.material_override = material
        shard.add_child(visual)
        var collision := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = mesh.size
        collision.shape = shape
        shard.add_child(collision)
        parent.add_child(shard)
        shard.global_position = at + Vector3(randf_range(-0.45,0.45),randf_range(-0.35,0.35),0)
        shard.apply_central_impulse(Vector3(randf_range(-2.2,2.2),randf_range(1.0,3.8),randf_range(-1.0,1.0)))
        _debris_count += 1
        get_tree().create_timer(4.0).timeout.connect(func():
            if is_instance_valid(shard):
                shard.queue_free()
            _debris_count = maxi(0,_debris_count-1)
        )
    target.queue_free()
    object_destroyed.emit("glass", at)
    var fx := get_node_or_null(FX_PATH)
    if fx and fx.has_method("_play_impact_sound"):
        fx.call("_play_impact_sound","glass")

func _spawn_scorch(at: Vector3) -> void:
    var mark := MeshInstance3D.new()
    var decal := CylinderMesh.new()
    decal.top_radius = 1.1
    decal.bottom_radius = 1.1
    decal.height = 0.012
    mark.mesh = decal
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.025,0.03,0.035,0.78)
    material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    mark.material_override = material
    mark.position = at + Vector3(0,0.02,0)
    add_child(mark)
