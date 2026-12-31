extends Node3D
class_name BlackTideOSMBuilder

const LAT0 := 54.8555
const LON0 := 83.0585
const METERS_PER_LON := 111320.0 * cos(deg_to_rad(LAT0))
const METERS_PER_LAT := 110574.0
const FALLBACK_BBOX := {"south":54.847,"west":83.042,"north":54.864,"east":83.075}
const STREET_WIDTHS := {
    "primary": 14.0, "trunk": 16.0, "secondary": 10.0, "tertiary": 8.0,
    "residential": 6.0, "unclassified": 5.0, "service": 3.8, "living_street": 4.5,
    "footway": 1.8, "path": 1.4, "cycleway": 2.0
}
var feature_data: Dictionary = {}
var photo_data: Dictionary = {}
var generated_interiors := 0
const MAX_GENERATED_INTERIORS := 18

func gps_to_world(lon: float, lat: float) -> Vector3:
    return Vector3((lon - LON0) * METERS_PER_LON, 0.0, -(lat - LAT0) * METERS_PER_LAT)

func build_snapshot() -> bool:
    var path := "res://data/shlyuz-novosibirsk.json"
    if not FileAccess.file_exists(path):
        push_warning("Shlyuz OSM snapshot is missing")
        return false
    var parsed = JSON.parse_string(FileAccess.get_file_as_string(path))
    if not parsed is Dictionary or parsed.get("features", []).is_empty():
        push_warning("Shlyuz OSM snapshot contains no features")
        return false
    feature_data = parsed
    _load_photo_references()
    var features: Array = parsed.features
    var building_count := 0
    var road_count := 0
    for feature in features:
        if not feature is Dictionary: continue
        var props: Dictionary = feature.get("properties", {})
        var geom: Dictionary = feature.get("geometry", {})
        var kind := str(geom.get("type", ""))
        var coords = geom.get("coordinates", [])
        if props.has("building") and (kind == "Polygon" or kind == "MultiPolygon"):
            _build_building(feature)
            building_count += 1
        elif kind == "LineString" and props.has("highway"):
            _build_road(coords, props)
            road_count += 1
        elif kind == "LineString" and props.has("waterway"):
            _build_waterway(coords, props)
        elif kind == "Polygon" or kind == "MultiPolygon":
            _build_land_feature(feature)
        elif kind == "Point":
            if props.get("highway") == "crossing":
                _build_crossing(coords, props)
            elif props.get("natural") == "tree":
                _build_tree(coords, props)
            elif props.has("highway") or props.has("public_transport"):
                _build_bus_stop(coords, props)
    print("Shlyuz geospatial build: ", building_count, " OSM footprints / ", road_count,
        " street ways; exact local projection; © OpenStreetMap contributors")
    return building_count > 0 and road_count > 0

func _load_photo_references() -> void:
    var path := "res://data/shlyuz-photo-references.json"
    if FileAccess.file_exists(path):
        var value = JSON.parse_string(FileAccess.get_file_as_string(path))
        if value is Dictionary: photo_data = value

func _build_building(feature: Dictionary) -> void:
    var props: Dictionary = feature.get("properties", {})
    var geom: Dictionary = feature.get("geometry", {})
    var rings: Array = []
    var kind := str(geom.get("type", ""))
    var coords = geom.get("coordinates", [])
    if kind == "Polygon":
        if not coords.is_empty(): rings.append(coords[0])
    elif kind == "MultiPolygon":
        for polygon in coords:
            if polygon is Array and not polygon.is_empty(): rings.append(polygon[0])
    for ring in rings:
        var polygon := PackedVector2Array()
        for point in ring:
            var world := gps_to_world(float(point[0]), float(point[1]))
            polygon.append(Vector2(world.x, world.z))
        if polygon.size() > 3 and polygon[0].distance_to(polygon[-1]) < 0.01:
            polygon.remove_at(polygon.size() - 1)
        if polygon.size() < 3: continue
        var height := _building_height(props, polygon)
        var style := _classify_building(props, height)
        _extruded_building(polygon, height, style, props)

