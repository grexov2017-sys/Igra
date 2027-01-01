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
    if map_id in ["harbor","desert","snow","rooftops","night_dock","range","bunker","oil_rig","monastery","station","jungle","dam","cyber_lab","old_town","airport","chemical","stadium","sawmill","citadel"]:
        _build_specialized_map(map_id, palette)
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
            if row == 1 and col == 2:
                _box("Shlyuz_Authored_Apartment_Entrance",Vector3(-4,1.8,-19),Vector3(20,3.6,15),Color("#777d79"),true)
                _instantiate_authored_module("shlyuz_apartment_07",Vector3(-4,0,-19),"BLACK_TIDE_Shlyuz_Apartment_07")
            else:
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


# Original, map-specific landmark kits for the twelve secondary arenas.
# These layouts intentionally avoid the generic 5x5 building grid: every map
# receives a distinct silhouette, combat lanes and recognizable focal point.
func _build_specialized_map(map_id: String, palette: Array) -> void:
    _box("Arena_Ground", Vector3(0,-0.6,0), Vector3(220,1,220), palette[0], true)
    match map_id:
        "harbor":
            _box("Harbor_Quay_Deck",Vector3(0,0.3,18),Vector3(190,0.6,112),Color("#46565a"),true)
            _box("Harbor_Basin_Water",Vector3(0,-1.2,-72),Vector3(220,0.25,44),Color("#0b3547"),false)
            _box("Harbor_Cargo_Ship_Hull",Vector3(0,3,-58),Vector3(116,6,26),Color("#263f4a"),true)
            _box("Harbor_Ship_Bridge",Vector3(38,10,-58),Vector3(18,14,20),Color("#d0d0c4"),true)
            for x in [-78.0,-54.0,-30.0,-6.0,18.0,42.0,66.0]:
                for z in [-12.0,10.0,32.0]:
                    _box("Harbor_Stacked_Container",Vector3(x,2.4,z),Vector3(21,4.8,9),[Color("#8b4e3e"),Color("#315b68"),Color("#8b784a")][int(absf(x+z))%3],true)
            _box("Harbor_Gantry_Crane_Tower",Vector3(-82,16,-24),Vector3(4,32,4),Color("#d49a3e"),true)
            _box("Harbor_Gantry_Crane_Boom",Vector3(-48,31,-24),Vector3(72,2,2),Color("#d49a3e"),true)
            _box("Harbor_Gantry_Crane_Leg",Vector3(-48,10,-24),Vector3(2,20,2),Color("#d49a3e"),true)
            for x in [-88.0,88.0]:
                _box("Harbor_Mooring_Bollard",Vector3(x,1,44),Vector3(3,2,3),Color("#202c31"),true)
        "desert":
            _box("Desert_Forward_Base",Vector3(0,0.2,0),Vector3(142,0.4,116),Color("#b79a6c"),true)
            _box("Desert_Command_Bunker",Vector3(-48,5,-36),Vector3(34,10,26),Color("#8c7657"),true)
            _box("Desert_Aircraft_Hangar",Vector3(48,8,-40),Vector3(48,16,34),Color("#8e8067"),true)
            _box("Desert_Hangar_Shutter",Vector3(48,6,-22.7),Vector3(28,12,0.2),Color("#39464a"),false)
            _box("Desert_Checkpoint_Gate",Vector3(0,5,50),Vector3(48,10,3),Color("#9c845e"),true)
            for x in [-78.0,-42.0,42.0,78.0]:
                _cylinder("Desert_Sandstone_Mesa",Vector3(x,3,18),9,6,Color("#a77c4f"),true)
            for i in range(10):
                _box("Desert_Hesco_Barrier",Vector3(-62+i*13,1.1,8),Vector3(10,2.2,3),Color("#827b5b"),true)
            _box("Desert_Comms_Tower",Vector3(82,12,-72),Vector3(2,24,2),Color("#5c6260"),true)
            _box("Desert_Tower_Platform",Vector3(82,20,-72),Vector3(12,1,12),Color("#77766d"),true)
        "snow":
            _box("Snow_Research_Main",Vector3(-35,7,-32),Vector3(58,14,34),Color("#a8b7b9"),true)
            _box("Snow_Research_Glass",Vector3(-35,9,-14.7),Vector3(38,8,0.15),Color("#5c8f9b"),false)
            _box("Snow_Aircraft_Hangar",Vector3(48,8,-38),Vector3(48,16,38),Color("#65747a"),true)
            _box("Snow_Hangar_Door",Vector3(48,6,-18.7),Vector3(30,12,0.2),Color("#2b414c"),false)
            _box("Snow_Generator_Hall",Vector3(42,5,48),Vector3(38,10,24),Color("#7c898c"),true)
            for x in [-88.0,-62.0,62.0,88.0]:
                _box("Snow_Perimeter_Wall",Vector3(x,3,0),Vector3(7,6,156),Color("#d1d9d8"),true)
            for z in [-72.0,72.0]:
                _box("Snow_Perimeter_Wall",Vector3(0,3,z),Vector3(180,6,7),Color("#d1d9d8"),true)
            for x in [-62.0,62.0]:
                _box("Snow_Heating_Pipe",Vector3(x,2,0),Vector3(1,2,130),Color("#c1a05b"),true)
        "rooftops":
            _box("Rooftops_Tower_A",Vector3(-52,18,-40),Vector3(54,36,54),Color("#46545b"),true)
            _box("Rooftops_Tower_B",Vector3(52,23,42),Vector3(58,46,58),Color("#56636a"),true)
            _box("Rooftops_Tower_C",Vector3(55,14,-48),Vector3(42,28,40),Color("#394a53"),true)
            _box("Rooftops_Aerial_Skybridge",Vector3(0,26,0),Vector3(76,2,10),Color("#788b8d"),true)
            _box("Rooftops_Skybridge_Glass",Vector3(0,28,0),Vector3(72,2,0.2),Color("#4a9aa5"),false)
            for p in [Vector3(-65,37,-54),Vector3(64,48,42),Vector3(70,29,-52)]:
                _box("Rooftops_HVAC_Plant",p,Vector3(18,5,14),Color("#26363e"),true)
            for x in [-80.0,-58.0,58.0,80.0]:
                _box("Rooftops_Parapet",Vector3(x,20,0),Vector3(1.2,2.4,142),Color("#a1a9a8"),true)
            _box("Rooftops_Elevator_Core",Vector3(0,15,0),Vector3(20,30,18),Color("#69767b"),true)
        "night_dock":
            _box("NightDock_Pier",Vector3(0,0.3,18),Vector3(190,0.6,100),Color("#263840"),true)
            _box("NightDock_Water",Vector3(0,-1,-72),Vector3(220,0.25,48),Color("#071c2a"),false)
            _box("NightDock_Warehouse",Vector3(-52,8,-38),Vector3(54,16,34),Color("#293b45"),true)
            _box("NightDock_ColdStore",Vector3(52,7,30),Vector3(48,14,30),Color("#34434b"),true)
            for x in [-76.0,-48.0,-20.0,8.0,36.0,64.0]:
                _box("NightDock_Container",Vector3(x,2.4,4),Vector3(24,4.8,9),Color("#254f5d"),true)
            for x in [-82.0,-42.0,42.0,82.0]:
                _box("NightDock_Light_Mast",Vector3(x,13,48),Vector3(0.7,26,0.7),Color("#a1b5b7"),true)
                _box("NightDock_Light_Head",Vector3(x,26,48),Vector3(5,0.6,2),Color("#36c4d2"),false)
            _box("NightDock_Overhead_Catwalk",Vector3(0,12,-6),Vector3(145,1,5),Color("#52666d"),true)
        "range":
            _box("Range_Firing_Lane",Vector3(0,0.1,-28),Vector3(160,0.2,130),Color("#69715d"),true)
            _box("Range_Command_Building",Vector3(0,6,64),Vector3(48,12,24),Color("#5d685f"),true)
            _box("Range_Observation_Tower",Vector3(-72,12,40),Vector3(8,24,8),Color("#5c665d"),true)
            _box("Range_Tower_Deck",Vector3(-72,25,40),Vector3(16,1,16),Color("#a58a55"),true)
            for x in [-60.0,-30.0,0.0,30.0,60.0]:
                _box("Range_Target_Berm",Vector3(x,3,-70),Vector3(18,6,8),Color("#726d59"),true)
                _box("Range_Target_Board",Vector3(x,5,-63),Vector3(3,4,0.3),Color("#d5d0bd"),false)
                _box("Range_Ballistic_Barrier",Vector3(x,1.4,12),Vector3(8,2.8,2),Color("#7e765e"),true)
            for z in [-44.0,-12.0,20.0,52.0]:
                _box("Range_Lane_Marking",Vector3(0,0.23,z),Vector3(152,0.04,0.35),Color("#d4c18b"),false)
        "bunker":
            _box("Bunker_Main_Chamber",Vector3(0,6,0),Vector3(138,12,118),Color("#354149"),true)
            _box("Bunker_Ceiling",Vector3(0,12.5,0),Vector3(140,1,120),Color("#28343a"),true)
            _box("Bunker_Command_Room",Vector3(-42,5,-34),Vector3(42,10,30),Color("#48575b"),true)
            _box("Bunker_Server_Room",Vector3(42,5,34),Vector3(42,10,30),Color("#273c47"),true)
            _box("Bunker_Blast_Door",Vector3(0,5,-58),Vector3(18,10,1.2),Color("#6b716c"),true)
            for x in [-55.0,-35.0,-15.0,15.0,35.0,55.0]:
                _box("Bunker_Support_Pillar",Vector3(x,6,0),Vector3(2,12,2),Color("#65716f"),true)
            for z in [-46.0,46.0]:
                _box("Bunker_Pipe_Run",Vector3(0,10,z),Vector3(120,0.8,0.8),Color("#bd8d43"),true)
            _box("Bunker_Central_Control",Vector3(0,2,0),Vector3(18,4,12),Color("#243d4a"),true)
        "oil_rig":
            _box("Rig_Main_Deck", Vector3(0,1.0,0), Vector3(150,1.2,112), Color("#26363b"), true)
            for x in [-58.0, -20.0, 20.0, 58.0]:
                for z in [-42.0, 42.0]:
                    _box("Rig_Jacket_Leg", Vector3(x,-10,z), Vector3(3,22,3), Color("#46565a"), true)
                    _box("Rig_Leg_Brace", Vector3(x*0.72,-8,z), Vector3(2,1.0,2), Color("#d08a32"), true)
            _box("Rig_Drilling_Tower", Vector3(-28,17,-8), Vector3(15,32,15), Color("#38474a"), true)
            _box("Rig_Tower_Crown", Vector3(-28,34,-8), Vector3(23,2,23), Color("#d18a32"), true)
            _box("Rig_Crane_Boom", Vector3(42,19,-28), Vector3(42,1.2,1.5), Color("#e0a13c"), true)
            _box("Rig_Crane_Mast", Vector3(25,11,-28), Vector3(2,22,2), Color("#d18a32"), true)
            _box("Rig_Pump_House", Vector3(32,5,25), Vector3(24,9,20), Color("#46565a"), true)
            for i in range(6):
                _cylinder("Rig_Pipeline", Vector3(-48+i*18,3,12), 0.55, 38, Color("#b17b42"), true, Vector3(0,0,1))
            for p in [Vector3(-48,3,-30),Vector3(48,3,30),Vector3(0,3,-42)]:
                _box("Rig_Cover_Module",p,Vector3(12,5,8),Color("#35464b"),true)
            _box("Rig_Ocean",Vector3(0,-15,0),Vector3(220,0.2,220),Color("#0b3545"),false)
        "monastery":
            _box("Monastery_Courtyard",Vector3(0,0.1,0),Vector3(74,0.25,64),Color("#8b806b"),true)
            for x in [-48.0,48.0]:
                _box("Monastery_Outer_Wall",Vector3(x,5,0),Vector3(5,10,112),Color("#77766c"),true)
            for z in [-48.0,48.0]:
                _box("Monastery_Outer_Wall",Vector3(0,5,z),Vector3(100,10,5),Color("#77766c"),true)
            for x in [-24.0,24.0]:
                _box("Monastery_Keep",Vector3(x,9,-20),Vector3(15,18,15),Color("#6b6b63"),true)
                _cylinder("Monastery_Tower_Roof",Vector3(x,20,-20),8,7,Color("#554d43"),true)
            _box("Monastery_Chapel",Vector3(0,7,-42),Vector3(34,14,18),Color("#8e8879"),true)
            _cylinder("Monastery_Dome",Vector3(0,17,-42),9,7,Color("#596a68"),true)
            _box("Monastery_Altar",Vector3(0,1.5,0),Vector3(12,3,8),Color("#c1ad83"),true)
            for i in range(7):
                _box("Monastery_Colonnade",Vector3(-30+i*10,3,28),Vector3(1.2,6,1.2),Color("#aaa18d"),true)
            _box("Monastery_Stair_West",Vector3(-38,1.0,0),Vector3(16,2,26),Color("#8a8374"),true)
        "station":
            _box("Station_Platform_Central",Vector3(0,0.5,0),Vector3(190,1,22),Color("#666d70"),true)
            for z in [-38.0,38.0]:
                _box("Station_Track_Bed",Vector3(0,0.1,z),Vector3(205,0.35,12),Color("#343a3b"),true)
                for x in range(-96,100,8):
                    _box("Station_Sleeper",Vector3(x,0.38,z),Vector3(2.2,0.3,9),Color("#5b4636"),true)
                for dz in [-2.0,2.0]:
                    _box("Station_Rail",Vector3(0,0.62,z+dz),Vector3(210,0.22,0.22),Color("#a3a9a7"),true)
            _box("Station_Concourse",Vector3(0,7,-65),Vector3(120,14,22),Color("#697579"),true)
            _box("Station_Canopy",Vector3(0,13,0),Vector3(170,0.7,34),Color("#263b46"),true)
            for x in range(-78,80,13):
                _box("Station_Canopy_Pillar",Vector3(x,6,0),Vector3(0.9,12,0.9),Color("#a3a9a7"),true)
            for z in [-38.0,38.0]:
                _box("Station_Rail_Car",Vector3(12,3,z),Vector3(48,5,8),Color("#315b68"),true)
                for x in [ -5.0, 28.0 ]:
                    _box("Station_Car_Window",Vector3(x,4.2,z+4.08),Vector3(7,1.7,0.08),Color("#a2c2c6"),false)
        "jungle":
            _box("Jungle_Research_Lab",Vector3(-28,5,-30),Vector3(46,10,34),Color("#6c7970"),true)
            _box("Jungle_Lab_Glass",Vector3(-28,5,-12.7),Vector3(28,5,0.12),Color("#397d7c"),false)
            _box("Jungle_Containment_Hall",Vector3(38,4,30),Vector3(40,8,28),Color("#4b6258"),true)
            for x in range(-88,90,18):
                for z in range(-86,88,22):
                    if absf(x)<18 and absf(z)<18: continue
                    _cylinder("Jungle_Palm_Trunk",Vector3(x,4,z),0.7,8,Color("#5a4631"),true)
                    _sphere("Jungle_Canopy",Vector3(x,9,z),Vector3(5,4,5),Color("#24533b"))
            for p in [Vector3(-4,2,38),Vector3(12,2,-48),Vector3(62,2,-24),Vector3(-64,2,48)]:
                _box("Jungle_Concrete_Cover",p,Vector3(12,4,8),Color("#596b60"),true)
        "dam":
            _box("Dam_Reservoir",Vector3(0,-2,-84),Vector3(220,0.3,42),Color("#17485a"),false)
            _box("Dam_Main_Spillway",Vector3(0,12,-54),Vector3(150,24,8),Color("#727b7a"),true)
            for x in [-48.0,-16.0,16.0,48.0]:
                _box("Dam_Gate_Pier",Vector3(x,14,-45),Vector3(5,28,18),Color("#89918d"),true)
                _box("Dam_Gate_Leaf",Vector3(x,5,-35),Vector3(12,10,2),Color("#303e43"),true)
            _box("Dam_Service_Bridge",Vector3(0,25,-20),Vector3(170,1.4,12),Color("#4c5d61"),true)
            for x in range(-78,80,12):
                _box("Dam_Bridge_Railing",Vector3(x,27,-14),Vector3(0.5,3,0.5),Color("#c28b3c"),true)
            _box("Dam_Control_House",Vector3(0,8,42),Vector3(28,16,24),Color("#626f70"),true)
            for x in [-72.0,72.0]:
                _box("Dam_Canyon_Wall",Vector3(x,12,30),Vector3(28,24,150),Color("#695c4e"),true)
        "cyber_lab":
            _box("CyberLab_White_Core",Vector3(0,5,0),Vector3(58,10,58),Color("#a8b7b9"),true)
            _box("CyberLab_Atrium_Glass",Vector3(0,11,0),Vector3(64,0.6,64),Color("#43a7b3"),false)
            for x in [-38.0,38.0]:
                for z in [-38.0,38.0]:
                    _box("CyberLab_Glass_Pylon",Vector3(x,9,z),Vector3(7,18,7),Color("#3a6570"),true)
            for x in [-58.0,-38.0,-18.0,18.0,38.0,58.0]:
                _box("CyberLab_Server_Rack",Vector3(x,2.8,-58),Vector3(7,5.6,3),Color("#172a36"),true)
                for y in [1.5,2.7,3.9]:
                    _box("CyberLab_Status_Light",Vector3(x,y,-56.42),Vector3(2.8,0.12,0.05),Color("#35d6dc"),false)
            _box("CyberLab_Control_Desk",Vector3(0,1.5,38),Vector3(34,3,7),Color("#263d49"),true)
            for z in [-72.0,72.0]:
                _box("CyberLab_Corridor",Vector3(0,4,z),Vector3(140,8,8),Color("#66777c"),true)
        "old_town":
            _box("OldTown_Main_Square",Vector3(0,0.05,0),Vector3(48,0.2,48),Color("#897d6a"),true)
            for x in [-70.0,-34.0,34.0,70.0]:
                for z in [-62.0,0.0,62.0]:
                    var h := rng.randf_range(12,22)
                    _box("OldTown_Stone_Tenement",Vector3(x,h/2,z),Vector3(26,h,25),Color("#927f68"),true)
                    _box("OldTown_Roof",Vector3(x,h+1,z),Vector3(29,2,28),Color("#714d42"),true)
                    for y in range(3):
                        _box("OldTown_Window",Vector3(x,h/2+y*4,z+12.6),Vector3(2,2,0.1),Color("#293d46"),false)
            _box("OldTown_Archway",Vector3(0,5,-52),Vector3(22,10,4),Color("#a08b71"),true)
            _box("OldTown_Arch_Clearance",Vector3(0,3,-49.8),Vector3(10,6,0.5),Color("#897d6a"),false)
            _cylinder("OldTown_Fountain_Basin",Vector3(0,0.6,0),5,1.2,Color("#687e82"),true)
        "airport":
            _box("Airport_Apron",Vector3(0,-0.1,0),Vector3(220,0.2,180),Color("#555e62"),true)
            _box("Airport_Terminal",Vector3(0,10,-70),Vector3(150,20,26),Color("#87969a"),true)
            _box("Airport_Glass_Facade",Vector3(0,10,-56.6),Vector3(120,12,0.15),Color("#3b7783"),false)
            _box("Airport_Hangar",Vector3(60,12,48),Vector3(54,24,46),Color("#6c7779"),true)
            _box("Airport_Hangar_Door",Vector3(60,9,24.7),Vector3(34,18,0.2),Color("#263b43"),false)
            _box("Airport_Runway",Vector3(-48,0.04,18),Vector3(58,0.08,155),Color("#30383d"),false)
            for z in range(-54,70,12):
                _box("Airport_Runway_Mark",Vector3(-48,0.1,z),Vector3(1,0.04,5),Color("#e5e2d6"),false)
            _box("Airport_Tug",Vector3(-24,1.5,34),Vector3(8,3,5),Color("#d49b3f"),true)
            _box("Airport_Cargo_Pallet",Vector3(26,1.2,20),Vector3(12,2.4,9),Color("#8b7254"),true)
        "chemical":
            _box("Chemical_Main_Plant",Vector3(0,6,-45),Vector3(100,12,24),Color("#687775"),true)
            for x in [-62.0,-28.0,28.0,62.0]:
                _cylinder("Chemical_Reactor_Vessel",Vector3(x,8,4),8,16,Color("#87918d"),true)
                _cylinder("Chemical_Vessel_Rim",Vector3(x,16,4),8.5,0.7,Color("#c0a04e"),false)
                _box("Chemical_Vessel_Platform",Vector3(x,10,4),Vector3(20,0.8,20),Color("#526267"),true)
                _box("Chemical_Valve_House",Vector3(x,3,28),Vector3(12,6,10),Color("#4b5c5d"),true)
            for y in [14.0,18.0,22.0]:
                _cylinder("Chemical_Header_Pipe",Vector3(0,y,-12),0.65,130,Color("#b28a45"),true,Vector3(1,0,0))
            _box("Chemical_Pipe_Rack",Vector3(0,18,-12),Vector3(140,1,5),Color("#47595e"),true)
            for x in range(-62,64,16):
                _box("Chemical_Rack_Column",Vector3(x,9,-12),Vector3(0.8,18,0.8),Color("#d2a24b"),true)
        "stadium":
            _box("Stadium_Field",Vector3(0,0.1,0),Vector3(92,0.25,54),Color("#345d3e"),true)
            for x in [-62.0,62.0]:
                _box("Stadium_Grandstand",Vector3(x,9,0),Vector3(34,18,110),Color("#59646a"),true)
                for y in range(2,18,3):
                    _box("Stadium_Seat_Band",Vector3(x,y,0),Vector3(35,0.35,108),Color("#9a5142"),false)
            for z in [-46.0,46.0]:
                _box("Stadium_End_Stand",Vector3(0,7,z),Vector3(92,14,22),Color("#657176"),true)
            _box("Stadium_Scoreboard",Vector3(0,18,-55),Vector3(22,10,1),Color("#152e3b"),true)
            _box("Stadium_Tunnel",Vector3(0,2,52),Vector3(18,4,12),Color("#263238"),true)
            for x in [-40.0,40.0]:
                _box("Stadium_Floodlight_Mast",Vector3(x,22,-36),Vector3(1.2,44,1.2),Color("#a3a9a5"),true)
        "sawmill":
            _box("Sawmill_Main_Shed",Vector3(-42,7,-35),Vector3(64,14,42),Color("#59645c"),true)
            _box("Sawmill_Saw_Hall",Vector3(-42,14,-35),Vector3(68,1,46),Color("#46544e"),true)
            for x in [-72.0,-48.0,-24.0]:
                _cylinder("Sawmill_Log_Pile",Vector3(x,2,28),2.0,38,Color("#8a6441"),true,Vector3(1,0,0))
                _cylinder("Sawmill_Log_End",Vector3(x,2,47),2.05,0.15,Color("#c39a67"),false,Vector3(1,0,0))
            _box("Sawmill_Conveyor",Vector3(20,5,0),Vector3(78,1.4,7),Color("#343f40"),true)
            for x in range(-16,60,10):
                _cylinder("Sawmill_Conveyor_Roller",Vector3(x,4.1,0),0.6,8,Color("#89918c"),true,Vector3(0,0,1))
            for i in range(12):
                var x := -88.0 + float(i)*16.0
                _cylinder("Sawmill_Taiga_Tree",Vector3(x,5,72),0.8,10,Color("#60452f"),true)
                _sphere("Sawmill_Taiga_Crown",Vector3(x,12,72),Vector3(5,8,5),Color("#254c37"))
        "citadel":
            _box("Citadel_Rock_Foundation",Vector3(0,-5,0),Vector3(180,10,150),Color("#514f4b"),true)
            for x in [-72.0,72.0]:
                _box("Citadel_Curtain_Wall",Vector3(x,9,0),Vector3(8,18,130),Color("#77766d"),true)
            for z in [-62.0,62.0]:
                _box("Citadel_Curtain_Wall",Vector3(0,9,z),Vector3(150,18,8),Color("#77766d"),true)
            for p in [Vector3(-72,18,-62),Vector3(72,18,-62),Vector3(-72,18,62),Vector3(72,18,62)]:
                _box("Citadel_Watch_Tower",p,Vector3(18,36,18),Color("#686b67"),true)
                _box("Citadel_Tower_Crown",p+Vector3(0,19,0),Vector3(22,2,22),Color("#4c4e4b"),true)
            _box("Citadel_Keep",Vector3(0,13,0),Vector3(42,26,38),Color("#77756d"),true)
            _box("Citadel_Gatehouse",Vector3(0,8,62),Vector3(34,16,10),Color("#5e625f"),true)
            _box("Citadel_Gate_Opening",Vector3(0,4,67.1),Vector3(12,8,0.2),Color("#514f4b"),false)
            _box("Citadel_Battlement_Walk",Vector3(0,19,0),Vector3(120,1.2,6),Color("#8d897e"),true)

    if map_id == "harbor":
        _instantiate_authored_module("harbor_warehouse_interior",Vector3(52,0,44),"BLACK_TIDE_Harbor_Warehouse_Interior")
    elif map_id == "bunker":
        _instantiate_authored_module("bunker_command_interior",Vector3(0,0,78),"BLACK_TIDE_Bunker_Command_Interior")
    elif map_id == "cyber_lab":
        _instantiate_authored_module("cyber_lab_interior",Vector3(0,0,78),"BLACK_TIDE_Cyber_Lab_Interior")

    # Every arena receives authored combat cover with a stable, seeded layout.
    for i in range(18):
        var side := -1.0 if i % 2 == 0 else 1.0
        var lane_z := -64.0 + float(i / 2) * 14.0
        _box("Tactical_Cover_%02d" % i, Vector3(side * rng.randf_range(24,72), 1.1, lane_z), Vector3(5.5,2.2,2.2), palette[1].darkened(0.25), true)


