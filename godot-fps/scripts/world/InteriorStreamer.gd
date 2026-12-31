extends Node3D
class_name BlackTideInteriorStreamer

const Generator = preload("res://scripts/world/InteriorGenerator.gd")
@export var activation_distance := 80.0
@export var update_interval := 0.3
var _elapsed := 0.0
var _records: Array[Dictionary] = []
var _player: Node3D

func register_building(building: Node3D, footprint: PackedVector2Array, height: float, props: Dictionary) -> void:
    if not is_instance_valid(building):
        return
    var center := Vector2.ZERO
    for point in footprint:
        center += point
    center /= float(maxi(1,footprint.size()))
    _records.append({"building":building,"center":Vector3(center.x,0.0,center.y),"footprint":footprint.duplicate(),"height":height,"props":props.duplicate(true),"interior":null,"active":false})

func set_player(target: Node3D) -> void:
    _player = target

func refresh_now() -> void:
    _elapsed = 0.0
    _refresh_streaming()

func _process(delta: float) -> void:
    _elapsed += delta
    if _elapsed < update_interval:
        return
    _elapsed = 0.0
    _refresh_streaming()

func _refresh_streaming() -> void:
    if not is_instance_valid(_player):
        _player = get_node_or_null("/root/BlackTide/Player") as Node3D
        if not is_instance_valid(_player):
            var camera := get_viewport().get_camera_3d()
            if camera:
                _player = camera
    if not is_instance_valid(_player):
        return
    var player_position := _player.global_position
    for record in _records:
        var building := record.building as Node3D
        if not is_instance_valid(building):
            continue
        var local_center: Vector3 = record["center"]
        var world_center := building.to_global(local_center)
        var distance := world_center.distance_to(player_position)
        var should_activate := distance <= activation_distance
        var interior := record.interior as Node3D
        if should_activate:
            if not bool(record.active):
                if not is_instance_valid(interior):
                    interior = Generator.build(building, record.footprint, float(record.height), record.props)
                    record.interior = interior
                _set_interior_active(interior, true)
                record.active = true
        else:
            # Enforce the inactive state on every out-of-range refresh. This also
            # repairs stale record flags or an interior left visible by a prior frame.
            if is_instance_valid(interior):
                _set_interior_active(interior, false)
            record.active = false

func _set_interior_active(interior: Node3D, enabled: bool) -> void:
    if not is_instance_valid(interior):
        return
    interior.visible = enabled
    interior.process_mode = Node.PROCESS_MODE_INHERIT if enabled else Node.PROCESS_MODE_DISABLED
    for item in interior.find_children("*", "CollisionShape3D", true, false):
        (item as CollisionShape3D).disabled = not enabled
    for mesh_item in interior.find_children("*", "GeometryInstance3D", true, false):
        (mesh_item as GeometryInstance3D).visibility_range_end = activation_distance

func registered_count() -> int:
    return _records.size()

func active_count() -> int:
    var count := 0
    for record in _records:
        if bool(record.active):
            count += 1
    return count