func _building_height(props: Dictionary, _polygon: PackedVector2Array) -> float:
    var tagged: float = _number_or_zero(props.get("height_m", 0.0))
    if tagged <= 0.0:
        tagged = _number_or_zero(props.get("height", 0.0))
    if tagged <= 0.0:
        var levels: float = _number_or_zero(props.get("levels", props.get("building:levels", 0.0)))
        if levels > 0.0:
            tagged = levels * 3.0
    if tagged <= 0.0:
        var building := str(props.get("building", ""))
        if building in ["school", "kindergarten", "commercial", "industrial"]: tagged = 8.0
        elif building == "garage" or building == "garages": tagged = 3.0
        else: tagged = 9.0
    return clampf(tagged, 2.5, 85.0)

func _number_or_zero(value: Variant) -> float:
    match typeof(value):
        TYPE_FLOAT:
            return value
        TYPE_INT:
            return value
        TYPE_STRING:
            var text_value := str(value).strip_edges().to_lower().replace("meters", "").replace("meter", "").replace("m", "").strip_edges()
            if text_value.is_valid_float():
                return text_value.to_float()
    return 0.0

func _classify_building(props: Dictionary, height: float) -> String:
    var b := str(props.get("building", ""))
    var material := str(props.get("building:material", "")).to_lower()
    if b in ["school", "kindergarten", "university", "public", "civic", "retail", "commercial"]: return "public"
    if b in ["garage", "garages", "industrial", "warehouse", "service"]: return "industrial"
    if height >= 42.0: return "modern"
    if material in ["brick", "wood"] or height <= 16.0: return "brick"
    return "panel"

func _extruded_building(poly: PackedVector2Array, height: float, style: String, props: Dictionary) -> void:
    var triangles := Geometry2D.triangulate_polygon(poly)
    if triangles.is_empty(): return
    var root := Node3D.new()
    root.name = "OSM_%s_%s" % [style, str(props.get("addr:housenumber", props.get("osm_id", "building")))]
    root.add_to_group("shlyuz_buildings")
    root.add_to_group("winter_surface")
    root.set_meta("osm_properties", props)
    root.set_meta("architecture_style", style)
    add_child(root)
    var base := _polygon_surface(poly, triangles, 0.0, height, style)
    root.add_child(base)
    _add_building_details(root, poly, height, style, props)
    _maybe_build_interior(poly, height, style, props)

func _polygon_surface(poly: PackedVector2Array, triangles: PackedInt32Array, base_y: float, height: float, style: String) -> MeshInstance3D:
    var st := SurfaceTool.new()
    st.begin(Mesh.PRIMITIVE_TRIANGLES)
    var color := _style_color(style)
    for i in range(0, triangles.size(), 3):
        var a := poly[triangles[i]]
        var b := poly[triangles[i + 1]]
        var c := poly[triangles[i + 2]]
        _add_triangle(st, Vector3(a.x, height, a.y), Vector3(b.x, height, b.y), Vector3(c.x, height, c.y), color)
        _add_triangle(st, Vector3(c.x, base_y, c.y), Vector3(b.x, base_y, b.y), Vector3(a.x, base_y, a.y), color.darkened(0.25))
    for i in range(poly.size()):
        var a := poly[i]
        var b := poly[(i + 1) % poly.size()]
        var p0 := Vector3(a.x, base_y, a.y)
        var p1 := Vector3(b.x, base_y, b.y)
        var p2 := Vector3(b.x, height, b.y)
        var p3 := Vector3(a.x, height, a.y)
        _add_triangle(st, p0, p1, p2, color.darkened(0.12))
        _add_triangle(st, p0, p2, p3, color.darkened(0.12))
    st.generate_normals()
    var mesh := st.commit()
    var instance := MeshInstance3D.new()
    instance.mesh = mesh
    var mat: StandardMaterial3D
    var loader := get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    var prefix := _surface_prefix(style)
    if loader:
        mat = loader.load_pbr_material(prefix, color, 0.82 if style != "modern" else 0.38, 1.6)
    else:
        mat = StandardMaterial3D.new()
        mat.albedo_color = color
        mat.roughness = 0.82 if style != "modern" else 0.38
        mat.uv1_triplanar = true
        mat.uv1_world_triplanar = true
        mat.uv1_scale = Vector3(0.35, 0.35, 0.35)
    mat.metallic = 0.08 if style == "modern" else 0.0
    instance.material_override = mat
    instance.create_trimesh_collision()
    return instance