func _cylinder(label: String, pos: Vector3, radius: float, height: float, color: Color, solid := false, axis := Vector3.UP) -> void:
    var mesh_instance := MeshInstance3D.new()
    mesh_instance.name = label
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = height
    mesh_instance.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.roughness = 0.78
    mesh_instance.material_override = material
    if solid:
        var body := StaticBody3D.new()
        body.name = label
        var shape_node := CollisionShape3D.new()
        var shape := CylinderShape3D.new()
        shape.radius = radius
        shape.height = height
        shape_node.shape = shape
        body.add_child(shape_node)
        body.add_child(mesh_instance)
        body.position = pos
        if axis != Vector3.UP:
            body.quaternion = Quaternion(Vector3.UP, axis.normalized())
        add_child(body)
    else:
        mesh_instance.position = pos
        if axis != Vector3.UP:
            mesh_instance.quaternion = Quaternion(Vector3.UP, axis.normalized())
        add_child(mesh_instance)


func _sphere(label: String, pos: Vector3, scale: Vector3, color: Color) -> void:
    var instance := MeshInstance3D.new()
    instance.name = label
    var mesh := SphereMesh.new()
    mesh.radius = 1.0
    mesh.height = 2.0
    instance.mesh = mesh
    instance.scale = scale
    instance.position = pos
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.roughness = 0.94
    instance.material_override = material
    add_child(instance)


