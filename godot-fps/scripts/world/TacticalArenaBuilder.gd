extends Node3D
class_name BlackTideTacticalArenaBuilder
const Catalog = preload("res://scripts/world/MapCatalog.gd")
const THEMES = {
 "wet_industrial":{"ground":Color("#26383d"),"wall":Color("#53636a"),"accent":Color("#e4a344"),"sky":Color("#526a78")},
 "hot_desert":{"ground":Color("#a77a4b"),"wall":Color("#b88d5b"),"accent":Color("#e8c66b"),"sky":Color("#e5a65f")},
 "polar":{"ground":Color("#a8c6d1"),"wall":Color("#547384"),"accent":Color("#79d5ee"),"sky":Color("#557a9b")},
 "skyline":{"ground":Color("#303e4d"),"wall":Color("#7594a5"),"accent":Color("#e8c76b"),"sky":Color("#334d6b")},
 "rust":{"ground":Color("#3c4140"),"wall":Color("#87583f"),"accent":Color("#e1a04d"),"sky":Color("#53616a")},
 "neon":{"ground":Color("#171e32"),"wall":Color("#273c52"),"accent":Color("#32d5e8"),"sky":Color("#111b3d")},
 "training":{"ground":Color("#59664a"),"wall":Color("#777d69"),"accent":Color("#d5b46a"),"sky":Color("#7895a2")},
 "bunker":{"ground":Color("#252e34"),"wall":Color("#59656a"),"accent":Color("#e0a13c"),"sky":Color("#202d39")},
 "storm":{"ground":Color("#33434b"),"wall":Color("#69787d"),"accent":Color("#edb35b"),"sky":Color("#354d5e")},
 "mountain":{"ground":Color("#5a6259"),"wall":Color("#8b8c7d"),"accent":Color("#cdbb83"),"sky":Color("#657f91")},
 "rail":{"ground":Color("#424b50"),"wall":Color("#78858a"),"accent":Color("#e3b45d"),"sky":Color("#70818c")},
 "jungle":{"ground":Color("#344d36"),"wall":Color("#69734d"),"accent":Color("#d1b75c"),"sky":Color("#507a69")},
 "hydro":{"ground":Color("#4c5556"),"wall":Color("#899397"),"accent":Color("#64b9d1"),"sky":Color("#708a9c")},
 "cyber":{"ground":Color("#202c3b"),"wall":Color("#526a83"),"accent":Color("#4be2dc"),"sky":Color("#344b72")},
 "european":{"ground":Color("#68635a"),"wall":Color("#a18b72"),"accent":Color("#c99b56"),"sky":Color("#7890a0")},
 "airport":{"ground":Color("#444f58"),"wall":Color("#a0a9ad"),"accent":Color("#e6b44f"),"sky":Color("#7390a8")},
 "chemical":{"ground":Color("#424d49"),"wall":Color("#71817a"),"accent":Color("#d8d45c"),"sky":Color("#748b87")},
 "stadium":{"ground":Color("#315044"),"wall":Color("#68757a"),"accent":Color("#d9b15a"),"sky":Color("#708a9b")},
 "taiga":{"ground":Color("#3c5143"),"wall":Color("#795d43"),"accent":Color("#c9a76b"),"sky":Color("#607e87")},
 "fortress":{"ground":Color("#55585b"),"wall":Color("#8a8b8b"),"accent":Color("#d5b66e"),"sky":Color("#78889a")}
}
var map_id := "harbor"
var rng := RandomNumberGenerator.new()
func build(id: String) -> void:
    map_id = id
    var info := Catalog.get_map(id)
    var theme: Dictionary = THEMES.get(str(info.theme),THEMES.wet_industrial)
    rng.seed = hash(id)
    _environment(theme)
    _box("ArenaGround",Vector3(0,-0.8,0),Vector3(220,1.6,220),theme.ground,true)
    _build_lane("MID",Vector3(0,0,0),Vector3(0,0,-1),theme,44,12)
    _build_lane("ALPHA_FLANK",Vector3(-58,0,0),Vector3(0,0,-1),theme,20,7)
    _build_lane("BRAVO_FLANK",Vector3(58,0,0),Vector3(0,0,-1),theme,20,7)
    _base("ALPHA",Vector3(0,0,83),theme,true)
    _base("BRAVO",Vector3(0,0,-83),theme,false)
    _site("A",Vector3(-55,0,0),theme)
    _site("B",Vector3(55,0,0),theme)
    _cover_cluster(Vector3(-55,0,0),theme)
    _cover_cluster(Vector3(55,0,0),theme)
    _second_floor(Vector3(-34,0,35),theme)
    _second_floor(Vector3(34,0,-35),theme)
    _thematic_landmarks(theme,str(info.name))
