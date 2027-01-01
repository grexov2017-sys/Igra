extends Control
class_name BlackTideGPS
signal destination_selected(world_position: Vector3)
var full_screen=false
var destination=Vector2(0.72,0.28)
var map_size=Vector2(220,220)
var world_origin=Vector3(-110,0,-110)
var road_lines: Array[PackedVector2Array]=[]
var building_polygons: Array[PackedVector2Array]=[]
var street_labels: Array[Dictionary]=[]
var address_records: Array[Dictionary]=[]
var search_field: LineEdit
var selected_address=""
var graph: Array=[]
var graph_positions: Array[Vector2]=[]
var route_points: PackedVector2Array=PackedVector2Array()
var enemy_world_positions: Array[Vector3] = []
var map_bounds={"south":54.8475,"west":83.0465,"north":54.8635,"east":83.0705}
var map_center={"lat":54.8555,"lon":83.0585}
var projected_width=0.0
var projected_height=0.0
func _ready() -> void:
    mouse_filter=Control.MOUSE_FILTER_STOP
    custom_minimum_size=Vector2(210,170)
    _load_osm_roads()
    search_field=LineEdit.new()
    search_field.placeholder_text="Адрес: улица, дом"
    search_field.anchor_left=0.12
    search_field.anchor_right=0.88
    search_field.anchor_top=0.025
    search_field.anchor_bottom=0.085
    search_field.visible=false
    search_field.z_index=110
    search_field.text_submitted.connect(_select_address)
    add_child(search_field)
    set_full_screen(false)
func _load_osm_roads() -> void:
    var path="res://data/shlyuz-novosibirsk.json"
    if not FileAccess.file_exists(path): return
    var data=JSON.parse_string(FileAccess.get_file_as_string(path))
    if not data is Dictionary: return
    map_bounds=data.get("bbox",map_bounds)
    map_center=data.get("center",map_center)
    projected_width=(float(map_bounds.east)-float(map_bounds.west))*111320.0*cos(deg_to_rad(54.8555))
    projected_height=(float(map_bounds.north)-float(map_bounds.south))*110574.0
    var index_by_key={}
    for feature in data.get("features",[]):
        var props: Dictionary=feature.get("properties",{})
        var geom: Dictionary=feature.get("geometry",{})
        var geometry_type=str(geom.get("type",""))
        if props.has("building") and (geometry_type=="Polygon" or geometry_type=="MultiPolygon"):
            var rings=[]
            var raw=geom.get("coordinates",[])
            if geometry_type=="Polygon":
                if not raw.is_empty(): rings.append(raw[0])
            else:
                for polygon in raw:
                    if polygon is Array and not polygon.is_empty(): rings.append(polygon[0])
            for ring in rings:
                var shape=PackedVector2Array()
                var center=Vector2.ZERO
                for point in ring:
                    var normalized=Vector2((float(point[0])-float(map_bounds.west))/maxf(0.000001,float(map_bounds.east)-float(map_bounds.west)),(float(map_bounds.north)-float(point[1]))/maxf(0.000001,float(map_bounds.north)-float(map_bounds.south)))
                    shape.append(normalized)
                    center+=normalized
                if shape.size()>3:
                    if shape[0].distance_to(shape[-1])<0.00001: shape.remove_at(shape.size()-1)
                    center/=float(shape.size())
                    building_polygons.append(shape)
                    var street=str(props.get("addr:street",""))
                    var number=str(props.get("addr:housenumber",""))
                    if street!="" or number!="":
                        address_records.append({"point":center,"street":street,"number":number,"label":(street+" "+number).strip_edges()})
        if geometry_type!="LineString" or not props.has("highway"): continue
        var line=PackedVector2Array()
        var ids=[]
        for point in geom.get("coordinates",[]):
            var normalized=Vector2((float(point[0])-float(map_bounds.west))/maxf(0.000001,float(map_bounds.east)-float(map_bounds.west)),(float(map_bounds.north)-float(point[1]))/maxf(0.000001,float(map_bounds.north)-float(map_bounds.south)))
            line.append(normalized)
            var key="%d:%d"%[roundi(normalized.x*10000),roundi(normalized.y*10000)]
            var idx=int(index_by_key.get(key,-1))
            if idx<0:
                idx=graph_positions.size()
                index_by_key[key]=idx
                graph_positions.append(normalized)
                graph.append([])
            ids.append(idx)
        if line.size()>1:
            road_lines.append(line)
            var road_name=str(props.get("name",""))
            if road_name!="" and line.size()>1:
                street_labels.append({"point":(line[0]+line[line.size()/2])*0.5,"name":road_name})
            for i in range(ids.size()-1):
                var a=int(ids[i])
                var b=int(ids[i+1])
                var pa=graph_positions[a]
                var pb=graph_positions[b]
                var dx=(pb.x-pa.x)*(float(map_bounds.east)-float(map_bounds.west))*111320.0*cos(deg_to_rad(54.8555))
                var dz=(pb.y-pa.y)*(float(map_bounds.north)-float(map_bounds.south))*110574.0
                var weight=Vector2(dx,dz).length()
                graph[a].append([b,weight])
                graph[b].append([a,weight])
