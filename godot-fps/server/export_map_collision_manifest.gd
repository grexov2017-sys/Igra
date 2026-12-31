extends SceneTree

const Arena = preload("res://scripts/world/TacticalArenaBuilder.gd")
const Catalog = preload("res://scripts/world/MapCatalog.gd")

func _initialize() -> void:
    call_deferred("_export")

func _export() -> void:
    var output_path := OS.get_environment("BLACK_TIDE_COLLISION_MANIFEST_OUTPUT")
    if output_path.is_empty():
        output_path = "user://map_collision_manifest.json"
    var document := {"schema_version":1,"maps":[]}
    var total_shapes := 0
    for map_info in Catalog.all_maps():
        var map_id := str(map_info.get("id",""))
        if map_id.is_empty() or map_id == "shlyuz":
            continue
        var arena := Arena.new()
        arena.name = "CollisionExport_"+map_id
        root.add_child(arena)
        arena.build(map_id)
        await process_frame
        var entries: Array = []
        var bodies := arena.find_children("*","StaticBody3D",true,false)
        for body_value in bodies:
            var body := body_value as StaticBody3D
            if not is_instance_valid(body):
                continue
            if str(body.name).to_lower().contains("ground") or body.is_in_group("destructible") or body.has_meta("destructible_kind"):
                continue
            for shape_value in body.find_children("*","CollisionShape3D",true,false):
                var collision := shape_value as CollisionShape3D
                if not is_instance_valid(collision) or collision.disabled or collision.shape == null:
                    continue
                var half := _shape_half_extents(collision.shape)
                if half == Vector3.ZERO:
                    continue
                var transform := collision.global_transform
                var basis := transform.basis
                var extents := Vector3(
                    absf(basis.x.x)*half.x+absf(basis.y.x)*half.y+absf(basis.z.x)*half.z,
                    absf(basis.x.y)*half.x+absf(basis.y.y)*half.y+absf(basis.z.y)*half.z,
                    absf(basis.x.z)*half.x+absf(basis.y.z)*half.y+absf(basis.z.z)*half.z
                )
                var center := transform.origin
                var lower := center-extents
                var upper := center+extents
                entries.append({
                    "id":str(body.name)+"_"+str(entries.size()),
                    "min":[_round3(lower.x),_round3(lower.y),_round3(lower.z)],
                    "max":[_round3(upper.x),_round3(upper.y),_round3(upper.z)],
                    "penetrable":false
                })
        total_shapes += entries.size()
        document.maps.append({"map_id":map_id,"collision_aabbs":entries})
        arena.queue_free()
        await process_frame
        print("BLACK TIDE collision export ",map_id,": ",entries.size()," server AABBs")
    var resolved_path := ProjectSettings.globalize_path(output_path) if output_path.begins_with("res://") or output_path.begins_with("user://") else output_path
    var file := FileAccess.open(resolved_path,FileAccess.WRITE)
    if file == null:
        push_error("Could not write collision manifest: "+output_path)
        quit(1)
        return
    file.store_string(JSON.stringify(document))
    file.close()
    print("BLACK TIDE COLLISION MANIFEST EXPORTED: ",document.maps.size()," maps, ",total_shapes," AABBs -> ",output_path)
    quit(0)

func _shape_half_extents(shape: Shape3D) -> Vector3:
    if shape is BoxShape3D:
        return (shape as BoxShape3D).size*0.5
    if shape is CylinderShape3D:
        var cylinder := shape as CylinderShape3D
        return Vector3(cylinder.radius,cylinder.height*0.5,cylinder.radius)
    if shape is CapsuleShape3D:
        var capsule := shape as CapsuleShape3D
        return Vector3(capsule.radius,capsule.height*0.5,capsule.radius)
    if shape is SphereShape3D:
        var sphere := shape as SphereShape3D
        return Vector3.ONE*sphere.radius
    return Vector3.ZERO

func _round3(value: float) -> float:
    return snappedf(value,0.001)
