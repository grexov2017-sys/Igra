extends Node3D
class_name BlackTideDestructibleSystem

signal object_destroyed(kind: String, position: Vector3)
const FX_PATH := "/root/BlackTide/CombatFX"
var hit_radius := 1.65
var max_live_debris := 72
var _debris_count := 0
var _destroyed_ids: Dictionary = {}
var _pending_server_hits: Dictionary = {}

func register_object(node: Node3D, kind: String = "cover", hit_points: float = 65.0) -> void:
    if not is_instance_valid(node):
        return
    node.add_to_group("destructible")
    node.set_meta("destructible_kind", kind)
    node.set_meta("destructible_hp", hit_points)
    node.set_meta("destructible_max_hp", hit_points)
    node.set_meta("destructible_registered", true)
    var stable_id := str(node.get_meta("destructible_id", ""))
    if stable_id.is_empty():
        var scene_key := "runtime"
        var tree := get_tree()
        if tree != null:
            var current_scene: Node = tree.current_scene
            if current_scene != null and is_instance_valid(current_scene):
                scene_key = str(current_scene.scene_file_path)
                if scene_key.is_empty():
                    scene_key = str(current_scene.name)
        stable_id = "obj_" + str(absi(hash(scene_key + ":" + str(node.get_path()))))
        node.set_meta("destructible_id", stable_id)
    node.set_meta("destructible_max_hp", hit_points)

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
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(multiplayer_node) and bool(multiplayer_node.get("connected")) and bool(multiplayer_node.get("joined")):
        var object_id := str(target.get_meta("destructible_id", ""))
        if object_id.is_empty() or bool(_pending_server_hits.get(object_id, false)):
            return false
        _pending_server_hits[object_id] = true
        _commit_server_hit(target, damage, source, object_id)
        return true
    _apply_local_damage(target, damage, source)
    return true

func _commit_server_hit(target: Node3D, damage: float, source: String, object_id: String) -> void:
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    var server_source := "vehicle" if source == "impact" else source
    var result: Dictionary = await multiplayer_node.request_destructible_damage(object_id, _server_kind(str(target.get_meta("destructible_kind", "cover"))), target.global_position, damage, server_source)
    _pending_server_hits.erase(object_id)
    if not is_instance_valid(target):
        return
    if result.is_empty():
        return
    apply_authoritative_state(object_id, float(result.get("hp", target.get_meta("destructible_hp", 0.0))), bool(result.get("destroyed", false)), int(result.get("revision", 0)), source)

func _server_kind(kind: String) -> String:
    if kind in ["glass", "window"]:
        return "glass"
    if kind in ["wall", "door", "cover", "barrel", "vehicle_part"]:
        return kind
    return "cover"

func _apply_local_damage(target: Node3D, damage: float, source: String) -> void:
    var kind := str(target.get_meta("destructible_kind", "cover"))
    var hp := float(target.get_meta("destructible_hp", 60.0)) - damage
    target.set_meta("destructible_hp", hp)
    if kind == "glass":
        _shatter_glass(target)
    elif hp <= 0.0 or (kind == "barrel" and source == "explosion"):
        if kind == "vehicle_part":
            _detach_vehicle_part(target, target.global_position, 120.0)
        else:
            _destroy(target, kind, source)

func apply_authoritative_state(object_id: String, hp: float, destroyed: bool, revision: int, source: String = "bullet") -> void:
    for candidate in get_tree().get_nodes_in_group("destructible"):
        if not candidate is Node3D or not is_instance_valid(candidate):
            continue
        if str(candidate.get_meta("destructible_id", "")) != object_id:
            continue
        var applied_revision := int(candidate.get_meta("destructible_revision", -1))
        if revision <= applied_revision:
            return
        candidate.set_meta("destructible_revision", revision)
        candidate.set_meta("destructible_hp", hp)
        if destroyed:
            var kind := str(candidate.get_meta("destructible_kind", "cover"))
            if kind == "glass":
                _shatter_glass(candidate)
            elif kind == "vehicle_part":
                _detach_vehicle_part(candidate, candidate.global_position, 120.0)
            else:
                _destroy(candidate, kind, source)
        return

func apply_impact(target: Node3D, impulse: float, world_point: Vector3, source: String = "vehicle") -> bool:
    if not is_instance_valid(target) or bool(target.get_meta("destroyed", false)):
        return false
    var strength := maxf(0.0, impulse)
    if target.is_in_group("bots") or target.has_method("apply_damage"):
        var bot_damage := clampf(strength * 0.025, 8.0, 180.0)
        if target.has_method("apply_damage"):
            target.call("apply_damage", bot_damage)
        if target.has_method("apply_impulse"):
            target.call("apply_impulse", (target.global_position - world_point).normalized() * minf(strength, 260.0))
        return true
    if not target.is_in_group("destructible"):
        return false
    var kind := str(target.get_meta("destructible_kind", "cover"))
    var damage := clampf(strength * 0.025, 10.0, 220.0)
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(multiplayer_node) and bool(multiplayer_node.get("connected")) and bool(multiplayer_node.get("joined")):
        var object_id := str(target.get_meta("destructible_id", ""))
        if object_id.is_empty() or bool(_pending_server_hits.get(object_id, false)):
            return false
        _pending_server_hits[object_id] = true
        _commit_server_hit(target, damage, source, object_id)
        return true
    if kind == "glass":
        _shatter_glass(target)
        return true
    var hp := float(target.get_meta("destructible_hp", 60.0)) - damage
    target.set_meta("destructible_hp", hp)
    target.set_meta("last_impact_impulse", strength)
    if hp <= 0.0:
        if kind == "vehicle_part":
            _detach_vehicle_part(target, world_point, strength)
        else:
            _destroy(target, kind, source)
    return true

func _detach_vehicle_part(target: Node3D, impact_point: Vector3, impulse: float) -> void:
    if not is_instance_valid(target):
        return
    target.set_meta("destroyed", true)
    var debris := RigidBody3D.new()
    debris.name = "DetachedVehiclePart"
    debris.mass = 8.0
    var old_parent := target.get_parent()
    if old_parent == null:
        return
    var meshes := target.find_children("*", "MeshInstance3D", true, false)
    for mesh_node in meshes:
        var mesh_copy := MeshInstance3D.new()
        mesh_copy.mesh = (mesh_node as MeshInstance3D).mesh
        mesh_copy.material_override = (mesh_node as MeshInstance3D).material_override
        mesh_copy.transform = target.global_transform.affine_inverse() * (mesh_node as MeshInstance3D).global_transform
        debris.add_child(mesh_copy)
        if mesh_copy.mesh:
            var shape_node := CollisionShape3D.new()
            var box := BoxShape3D.new()
            box.size = mesh_copy.mesh.get_aabb().size.max(Vector3(0.12,0.12,0.12))
            shape_node.shape = box
            shape_node.transform = mesh_copy.transform
            debris.add_child(shape_node)
    old_parent.add_child(debris)
    debris.global_transform = target.global_transform
    var direction := (debris.global_position - impact_point).normalized()
    if direction.length_squared() < 0.01:
        direction = Vector3.UP
    debris.apply_central_impulse(direction * minf(impulse * 0.22, 420.0) + Vector3.UP * 5.0)
    target.queue_free()
    object_destroyed.emit("vehicle_part", debris.global_position)
    get_tree().create_timer(8.0).timeout.connect(func():
        if is_instance_valid(debris):
            debris.queue_free()
    )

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
        shard.add_to_group("glass_debris")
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