func _surface_prefix(style: String) -> String:
    match style:
        "brick": return "brick"
        "panel", "public": return "concrete"
        "modern": return "plaster"
        "industrial": return "metal"
        "green", "playground": return "grass"
        "water": return "water"
    return "concrete"

func _add_triangle(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, color: Color) -> void:
    st.set_color(color)
    st.add_vertex(a)
    st.set_color(color)
    st.add_vertex(b)
    st.set_color(color)
    st.add_vertex(c)

func _add_building_details(root: Node3D, poly: PackedVector2Array, height: float, style: String, props: Dictionary) -> void:
    var minp := Vector2(INF, INF)
    var maxp := Vector2(-INF, -INF)
    for p in poly:
        minp = minp.min(p)
        maxp = maxp.max(p)
    var center := (minp + maxp) * 0.5
    var size := maxp - minp
    if style == "brick":
        _roof(root, center, size, height, str(props.get("roof:shape", "gabled")))
        _facade_windows(root, center, size, height, 2.8, Color(0.12,0.2,0.24), true)
        _balconies(root, center, size, height, false)
    elif style == "panel":
        _facade_windows(root, center, size, height, 2.9, Color(0.10,0.19,0.23), true)
        _balconies(root, center, size, height, true)
        _roof_utility(root, center, size, height)
    elif style == "modern":
        _facade_windows(root, center, size, height, 3.0, Color(0.18,0.28,0.34), true)
        _balconies(root, center, size, height, true)
        _roof_utility(root, center, size, height)
        _shopfront(root, center, size)
    elif style == "public":
        _facade_windows(root, center, size, height, 3.2, Color(0.16,0.27,0.31), false)
        _entry(root, center, size)
    elif style == "industrial":
        _garage_bays(root, center, size, height)

func _style_color(style: String) -> Color:
    match style:
        "brick": return Color(0.52,0.31,0.23)
        "panel": return Color(0.58,0.60,0.57)
        "modern": return Color(0.55,0.48,0.38)
        "public": return Color(0.70,0.66,0.55)
        "industrial": return Color(0.34,0.38,0.38)
        "playground": return Color(0.26,0.42,0.24)
        "green": return Color(0.20,0.34,0.22)
        "water": return Color(0.045,0.22,0.31)
    return Color(0.5,0.5,0.5)

func _roof(root: Node3D, center: Vector2, size: Vector2, height: float, shape: String) -> void:
    if shape == "flat": return
    var ridge := Vector3(center.x, height + minf(size.y * 0.16, 2.0), center.y)
    var corners := [Vector3(center.x-size.x*0.5,height,center.y-size.y*0.5),Vector3(center.x+size.x*0.5,height,center.y-size.y*0.5),Vector3(center.x+size.x*0.5,height,center.y+size.y*0.5),Vector3(center.x-size.x*0.5,height,center.y+size.y*0.5)]
    var st := SurfaceTool.new()
    st.begin(Mesh.PRIMITIVE_TRIANGLES)
    var roof_color := Color(0.25,0.28,0.29) if str(root.get_meta("architecture_style")) == "brick" else Color(0.32,0.34,0.35)
    if shape == "hipped":
        for i in range(4): _add_triangle(st,corners[i],corners[(i+1)%4],ridge,roof_color)
    else:
        var r1 := Vector3(center.x,height+1.6,center.y-size.y*0.5)
        var r2 := Vector3(center.x,height+1.6,center.y+size.y*0.5)
        _add_triangle(st,corners[0],corners[1],r1,roof_color)
        _add_triangle(st,corners[1],corners[2],r2,roof_color)
        _add_triangle(st,corners[2],corners[3],r2,roof_color)
        _add_triangle(st,corners[3],corners[0],r1,roof_color)
        _add_triangle(st,r1,r2,corners[1],roof_color)
        _add_triangle(st,r2,corners[3],corners[1],roof_color)
    st.generate_normals()
    var mesh := MeshInstance3D.new()
    mesh.mesh = st.commit()
    var mat := StandardMaterial3D.new()
    mat.albedo_color = roof_color
    mat.roughness = 0.9
    mesh.material_override = mat
    root.add_child(mesh)

