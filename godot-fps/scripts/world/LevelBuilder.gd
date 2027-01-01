extends Node3D
class_name BlackTideLevel
const COLORS={"shlyuz":[Color(0.34,0.39,0.35),Color(0.43,0.45,0.43)],"harbor":[Color(0.25,0.31,0.34),Color(0.37,0.39,0.38)],"desert":[Color(0.55,0.43,0.28),Color(0.62,0.52,0.36)],"snow":[Color(0.57,0.66,0.69),Color(0.42,0.49,0.53)],"rooftops":[Color(0.28,0.32,0.34),Color(0.43,0.44,0.43)],"factory":[Color(0.31,0.34,0.32),Color(0.42,0.39,0.33)],"night_dock":[Color(0.10,0.16,0.22),Color(0.23,0.28,0.30)],"range":[Color(0.35,0.43,0.31),Color(0.43,0.44,0.37)],"bunker":[Color(0.23,0.26,0.27),Color(0.34,0.36,0.35)]}
var rng=RandomNumberGenerator.new()
var _building_index := 0
func build(map_id: String) -> void:
    rng.seed=hash(map_id)
    _building_index = 0
    var palette: Array=COLORS.get(map_id,COLORS.shlyuz)
    if map_id=="factory":
        var interior_path := "res://assets/models/environment/black_tide_industrial_interior.glb"
        if ResourceLoader.exists(interior_path):
            var interior_scene := load(interior_path) as PackedScene
            if interior_scene != null:
                var interior := interior_scene.instantiate()
                interior.name = "BLACK_TIDE_Authored_Industrial_Interior"
                interior.set_meta("art_pipeline", "Blender 4.x/5.x / authored modular GLB")
                interior.set_meta("lod1_resource", "res://assets/models/environment/black_tide_industrial_interior_lod1.glb")
                interior.set_meta("collision_resource", "res://assets/models/environment/black_tide_industrial_interior_collision.glb")
                add_child(interior)
                _integrate_factory_lod_and_collision(interior)
                return
    if map_id=="shlyuz":
        # Compact playable fallback for when the detailed OSM snapshot is absent.
        # The previous branch returned after creating a kilometre-scale empty slab.
        _box("ShlyuzGround",Vector3(0,-0.6,0),Vector3(220,1,220),palette[0],true)
        _build_shlyuz(palette)
        for i in range(12):
            var x := -90.0 + float(i % 4) * 60.0
            var z := -72.0 + float(i / 4) * 48.0
            _box("ShlyuzStreetMarking_%02d" % i,Vector3(x,0.015,z),Vector3(2.2,0.025,7.0),Color("#d5c9a0"),false)
        return
    _box("Ground",Vector3(0,-0.6,0),Vector3(220,1,220),palette[0],true)
    for z in range(5):
        for x in range(5):
            var h=rng.randf_range(6,18)
            _building(Vector3(-76+x*38,h/2,-76+z*38),Vector3(20,h,18),palette[1],5)
    if map_id=="harbor" or map_id=="night_dock":
        _box("HarborWater",Vector3(0,-0.35,-92),Vector3(220,0.25,30),Color(0.08,0.25,0.34),false)
        for i in range(8): _box("Container",Vector3(-82+i*23,2.4,15),Vector3(19,4.8,8),Color(0.27,0.36,0.38),true)
    if map_id=="bunker": _box("BunkerCeiling",Vector3(0,18,0),Vector3(220,1,220),palette[1],true)
    for i in range(30):
        var p=Vector3(rng.randf_range(-95,95),0.7,rng.randf_range(-95,95))
        _box("Cover",p,Vector3(3,1.4,1),palette[1].darkened(0.3),true)
func _build_shlyuz(palette: Array) -> void:
    _box("Baltijskaya",Vector3(0,-0.05,0),Vector3(16,0.12,210),Color(0.12,0.14,0.15),false)
    _box("Sirenевaya",Vector3(-70,-0.05,0),Vector3(12,0.12,210),Color(0.12,0.14,0.15),false)
    _box("Truzhenikov",Vector3(70,-0.05,0),Vector3(12,0.12,210),Color(0.12,0.14,0.15),false)
    _box("Canal",Vector3(0,-0.35,-90),Vector3(220,0.2,25),Color(0.08,0.28,0.38),false)
    _box("UtynayaZavod",Vector3(78,-0.35,86),Vector3(65,0.2,48),Color(0.10,0.31,0.4),false)
    var streets=["БАЛТИЙСКАЯ","СИРЕНЕВАЯ","ТРУЖЕНИКОВ","БЕРДСКОЕ ШОССЕ"]
    for i in range(4):
        var sign=Label3D.new()
        sign.text=streets[i]
        sign.position=Vector3(-95+i*62,3.2,18)
        sign.font_size=48
        add_child(sign)
    for row in range(4):
        for col in range(5):
            if row==0 and col==2: continue
            var floors=rng.randi_range(4,10)
            var h=floors*2.8
            _building(Vector3(-88+col*42,h/2,-56+row*37),Vector3(23,h,19),palette[1],floors)
