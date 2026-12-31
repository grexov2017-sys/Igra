extends RefCounted
class_name BlackTideInteriorGenerator

static func build(building_root: Node3D, footprint: PackedVector2Array, height: float, properties: Dictionary) -> Node3D:
    if not is_instance_valid(building_root) or footprint.size() < 3:
        return null
    var bounds := _bounds(footprint)
    var width := clampf(bounds.size.x, 8.0, 42.0)
    var depth := clampf(bounds.size.y, 8.0, 42.0)
    var floors := clampi(int(ceil(height / 3.0)), 1, 18)
    var center := bounds.get_center()
    var root := Node3D.new()
    root.name = "GeneratedInterior_" + str(properties.get("addr:housenumber", properties.get("osm_id", "OSM")))
    root.position = Vector3(center.x, 0.0, center.y)
    root.set_meta("interior_floor_count", floors)
    root.set_meta("interior_source_osm", properties.get("osm_id", ""))
    building_root.add_child(root)
    var room_w := maxf(3.2, minf(6.0, width * 0.28))
    var room_d := maxf(3.0, minf(6.5, depth * 0.34))
    for floor in range(floors):
        var y := float(floor) * 3.0
        _box(root, "Landing_%02d" % floor, Vector3(0,y-0.08,0), Vector3(width*0.72,0.16,depth*0.72), Color("#66717a"), true)
        _box(root, "Corridor_%02d" % floor, Vector3(0,y+1.35,0), Vector3(width*0.68,0.12,1.8), Color("#273640"), false)
        _box(root, "StairFlight_%02d" % floor, Vector3(-width*0.27,y+1.25,0), Vector3(1.15,0.22,depth*0.48), Color("#59636a"), true)
        _box(root, "StairRail_%02d" % floor, Vector3(-width*0.27,y+1.85,0), Vector3(0.08,1.0,depth*0.48), Color("#a5adb0"), false)
        for side in [-1.0, 1.0]:
            var room_x: float = side * room_w * 0.65
            _box(root, "RoomPartition_%02d_%s" % [floor, str(side)], Vector3(room_x,y+1.35,0), Vector3(0.12,2.7,depth*0.62), Color("#9b9b91"), false)
            _box(root, "DoorFrame_%02d_%s" % [floor, str(side)], Vector3(room_x-side*0.45,y+1.05,depth*0.29), Vector3(0.9,2.1,0.12), Color("#554a3d"), false)
            var window := _box(root, "InteriorWindow_%02d_%s" % [floor, str(side)], Vector3(side*width*0.34,y+1.55,0), Vector3(0.06,1.15,1.5), Color(0.22,0.55,0.64,0.48), false)
            var mat := window.material_override as StandardMaterial3D
            mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
            mat.metallic = 0.35
            mat.roughness = 0.12
            _box(root, "RoomBed_%02d_%s" % [floor, str(side)], Vector3(side*width*0.2,y+0.48,-depth*0.18), Vector3(room_w*0.55,0.65,room_d*0.38), Color("#52616a"), false)
            _box(root, "RoomCabinet_%02d_%s" % [floor, str(side)], Vector3(side*width*0.25,y+1.0,depth*0.15), Vector3(0.65,1.8,0.48), Color("#65594a"), false)
    _box(root, "RoofServiceRoom", Vector3(0,height+1.1,0), Vector3(minf(width*0.22,4.0),2.2,minf(depth*0.22,4.0)), Color("#59656a"), false)
    root.set_meta("interior_generated", true)
    return root

static func _bounds(points: PackedVector2Array) -> Rect2:
    var min_x := points[0].x
    var max_x := points[0].x
    var min_y := points[0].y
    var max_y := points[0].y
    for p in points:
        min_x = minf(min_x,p.x)
        max_x = maxf(max_x,p.x)
        min_y = minf(min_y,p.y)
        max_y = maxf(max_y,p.y)
    return Rect2(Vector2(min_x,min_y),Vector2(max_x-min_x,max_y-min_y))

static func _box(parent: Node3D, label: String, at: Vector3, dimensions: Vector3, color: Color, collision: bool) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.name = label
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    node.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.roughness = 0.78
    node.material_override = material
    node.position = at
    parent.add_child(node)
    if collision:
        var body := StaticBody3D.new()
        body.name = label + "_Collision"
        var shape_node := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = dimensions
        shape_node.shape = shape
        body.add_child(shape_node)
        body.position = at
        parent.add_child(body)
    return node