func _facade_windows(root: Node3D, center: Vector2, size: Vector2, height: float, floor_height: float, glass_color: Color, panel_grid: bool) -> void:
    var floors := clampi(int(height / floor_height), 1, 25)
    var count := clampi(int(size.x / 3.2), 2, 14)
    for floor in range(floors):
        var y := floor * floor_height + 1.5
        if y >= height - 0.6: break
        for col in range(count):
            var x := center.x - size.x * 0.5 + (col + 0.5) * size.x / count
            var window := _detail_box("Window",Vector3(x,y,center.y+size.y*0.5+0.035),Vector3(1.25,1.35,0.07),glass_color)
            var glass_material := window.material_override as StandardMaterial3D
            glass_material.metallic = 0.85
            glass_material.roughness = 0.08
            root.add_child(window)
            if panel_grid:
                var seam := _detail_box("PanelSeam",Vector3(x+size.x/(count*2.0),y,center.y+size.y*0.5+0.02),Vector3(0.035,2.7,0.025),Color(0.37,0.39,0.38))
                root.add_child(seam)

func _balconies(root: Node3D, center: Vector2, size: Vector2, height: float, glazed: bool) -> void:
    var floors := clampi(int(height / 3.0), 1, 25)
    var count := clampi(int(size.x / 7.0), 1, 7)
    for floor in range(1, floors):
        for col in range(count):
            if (floor + col) % 2 == 1: continue
            var x := center.x-size.x*0.5+(col+0.5)*size.x/count
            var balcony := _detail_box("Loggia",Vector3(x,floor*3.0,center.y+size.y*0.5+0.38),Vector3(2.4,0.13,0.75),Color(0.35,0.38,0.37))
            root.add_child(balcony)
            if glazed:
                var glass := _detail_box("BalconyGlass",Vector3(x,floor*3.0+0.72,center.y+size.y*0.5+0.68),Vector3(2.35,1.25,0.045),Color(0.18,0.3,0.37))
                var material := glass.material_override as StandardMaterial3D
                material.metallic = 0.85
                material.roughness = 0.08
                material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
                material.albedo_color.a = 0.55
                root.add_child(glass)

func _roof_utility(root: Node3D, center: Vector2, size: Vector2, height: float) -> void:
    var unit := _detail_box("RoofLiftCore",Vector3(center.x,height+1.2,center.y),Vector3(minf(size.x*0.2,4.0),2.4,minf(size.y*0.2,4.0)),Color(0.46,0.47,0.45))
    root.add_child(unit)

func _shopfront(root: Node3D, center: Vector2, size: Vector2) -> void:
    var glass := _detail_box("GroundFloorShopfront",Vector3(center.x,1.7,center.y+size.y*0.5+0.06),Vector3(size.x*0.55,2.5,0.1),Color(0.1,0.25,0.31))
    root.add_child(glass)

func _entry(root: Node3D, center: Vector2, size: Vector2) -> void:
    root.add_child(_detail_box("PublicEntrance",Vector3(center.x,1.1,center.y+size.y*0.5+0.3),Vector3(minf(size.x*0.25,5.0),2.2,0.6),Color(0.27,0.3,0.3)))

