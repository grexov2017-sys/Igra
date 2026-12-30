extends Control
class_name BlackTideGPS
signal destination_selected(world_position: Vector3)
var full_screen=false
var destination=Vector2(0.72,0.28)
var map_size=Vector2(220,220)
var world_origin=Vector3(-110,0,-110)
var road_lines: Array[PackedVector2Array]=[]
var graph: Array=[]
var graph_positions: Array[Vector2]=[]
var route_points: PackedVector2Array=PackedVector2Array()
var map_bounds={"south":54.8475,"west":83.0465,"north":54.8635,"east":83.0705}
var map_center={"lat":54.8555,"lon":83.0585}
func _ready() -> void:
    mouse_filter=Control.MOUSE_FILTER_STOP
    custom_minimum_size=Vector2(210,170)
    _load_osm_roads()
    set_full_screen(false)
func _load_osm_roads() -> void:
    var path="res://data/shlyuz-novosibirsk.json"
    if not FileAccess.file_exists(path): return
    var data=JSON.parse_string(FileAccess.get_file_as_string(path))
    if not data is Dictionary: return
    map_bounds=data.get("bbox",map_bounds)
    map_center=data.get("center",map_center)
    var index_by_key={}
    for feature in data.get("features",[]):
        var props: Dictionary=feature.get("properties",{})
        var geom: Dictionary=feature.get("geometry",{})
        if geom.get("type","")!="LineString" or not props.has("highway"): continue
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
            for i in range(ids.size()-1):
                var a=int(ids[i])
                var b=int(ids[i+1])
                var weight=graph_positions[a].distance_to(graph_positions[b])
                graph[a].append([b,weight])
                graph[b].append([a,weight])
func _draw() -> void:
    draw_rect(Rect2(Vector2.ZERO,size),Color(0.025,0.055,0.06,0.96),true)
    for line in road_lines:
        var screen=PackedVector2Array()
        for p in line: screen.append(p*size)
        draw_polyline(screen,Color(0.48,0.55,0.52),maxf(1.0,size.x/240.0),true)
    if road_lines.is_empty():
        for i in range(5):
            var x=size.x*float(i+1)/6.0
            draw_line(Vector2(x,0),Vector2(x,size.y),Color(0.18,0.28,0.27),1)
            draw_line(Vector2(0,x),Vector2(size.x,x),Color(0.18,0.28,0.27),1)
    if route_points.size()>1:
        draw_polyline(route_points,Color(0.12,0.86,0.96),maxf(2.0,size.x/100.0),true)
    draw_circle(size*0.5,5,Color(0.25,0.95,0.48))
    draw_circle(destination*size,5,Color(1.0,0.62,0.12))
    draw_string(ThemeDB.fallback_font,Vector2(7,size.y-7),"© OpenStreetMap contributors",HORIZONTAL_ALIGNMENT_LEFT,-1,10,Color(0.9,0.93,0.9))
func _gui_input(event: InputEvent) -> void:
    if event is InputEventMouseButton and event.pressed:
        if not full_screen: set_full_screen(true)
        else: _select_point(event.position)
    elif event is InputEventScreenTouch and event.pressed:
        if not full_screen: set_full_screen(true)
        else: _select_point(event.position)
func _select_point(point: Vector2) -> void:
    destination=Vector2(clampf(point.x/maxf(size.x,1),0,1),clampf(point.y/maxf(size.y,1),0,1))
    _build_route()
    var world=world_origin+Vector3(destination.x*map_size.x,0,destination.y*map_size.y)
    destination_selected.emit(world)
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
        route_points=PackedVector2Array([size*0.5,destination*size])
        return
    var start=_nearest_node(Vector2(0.5,0.5))
    var goal=_nearest_node(destination)
    if start<0 or goal<0:
        route_points=PackedVector2Array([size*0.5,destination*size])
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
    for idx in path: route_points.append(graph_positions[idx]*size)
    if route_points.size()<2: route_points=PackedVector2Array([size*0.5,destination*size])
func set_full_screen(enabled: bool) -> void:
    full_screen=enabled
    if enabled:
        set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
        z_index=100
    else:
        set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
        position=Vector2(-14,92)
        size=Vector2(220,180)
        z_index=10
    queue_redraw()
