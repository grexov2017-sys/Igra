extends Node3D
class_name BlackTideOSMBuilder
func build_snapshot() -> bool:
    var path="res://data/shlyuz-novosibirsk.json"
    if not FileAccess.file_exists(path): return false
    var data=JSON.parse_string(FileAccess.get_file_as_string(path))
    if not data is Dictionary or data.get("features",[]).size()<5: return false
    var center=data.get("center",{"lat":54.8555,"lon":83.0585})
    var bbox=data.get("bbox",{"south":54.8475,"west":83.0465,"north":54.8635,"east":83.0705})
    var sx=220.0/maxf(0.001,float(bbox.east)-float(bbox.west))
    var sz=220.0/maxf(0.001,float(bbox.north)-float(bbox.south))
    var buildings=0
    var roads=0
    for feature in data.features:
        var props: Dictionary=feature.get("properties",{})
        var geom: Dictionary=feature.get("geometry",{})
        var coords=geom.get("coordinates",[])
        if geom.get("type","")=="Polygon" and props.has("building") and not coords.is_empty():
            var low=Vector2(INF,INF)
            var high=Vector2(-INF,-INF)
            for point in coords[0]:
                var p=Vector2((float(point[0])-float(center.lon))*sx,-(float(point[1])-float(center.lat))*sz)
                low=low.min(p)
                high=high.max(p)
            var floors=clampi(int(props.get("levels",3)),1,15)
            var height=maxf(3.0,float(props.get("height",floors*2.8)))
            _box("OSM_Building",Vector3((low.x+high.x)*0.5,height*0.5,(low.y+high.y)*0.5),Vector3(clampf(high.x-low.x,2,24),height,clampf(high.y-low.y,2,24)),Color(0.42,0.45,0.43))
            buildings+=1
        elif geom.get("type","")=="LineString" and (props.has("highway") or props.has("waterway")):
            var width=4.0 if str(props.get("highway","")) in ["primary","secondary","tertiary","trunk"] else 1.7
            for i in range(coords.size()-1):
                var a=Vector3((float(coords[i][0])-float(center.lon))*sx,-0.02,-(float(coords[i][1])-float(center.lat))*sz)
                var b=Vector3((float(coords[i+1][0])-float(center.lon))*sx,-0.02,-(float(coords[i+1][1])-float(center.lat))*sz)
                if a.distance_to(b)>0.2:
                    var road=_box("OSM_Road", (a+b)*0.5,Vector3(width,0.08,a.distance_to(b)),Color(0.13,0.15,0.16))
                    road.look_at(Vector3(b.x,road.position.y,b.z),Vector3.UP)
                    roads+=1
    print("OSM Shlyuz loaded: ",buildings," buildings / ",roads," road segments; © OpenStreetMap contributors")
    return buildings+roads>0
func _box(label: String,pos: Vector3,size: Vector3,color: Color) -> MeshInstance3D:
    var node=MeshInstance3D.new()
    node.name=label
    var mesh=BoxMesh.new()
    mesh.size=size
    node.mesh=mesh
    var mat=StandardMaterial3D.new()
    mat.albedo_color=color
    mat.roughness=0.9
    node.material_override=mat
    node.position=pos
    add_child(node)
    return node