func _garage_bays(root: Node3D, center: Vector2, size: Vector2, height: float) -> void:
    var count := clampi(int(size.x/3.2),1,18)
    for i in range(count):
        var x := center.x-size.x*0.5+(i+0.5)*size.x/count
        root.add_child(_detail_box("GarageDoor",Vector3(x,1.1,center.y+size.y*0.5+0.08),Vector3(size.x/count*0.82,2.1,0.12),Color(0.22,0.27,0.28)))

func _detail_box(label: String, pos: Vector3, dims: Vector3, color: Color) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.name = label
    var mesh := BoxMesh.new()
    mesh.size = dims
    node.mesh = mesh
    var mat := StandardMaterial3D.new()
    mat.albedo_color = color
    mat.roughness = 0.72
    mat.uv1_triplanar = true
    mat.uv1_world_triplanar = true
    mat.uv1_scale = Vector3(0.35, 0.35, 0.35)
    node.material_override = mat
    node.position = pos
    return node

func _build_road(coords: Array, props: Dictionary) -> void:
    if coords.size() < 2: return
    var highway := str(props.get("highway", "residential"))
    var width := float(props.get("width", 0.0))
    if width <= 0.0:
        width = float(STREET_WIDTHS.get(highway, 4.0))
        var lanes := int(props.get("lanes", 0))
        if lanes > 0: width = maxf(width, lanes * 3.2)
    width = clampf(width, 1.2, 26.0)
    var points := PackedVector2Array()
    for c in coords:
        var p := gps_to_world(float(c[0]), float(c[1]))
        points.append(Vector2(p.x,p.z))
    var road_mesh := _ribbon(points,width,0.025)
    if road_mesh:
        road_mesh.name = "Road_" + str(props.get("name", highway))
        road_mesh.add_to_group("winter_surface")
        var mat: StandardMaterial3D
        var loader := get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
        if loader:
            mat = loader.load_pbr_material("asphalt", Color(0.16,0.18,0.19), 0.94, 1.25)
        else:
            mat = StandardMaterial3D.new()
            mat.albedo_color = Color(0.105,0.12,0.125)
            mat.roughness = 0.96
            mat.uv1_triplanar = true
            mat.uv1_world_triplanar = true
            mat.uv1_scale = Vector3(0.35, 0.35, 0.35)
        road_mesh.material_override = mat
        add_child(road_mesh)
        _road_edges(points,width)
        _sidewalks(points,width)
        if highway in ["primary","secondary","trunk"]:
            _road_markings(points,width)

func _ribbon(points: PackedVector2Array,width: float,y: float) -> MeshInstance3D:
    var st := SurfaceTool.new()
    st.begin(Mesh.PRIMITIVE_TRIANGLES)
    for i in range(points.size()-1):
        var a := points[i]
        var b := points[i+1]
        var dir := (b-a).normalized()
        if dir.length_squared() < 0.001: continue
        var n := Vector2(-dir.y,dir.x)*width*0.5
        var a1 := Vector3(a.x+n.x,y,a.y+n.y)
        var a2 := Vector3(a.x-n.x,y,a.y-n.y)
        var b1 := Vector3(b.x+n.x,y,b.y+n.y)
        var b2 := Vector3(b.x-n.x,y,b.y-n.y)
        _add_triangle(st,a1,a2,b2,Color.WHITE)
        _add_triangle(st,a1,b2,b1,Color.WHITE)
    st.generate_normals()
    var mesh := MeshInstance3D.new()
    mesh.mesh = st.commit()
    return mesh

func _road_edges(points: PackedVector2Array,width: float) -> void:
    for side in [-1.0,1.0]:
        var edge_points := PackedVector2Array()
        for i in range(points.size()):
            var tangent: Vector2 = (points[mini(i+1,points.size()-1)]-points[maxi(i-1,0)]).normalized()
            var normal: Vector2 = Vector2(-tangent.y,tangent.x)*side*(width*0.5+0.16)
            edge_points.append(points[i]+normal)
        for i in range(edge_points.size()-1):
            _line_box("Curb",edge_points[i],edge_points[i+1],0.22,0.16,Color(0.48,0.49,0.46))