func _instantiate_authored_module(module_id: String, world_position: Vector3, instance_name: String) -> Node3D:
    var module_path := "res://assets/models/environment/modular/%s.glb" % module_id
    if not ResourceLoader.exists(module_path):
        push_warning("BLACK TIDE Blender module is not present in this build: " + module_path)
        return null
    var packed := load(module_path) as PackedScene
    if packed == null:
        push_warning("BLACK TIDE Blender module could not be loaded: " + module_path)
        return null
    var instance := packed.instantiate() as Node3D
    if instance == null:
        push_warning("BLACK TIDE Blender module root is not Node3D: " + module_path)
        return null
    instance.name = instance_name
    instance.position = world_position
    instance.set_meta("art_pipeline","Blender-authored modular interior")
    instance.set_meta("module_id",module_id)
    add_child(instance)
    _build_module_collisions_recursive(instance)
    return instance


func _build_module_collisions_recursive(parent: Node) -> void:
    for child in parent.get_children():
        if child is MeshInstance3D and child.mesh != null:
            var body := StaticBody3D.new()
            body.name = "%s_CollisionBody" % child.name
            body.transform = Transform3D.IDENTITY
            var shape_node := CollisionShape3D.new()
            shape_node.shape = child.mesh.create_trimesh_shape()
            if shape_node.shape != null:
                body.add_child(shape_node)
                child.add_child(body)
        _build_module_collisions_recursive(child)