func _draw() -> void:
    draw_rect(Rect2(Vector2.ZERO,size),Color(0.025,0.055,0.06,0.96),true)
    for polygon in building_polygons:
        var outline=PackedVector2Array()
        for p in polygon: outline.append(_to_screen(p))
        if outline.size()>=3:
            draw_colored_polygon(outline,Color(0.34,0.39,0.36,0.52))
            draw_polyline(outline,Color(0.62,0.67,0.61,0.85),maxf(0.7,size.x/420.0),true)
    for line in road_lines:
        var screen=PackedVector2Array()
        for p in line: screen.append(_to_screen(p))
        draw_polyline(screen,Color(0.48,0.55,0.52),maxf(1.0,size.x/240.0),true)
    if road_lines.is_empty():
        for i in range(5):
            var x=size.x*float(i+1)/6.0
            draw_line(Vector2(x,0),Vector2(x,size.y),Color(0.18,0.28,0.27),1)
            draw_line(Vector2(0,x),Vector2(size.x,x),Color(0.18,0.28,0.27),1)
    # Dense street labels are only useful on the expanded GPS map.
    if full_screen:
        for street in street_labels:
            var at: Vector2=_to_screen(street.point)
            if at.x>24 and at.x<size.x-24 and at.y>28 and at.y<size.y-24:
                draw_string(ThemeDB.fallback_font,at,str(street.name),HORIZONTAL_ALIGNMENT_CENTER,-1,13,Color(0.86,0.9,0.84))
    for address in address_records:
        if address.label==selected_address:
            draw_circle(_to_screen(address.point),6,Color(1.0,0.78,0.16))
    if route_points.size()>1:
        draw_polyline(route_points,Color(0.12,0.86,0.96),maxf(2.0,size.x/100.0),true)
    for enemy_position in enemy_world_positions:
        var enemy_norm := _world_to_normalized(enemy_position)
        draw_circle(_to_screen(enemy_norm),maxf(4.0,size.x/48.0),Color(1.0,0.16,0.12,0.9))
        draw_arc(_to_screen(enemy_norm),maxf(7.0,size.x/35.0),0.0,TAU,24,Color(1.0,0.35,0.2,0.8),1.5,true)
    var center_norm=Vector2((83.0585-float(map_bounds.west))/maxf(0.000001,float(map_bounds.east)-float(map_bounds.west)),(float(map_bounds.north)-54.8555)/maxf(0.000001,float(map_bounds.north)-float(map_bounds.south)))
    draw_circle(_to_screen(center_norm),5,Color(0.25,0.95,0.48))
    draw_circle(_to_screen(destination),5,Color(1.0,0.62,0.12))
    draw_string(ThemeDB.fallback_font,Vector2(7,size.y-7),"© OpenStreetMap contributors",HORIZONTAL_ALIGNMENT_LEFT,-1,10,Color(0.9,0.93,0.9))
func _gui_input(event: InputEvent) -> void:
    if event is InputEventMouseButton and event.pressed:
        if not full_screen: set_full_screen(true)
        else: _select_point(event.position)
    elif event is InputEventScreenTouch and event.pressed:
        if not full_screen: set_full_screen(true)
        else: _select_point(event.position)
func _select_point(point: Vector2) -> void:
    destination=_from_screen(point)
    _build_route()
    destination_selected.emit(_normalized_to_world(destination))
    queue_redraw()
func _nearest_node(point: Vector2) -> int:
    var best=-1
    var distance=INF
    for i in range(graph_positions.size()):
        var d=graph_positions[i].distance_to(point)
        if d<distance:
            distance=d
            best=i
    return best