func _building(pos: Vector3,size: Vector3,color: Color,floors: int) -> void:
    _building_index += 1
    _box("ApartmentBlock_%02d" % _building_index,pos,size,color,true)
    for floor in range(maxi(1,floors)):
        _box("Window",pos+Vector3(0,-size.y/2+1.6+floor*2.8,size.z/2+0.04),Vector3(2.2,1.5,0.08),Color(0.12,0.2,0.25),false)
        _box("Balcony",pos+Vector3(size.x*0.3,-size.y/2+1.7+floor*2.8,size.z*0.56),Vector3(2.6,0.2,0.8),color.darkened(0.25),true)
func _box(label: String,pos: Vector3,size: Vector3,color: Color,solid:=false) -> void:
    var node: Node3D
    if solid:
        node=StaticBody3D.new()
        var c=CollisionShape3D.new()
        var shape=BoxShape3D.new()
        shape.size=size
        c.shape=shape
        node.add_child(c)
        node.set_meta("surface","concrete")
    else: node=MeshInstance3D.new()
    node.name=label
    var mesh=BoxMesh.new()
    mesh.size=size
    var mat=StandardMaterial3D.new()
    mat.albedo_color=color
    mat.roughness=0.82
    var asset_loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if asset_loader:
        if label.contains("Road") or label=="Ground":
            mat=asset_loader.load_pbr_material("aerial_asphalt_01")
        elif label.contains("ApartmentBlock"):
            mat=asset_loader.load_pbr_material("anti_slip_concrete")
    if node is MeshInstance3D:
        node.mesh=mesh
        node.material_override=mat
    else:
        var visual=MeshInstance3D.new()
        visual.mesh=mesh
        visual.material_override=mat
        node.add_child(visual)
    node.position=pos
    add_child(node)


func _integrate_factory_lod_and_collision(lod0_root: Node3D) -> void:
    _set_visibility_range_recursive(lod0_root, 0.0, 38.0)
    var lod1_path := "res://assets/models/environment/black_tide_industrial_interior_lod1.glb"
    var lod1_scene: PackedScene = load(lod1_path) as PackedScene if ResourceLoader.exists(lod1_path) else null
    if lod1_scene != null:
        var lod1_root := lod1_scene.instantiate() as Node3D
        if lod1_root != null:
            lod1_root.name = "BLACK_TIDE_Industrial_Interior_LOD1"
            _set_visibility_range_recursive(lod1_root, 38.0, 110.0)
            add_child(lod1_root)
    var collision_path := "res://assets/models/environment/black_tide_industrial_interior_collision.glb"
    var collision_scene: PackedScene = load(collision_path) as PackedScene if ResourceLoader.exists(collision_path) else null
    if collision_scene != null:
        var collision_root := collision_scene.instantiate()
        collision_root.name = "BLACK_TIDE_Industrial_Interior_Collision"
        if collision_root is Node3D:
            collision_root.visible = false
        add_child(collision_root)
        _build_mesh_collisions_recursive(collision_root)

func _set_visibility_range_recursive(parent: Node, range_begin: float, range_end: float) -> void:
    for child in parent.get_children():
        if child is GeometryInstance3D:
            child.visibility_range_begin = range_begin
            child.visibility_range_end = range_end
            child.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
        _set_visibility_range_recursive(child, range_begin, range_end)

func _build_mesh_collisions_recursive(parent: Node) -> void:
    for child in parent.get_children():
        if child is MeshInstance3D and child.mesh != null:
            var body := StaticBody3D.new()
            body.name = "%s_CollisionBody" % child.name
            body.transform = child.global_transform
            var shape_node := CollisionShape3D.new()
            shape_node.shape = child.mesh.create_trimesh_shape()
            if shape_node.shape != null:
                body.add_child(shape_node)
                add_child(body)
        _build_mesh_collisions_recursive(child)