func _sidewalks(points: PackedVector2Array,width: float) -> void:
    for side in [-1.0,1.0]:
        var sidewalk_points:=PackedVector2Array()
        for i in range(points.size()):
            var tangent: Vector2=(points[mini(i+1,points.size()-1)]-points[maxi(i-1,0)]).normalized()
            var normal: Vector2=Vector2(-tangent.y,tangent.x)*side*(width*0.5+0.95)
            sidewalk_points.append(points[i]+normal)
        var sidewalk=_ribbon(sidewalk_points,1.25,0.018)
        if sidewalk:
            var mat:=StandardMaterial3D.new()
            mat.albedo_color=Color(0.42,0.43,0.40)
            mat.roughness=0.95
            sidewalk.material_override=mat
            sidewalk.name="Sidewalk"
            add_child(sidewalk)

func _road_markings(points: PackedVector2Array,width: float) -> void:
    if width < 7.0: return
    for i in range(0,points.size()-1,3):
        var a := points[i]
        var b := points[i+1]
        _line_box("LaneMarking",a,b,0.11,0.035,Color(0.82,0.78,0.57))

func _line_box(label: String,a: Vector2,b: Vector2,width: float,height: float,color: Color) -> void:
    var delta := b-a
    if delta.length() < 0.1: return
    var node := _detail_box(label,Vector3((a.x+b.x)*0.5,height*0.5,(a.y+b.y)*0.5),Vector3(width,height,delta.length()),color)
    node.rotation.y = -atan2(delta.x,delta.y)
    add_child(node)

func _build_waterway(coords: Array, props: Dictionary) -> void:
    var points := PackedVector2Array()
    for c in coords:
        var p := gps_to_world(float(c[0]),float(c[1]))
        points.append(Vector2(p.x,p.z))
    var width := float(props.get("width",12.0))
    var water := _ribbon(points,maxf(width,3.0),-0.18)
    if water:
        water.name = "Waterway_" + str(props.get("name","channel"))
        var mat := StandardMaterial3D.new()
        mat.albedo_color = Color(0.045,0.22,0.31)
        mat.roughness = 0.16
        mat.metallic = 0.12
        water.material_override = mat
        add_child(water)

func _build_land_feature(feature: Dictionary) -> void:
    var props: Dictionary = feature.get("properties",{})
    var geom: Dictionary = feature.get("geometry",{})
    var coords=geom.get("coordinates",[])
    if props.get("leisure") == "playground":
        if geom.get("type") == "Polygon" and not coords.is_empty():
            var playground_poly:=PackedVector2Array()
            var center:=Vector2.ZERO
            for c in coords[0]:
                var p:=gps_to_world(float(c[0]),float(c[1]))
                playground_poly.append(Vector2(p.x,p.z))
                center+=Vector2(p.x,p.z)
            if playground_poly.size()>3 and playground_poly[0].distance_to(playground_poly[-1])<0.01: playground_poly.remove_at(playground_poly.size()-1)
            center/=maxf(1.0,float(playground_poly.size()))
            var triangles=Geometry2D.triangulate_polygon(playground_poly)
            if not triangles.is_empty():
                add_child(_polygon_surface(playground_poly,triangles,0.015,0.03,"playground"))
                add_child(_detail_box("PlaygroundClimber",Vector3(center.x,0.8,center.y),Vector3(3.0,1.6,2.2),Color(0.82,0.42,0.12)))
        return
    if props.get("landuse") in ["grass","forest"] or props.get("natural") in ["wood","scrub"]:
        if geom.get("type") == "Polygon" and not coords.is_empty():
            var green_poly:=PackedVector2Array()
            for c in coords[0]:
                var p:=gps_to_world(float(c[0]),float(c[1]))
                green_poly.append(Vector2(p.x,p.z))
            if green_poly.size()>3 and green_poly[0].distance_to(green_poly[-1])<0.01: green_poly.remove_at(green_poly.size()-1)
            var green_triangles=Geometry2D.triangulate_polygon(green_poly)
            if not green_triangles.is_empty(): add_child(_polygon_surface(green_poly,green_triangles,0.012,0.025,"green"))
        return
    if props.get("natural") == "water" or props.has("water"):
        
        if geom.get("type")=="Polygon" and not coords.is_empty():
            var poly:=PackedVector2Array()
            for c in coords[0]:
                var p:=gps_to_world(float(c[0]),float(c[1]))
                poly.append(Vector2(p.x,p.z))
            if poly.size()>3 and poly[0].distance_to(poly[-1])<0.01: poly.remove_at(poly.size()-1)
            var tris=Geometry2D.triangulate_polygon(poly)
            if not tris.is_empty():
                var water_mesh=_polygon_surface(poly,tris,-0.25,-0.15,"water")
                add_child(water_mesh)

