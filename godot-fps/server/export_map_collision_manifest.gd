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
        if map_id.is_empty():
            continue
        if map_id == "shlyuz":
            var shlyuz_entries := _export_shlyuz_buildings()
            document.maps.append({"map_id":"shlyuz","collision_aabbs":shlyuz_entries})
            total_shapes += shlyuz_entries.size()
            print("BLACK TIDE collision export shlyuz: ",shlyuz_entries.size()," OSM building AABBs")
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

func _export_shlyuz_buildings() -> Array:
    var entries: Array = []
    var snapshot_path := "res://data/shlyuz-novosibirsk.json"
    if not FileAccess.file_exists(snapshot_path):
        push_error("Shlyuz OSM snapshot is missing")
        return entries
    var parsed = JSON.parse_string(FileAccess.get_file_as_string(snapshot_path))
    if not parsed is Dictionary:
        push_error("Shlyuz OSM snapshot is invalid")
        return entries
    var features: Array = parsed.get("features",[])
    const lat0 := 54.8555
    const lon0 := 83.0585
    const meters_lon := 111320.0*cos(deg_to_rad(lat0))
    const meters_lat := 110574.0
    for feature in features:
        if not feature is Dictionary:
            continue
        var props: Dictionary = feature.get("properties",{})
        if not props.has("building"):
            continue
        var geometry: Dictionary = feature.get("geometry",{})
        var kind := str(geometry.get("type",""))
        var coords = geometry.get("coordinates",[])
        var polygons: Array = []
        if kind == "Polygon":
            if not coords.is_empty():
                polygons.append(coords[0])
        elif kind == "MultiPolygon":
            for polygon in coords:
                if polygon is Array and not polygon.is_empty():
                    polygons.append(polygon[0])
        var height := _shlyuz_building_height(props)
        for ring in polygons:
            if not ring is Array or ring.size()<3:
                continue
            var min_x := INF
            var min_z := INF
            var max_x := -INF
            var max_z := -INF
            for point in ring:
                if not point is Array or point.size()<2:
                    continue
                var world_x := (float(point[0])-lon0)*meters_lon
                var world_z := -(float(point[1])-lat0)*meters_lat
                min_x=minf(min_x,world_x)
                max_x=maxf(max_x,world_x)
                min_z=minf(min_z,world_z)
                max_z=maxf(max_z,world_z)
            if min_x<max_x and min_z<max_z:
                var osm_id := str(props.get("osm_id",props.get("@id",entries.size())))
                entries.append({"id":"osm_building_"+osm_id+"_"+str(entries.size()),"min":[_round3(min_x),0.0,_round3(min_z)],"max":[_round3(max_x),_round3(height),_round3(max_z)],"penetrable":false})
    return entries

func _shlyuz_building_height(props: Dictionary) -> float:
    var height := _number_or_zero(props.get("height_m",0.0))
    if height<=0.0:
        height=_number_or_zero(props.get("height",0.0))
    if height<=0.0:
        height=_number_or_zero(props.get("levels",props.get("building:levels",0.0)))*3.0
    if height<=0.0:
        var kind := str(props.get("building",""))
        if kind in ["school","kindergarten","commercial","industrial"]:
            height=8.0
        elif kind in ["garage","garages"]:
            height=3.0
        else:
            height=9.0
    return clampf(height,2.5,85.0)

func _number_or_zero(value: Variant) -> float:
    if value is int or value is float:
        return float(value)
    if value is String:
        var cleaned := str(value).strip_edges().to_lower().replace("meters","").replace("meter","").replace("m","").strip_edges()
        if cleaned.is_valid_float():
            return cleaned.to_float()
    return 0.0