func _environment(theme: Dictionary) -> void:
    var world := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_SKY
    var sky := Sky.new()
    var sky_mat := ProceduralSkyMaterial.new()
    sky_mat.sky_top_color = theme.sky
    sky_mat.sky_horizon_color = theme.sky.lightened(0.25)
    sky.sky_material = sky_mat
    env.sky = sky
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = theme.wall
    env.ambient_light_energy = 0.42
    env.ambient_color = Color(0.2,0.22,0.25)
    env.fog_enabled = false
    env.ssao_enabled = true
    env.ssao_intensity = 1.8
    world.environment = env
    add_child(world)
    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-48,-35,0)
    sun.light_color = theme.accent.lightened(0.2)
    sun.light_energy = 1.35
    sun.shadow_enabled = true
    sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
    add_child(sun)
func _base(team: String, at: Vector3, theme: Dictionary, alpha: bool) -> void:
    var tint: Color = Color("#327eaa") if alpha else Color("#a64c3c")
    _box(team+"_SpawnHall",at,Vector3(34,10,26),theme.wall.darkened(0.18),true)
    _box(team+"_Roof",at+Vector3(0,10,0),Vector3(36,1,28),theme.accent.darkened(0.3),true)
    for x in [-12.0,12.0]:
        _box(team+"_GuardTower",at+Vector3(x,7,0),Vector3(5,14,7),theme.wall,true)
        _box(team+"_TowerWindow",at+Vector3(x,10,-3.6),Vector3(2.2,1.8,0.2),tint,false)
    _box(team+"_ShieldMark",at+Vector3(0,0.1,-13),Vector3(10,0.18,2),tint,false)
func _build_lane(label: String, at: Vector3, direction: Vector3, theme: Dictionary, width: float, length: float) -> void:
    _box(label+"_Road",at+Vector3(0,0.03,0),Vector3(width,0.12,220),theme.ground.lightened(0.14),false)
    for z in range(-95,100,24):
        _box(label+"_Barrier",at+Vector3(width*0.5+5,1.1,z),Vector3(3,2.2,10),theme.wall,true)
func _site(letter: String, at: Vector3, theme: Dictionary) -> void:
    _box("BombSite_"+letter,at+Vector3(0,0.12,0),Vector3(22,0.2,22),theme.accent,false)
    var beacon := MeshInstance3D.new()
    var cylinder := CylinderMesh.new()
    cylinder.top_radius = 1.2
    cylinder.bottom_radius = 1.2
    cylinder.height = 0.24
    beacon.mesh = cylinder
    beacon.position = at+Vector3(0,0.35,0)
    var mat := StandardMaterial3D.new()
    mat.albedo_color = theme.accent
    mat.emission_enabled = true
    mat.emission = theme.accent
    mat.emission_energy_multiplier = 1.8
    beacon.material_override = mat
    add_child(beacon)
    var label := Label3D.new()
    label.text = "SECTOR "+letter
    label.position = at+Vector3(0,3.2,0)
    label.font_size = 64
    label.modulate = Color.WHITE
    add_child(label)
func _cover_cluster(at: Vector3, theme: Dictionary) -> void:
    for i in range(8):
        var side := -1.0 if i%2==0 else 1.0
        _box("Cover_"+str(i),at+Vector3(side*float(5+(i/2)*4),1.0,float((i%3)*5-5)),Vector3(4.5,2.0,2.2),theme.wall.darkened(0.2),true)
func _second_floor(at: Vector3, theme: Dictionary) -> void:
    _box("OverlookBuilding",at+Vector3(0,5,0),Vector3(24,10,18),theme.wall,true)
    _box("OverlookDeck",at+Vector3(0,10,0),Vector3(27,0.7,21),theme.accent.darkened(0.35),true)
    _box("OverlookAccess",at+Vector3(0,2.5,11),Vector3(3,5,3),theme.wall.lightened(0.1),true)
func _thematic_landmarks(theme: Dictionary, title: String) -> void:
    for i in range(12):
        var x := -92.0+float(i%4)*61.0
        var z := -55.0+float(i/4)*55.0
        var h := rng.randf_range(5.0,17.0)
        _box("Landmark_"+str(i),Vector3(x,h*0.5,z),Vector3(13,h,10),theme.wall,true)
    var sign := Label3D.new()
    sign.text = title.to_upper()
    sign.position = Vector3(0,7,-108)
    sign.font_size = 42
    add_child(sign)
func _box(label: String, pos: Vector3, size: Vector3, color: Color, solid: bool) -> void:
    var node: Node3D = StaticBody3D.new() if solid else MeshInstance3D.new()
    node.name = label
    if label.contains("Ground") or label.contains("Road") or label.contains("Roof") or label.contains("Deck"):
        node.add_to_group("winter_surface")
    var mesh := BoxMesh.new()
    mesh.size = size
    var mat := StandardMaterial3D.new()
    mat.albedo_color = color
    mat.roughness = 0.78
    mat.metallic = 0.12
    mat.uv1_triplanar = true
    mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
    if node is MeshInstance3D:
        node.mesh = mesh
        node.material_override = mat
    else:
        var visual := MeshInstance3D.new()
        visual.mesh = mesh
        visual.material_override = mat
        var collision := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = size
        collision.shape = shape
        node.add_child(visual)
        node.add_child(collision)
    node.position = pos
    add_child(node)