func _build_route() -> void:
    route_points=PackedVector2Array()
    if graph.is_empty():
        route_points=PackedVector2Array([_to_screen(_center_normalized()),_to_screen(destination)])
        return
    var start=_nearest_node(_center_normalized())
    var goal=_nearest_node(destination)
    if start<0 or goal<0:
        route_points=PackedVector2Array([_to_screen(_center_normalized()),_to_screen(destination)])
        return
    var distances=[]
    var previous=[]
    var visited=[]
    for i in range(graph.size()):
        distances.append(INF)
        previous.append(-1)
        visited.append(false)
    distances[start]=0.0
    for _step in range(graph.size()):
        var current=-1
        var best=INF
        for i in range(graph.size()):
            if not visited[i] and distances[i]<best:
                best=distances[i]
                current=i
        if current<0 or current==goal: break
        visited[current]=true
        for edge in graph[current]:
            var next=int(edge[0])
            var candidate=distances[current]+float(edge[1])
            if candidate<distances[next]:
                distances[next]=candidate
                previous[next]=current
    if distances[goal]==INF:
        route_points=PackedVector2Array([size*0.5,destination*size])
        return
    var path=[]
    var node=goal
    while node>=0:
        path.push_front(node)
        if node==start: break
        node=previous[node]
    for idx in path: route_points.append(_to_screen(graph_positions[idx]))
    if route_points.size()<2: route_points=PackedVector2Array([_to_screen(_center_normalized()),_to_screen(destination)])
func set_full_screen(enabled: bool) -> void:
    full_screen=enabled
    if enabled:
        set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
        z_index=100
        if is_instance_valid(search_field): search_field.visible=true
    else:
        set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
        position=Vector2(-14,92)
        size=Vector2(220,180)
        z_index=10
        if is_instance_valid(search_field): search_field.visible=false
    queue_redraw()

func _select_address(query: String) -> void:
    var needle=query.strip_edges().to_lower()
    if needle.is_empty(): return
    var best=-1
    for i in range(address_records.size()):
        var label=str(address_records[i].label).to_lower()
        if label.contains(needle) or needle.contains(label):
            best=i
            break
    if best<0:
        for i in range(address_records.size()):
            var street=str(address_records[i].street).to_lower()
            if street.contains(needle):
                best=i
                break
    if best<0: return
    var record: Dictionary=address_records[best]
    destination=record.point
    selected_address=record.label
    _build_route()
    destination_selected.emit(_normalized_to_world(destination))
    search_field.text=record.label
    queue_redraw()

func _center_normalized() -> Vector2:
    return Vector2((83.0585-float(map_bounds.west))/maxf(0.000001,float(map_bounds.east)-float(map_bounds.west)),(float(map_bounds.north)-54.8555)/maxf(0.000001,float(map_bounds.north)-float(map_bounds.south)))

func _to_screen(point: Vector2) -> Vector2:
    var map_scale=minf(size.x/maxf(projected_width,1.0),size.y/maxf(projected_height,1.0))
    var drawn=Vector2(projected_width,projected_height)*map_scale
    var offset=(size-drawn)*0.5
    return offset+Vector2(point.x*projected_width,point.y*projected_height)*map_scale

func _from_screen(point: Vector2) -> Vector2:
    var map_scale=minf(size.x/maxf(projected_width,1.0),size.y/maxf(projected_height,1.0))
    var drawn=Vector2(projected_width,projected_height)*map_scale
    var offset=(size-drawn)*0.5
    var p=(point-offset)/maxf(map_scale,0.000001)
    return Vector2(clampf(p.x/maxf(projected_width,1.0),0,1),clampf(p.y/maxf(projected_height,1.0),0,1))

func _normalized_to_world(point: Vector2) -> Vector3:
    var lon=float(map_bounds.west)+point.x*(float(map_bounds.east)-float(map_bounds.west))
    var lat=float(map_bounds.north)-point.y*(float(map_bounds.north)-float(map_bounds.south))
    return Vector3((lon-83.0585)*111320.0*cos(deg_to_rad(54.8555)),0.0,-(lat-54.8555)*110574.0)

func set_enemy_positions(positions: Array[Vector3]) -> void:
    enemy_world_positions.clear()
    for position in positions:
        enemy_world_positions.append(position)
    queue_redraw()

func clear_enemy_positions() -> void:
    enemy_world_positions.clear()
    queue_redraw()

func _world_to_normalized(world_position: Vector3) -> Vector2:
    var longitude: float = 83.0585 + world_position.x / (111320.0*cos(deg_to_rad(54.8555)))
    var latitude: float = 54.8555 - world_position.z / 110574.0
    var normalized_x: float = (longitude-float(map_bounds.west))/maxf(0.000001,float(map_bounds.east)-float(map_bounds.west))
    var normalized_y: float = (float(map_bounds.north)-latitude)/maxf(0.000001,float(map_bounds.north)-float(map_bounds.south))
    return Vector2(normalized_x,normalized_y)