func _build_crossing(coords: Array,props: Dictionary) -> void:
    if coords.size()<2: return
    var p:=gps_to_world(float(coords[0]),float(coords[1]))
    for i in range(6):
        var stripe=_detail_box("PedestrianCrossing",p+Vector3((i-2.5)*0.72,0.045,0),Vector3(0.42,0.035,4.0),Color(0.88,0.88,0.82))
        add_child(stripe)

func _build_tree(coords: Array,props: Dictionary) -> void:
    if coords.size()<2: return
    var p:=gps_to_world(float(coords[0]),float(coords[1]))
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    var tree: Node3D
    if loader: tree=loader.instantiate_model_or_fallback("tree")
    else: tree=Node3D.new()
    tree.name="OSM_Tree_"+str(props.get("osm_id",""))
    tree.position=p
    tree.scale=Vector3.ONE*0.72
    add_child(tree)

func _build_bus_stop(coords: Array,props: Dictionary) -> void:
    if coords.size()<2: return
    var p:=gps_to_world(float(coords[0]),float(coords[1]))
    var post:=_detail_box("BusStop",p+Vector3(0,1.1,0),Vector3(0.16,2.2,0.16),Color(0.2,0.34,0.38))
    add_child(post)
    var sign:=Label3D.new()
    sign.text=str(props.get("name","BUS"))
    sign.position=p+Vector3(0,2.3,0)
    add_child(sign)


func _maybe_build_interior(poly: PackedVector2Array, height: float, style: String, props: Dictionary) -> void:
    if generated_interiors >= MAX_GENERATED_INTERIORS or height < 7.0:
        return
    var area := 0.0
    var center := Vector2.ZERO
    for i in range(poly.size()):
        var a := poly[i]
        var b := poly[(i + 1) % poly.size()]
        area += a.x * b.y - b.x * a.y
        center += a
    area = absf(area) * 0.5
    center /= float(maxi(1, poly.size()))
    var building_type := str(props.get("building", ""))
    if area < 210.0 and building_type not in ["apartments", "residential", "school", "public", "commercial", "retail"]:
        return
    if area < 320.0:
        return
    var interior_script := load("res://scripts/world/InteriorComplexBuilder.gd")
    if interior_script == null:
        return
    var interior := interior_script.new() as Node3D
    interior.name = "ShlyuzInterior_%02d_%s" % [generated_interiors, str(props.get("addr:housenumber", "building"))]
    add_child(interior)
    interior.call("build_sector", Vector3(center.x, 0.0, center.y), "SHLYUZ_%02d" % generated_interiors)
    interior.set_meta("source_osm_properties", props)
    interior.set_meta("source_footprint_area_m2", area)
    interior.set_meta("source_building_height_m", height)
    interior.set_meta("architecture_style", style)
    generated_interiors += 1
