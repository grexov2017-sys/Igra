extends Node3D
class_name BlackTideTacticalArenaBuilder
const Catalog = preload("res://scripts/world/MapCatalog.gd")
const Geometry = preload("res://scripts/world/MapGeometryManifest.gd")
const PropKit = preload("res://scripts/world/TacticalPropKit.gd")
const Interiors = preload("res://scripts/world/InteriorComplexBuilder.gd")
const ArtDirection = preload("res://scripts/core/ArtDirection.gd")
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
    var manifest_root := Node3D.new()
    manifest_root.name = "CanonicalMapGeometry"
    if Geometry.add_geometry(manifest_root,id,theme.wall):
        add_child(manifest_root)
    _box("ArenaGround",Vector3(0,-0.8,0),Vector3(220,1.6,220),theme.ground,true)
    _build_location_route_network(theme)
    _base("ALPHA",Vector3(0,0,83),theme,true)
    _base("BRAVO",Vector3(0,0,-83),theme,false)
    _site("A",Vector3(-55,0,0),theme)
    _site("B",Vector3(55,0,0),theme)
    _cover_cluster(Vector3(-55,0,0),theme)
    _cover_cluster(Vector3(55,0,0),theme)
    _second_floor(Vector3(-34,0,35),theme)
    _second_floor(Vector3(34,0,-35),theme)
    _thematic_landmarks(theme,str(info.name))
    _unique_landmarks(theme)
    _instantiate_authored_map_interior()
    _architectural_detail_pass(theme)
    _combat_details(theme)
    _barrel(Vector3(-48,0.65,14), theme)
    _barrel(Vector3(48,0.65,-14), theme)
    var sector_a := Interiors.new()
    sector_a.build_sector(Vector3(-37,0,49), "A")
    add_child(sector_a)
    var sector_b := Interiors.new()
    sector_b.build_sector(Vector3(37,0,-49), "B")
    add_child(sector_b)
func _environment(theme: Dictionary) -> void:
    # Every arena owns its WorldEnvironment. Reusing the first global node makes
    # later maps inherit another arena's sky, exposure and lighting configuration.
    var world := WorldEnvironment.new()
    world.name = "WorldEnvironment"
    world.add_to_group("world_environment")
    add_child(world)
    var env := Environment.new()
    env.background_mode = Environment.BG_SKY
    var sky := Sky.new()
    var sky_mat := ProceduralSkyMaterial.new()
    sky_mat.sky_top_color = theme.sky
    sky_mat.sky_horizon_color = theme.sky.lightened(0.25)
    sky.sky_material = sky_mat
    env.sky = sky
    ArtDirection.apply_environment(env)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = theme.wall
    env.ambient_light_energy = 0.42
    env.fog_enabled = false
    env.ssao_enabled = RenderingServer.get_current_rendering_method() == "forward_plus"
    env.ssao_intensity = 1.45
    env.glow_enabled = true
    env.glow_intensity = 0.18
    env.glow_strength = 0.72
    env.glow_bloom = 0.08
    env.adjustment_enabled = true
    env.adjustment_contrast = 1.08
    env.adjustment_saturation = 1.06
    world.environment = env
    # Low-energy bounced fill and cool rim lights add readable material separation
    # while the directional key remains the primary shadow-casting source.
    for index in range(4):
        var side_x := -1.0 if index % 2 == 0 else 1.0
        var side_z := -1.0 if index < 2 else 1.0
        var fill := OmniLight3D.new()
        fill.name = "Arena_Architectural_Fill_%02d" % index
        fill.position = Vector3(side_x * 68.0, 9.0, side_z * 58.0)
        fill.light_color = theme.sky.lightened(0.32)
        fill.light_energy = 0.48
        fill.omni_range = 42.0
        fill.omni_attenuation = 1.35
        fill.shadow_enabled = false
        add_child(fill)
    var objective_rim := OmniLight3D.new()
    objective_rim.name = "Arena_Objective_Rim_Light"
    objective_rim.position = Vector3(0.0, 8.5, 0.0)
    objective_rim.light_color = theme.accent
    objective_rim.light_energy = 0.34
    objective_rim.omni_range = 34.0
    objective_rim.shadow_enabled = false
    add_child(objective_rim)
    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-48,-35,0)
    sun.light_color = theme.accent.lightened(0.2)
    sun.light_energy = 1.35
    sun.shadow_enabled = true
    sun.add_to_group("adaptive_shadow")
    sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
    add_child(sun)

func _build_location_route_network(theme: Dictionary) -> void:
    # Each location gets a different navigable route grammar; objectives and
    # canonical spawn/cover coordinates remain owned by MapGeometryManifest.
    match map_id:
        "harbor":
            for x in [-72.0, -36.0, 36.0, 72.0]:
                _box("Harbor_Container_Row", Vector3(x, 2.4, 0), Vector3(22, 4.8, 8), theme.accent.darkened(0.28), true)
            for z in [-42.0, 42.0]:
                _box("Harbor_Quay_Service_Road", Vector3(0, 0.1, z), Vector3(180, 0.2, 13), theme.ground.lightened(0.18), false)
        "desert":
            for i in range(7):
                var x := -72.0 + float(i) * 24.0
                var z := -34.0 if i % 2 == 0 else 34.0
                _box("Desert_Staggered_Sandstone_Cover", Vector3(x, 2.2, z), Vector3(15, 4.4, 9), theme.wall, true)
            _box("Desert_Wadi_Traversal", Vector3(0, -0.15, 0), Vector3(170, 0.3, 18), theme.ground.darkened(0.12), false)
        "snow":
            for x in [-62.0, 0.0, 62.0]:
                _box("Polar_Research_Habitat", Vector3(x, 4.0, 0), Vector3(27, 8, 31), theme.wall, true)
                _box("Polar_Connecting_Corridor", Vector3(x, 2.0, 24), Vector3(9, 4, 17), theme.accent.darkened(0.24), true)
        "rooftops":
            for x in [-62.0, 62.0]:
                _box("Rooftop_Tower_Block", Vector3(x, 12, 0), Vector3(35, 24, 42), theme.wall, true)
            for z in [-42.0, 42.0]:
                _box("Rooftop_Elevated_Catwalk", Vector3(0, 8, z), Vector3(95, 1.0, 8), theme.accent.darkened(0.25), true)
        "factory":
            for x in [-72.0, -36.0, 36.0, 72.0]:
                _box("Factory_Production_Hall", Vector3(x, 7, 0), Vector3(22, 14, 88), theme.wall, true)
            _box("Factory_Conveyor_Crossing", Vector3(0, 3.2, 0), Vector3(160, 0.7, 5), theme.accent.darkened(0.3), true)
        "night_dock":
            for x in [-72.0, -36.0, 36.0, 72.0]:
                _box("NightDock_Pier", Vector3(x, 0.2, 0), Vector3(18, 0.4, 170), theme.wall, true)
            for z in [-55.0, 55.0]:
                _box("NightDock_CrossPier", Vector3(0, 0.25, z), Vector3(170, 0.5, 12), theme.accent.darkened(0.3), true)
        "range":
            for x in [-72.0, -36.0, 0.0, 36.0, 72.0]:
                _box("Range_Firing_Berm", Vector3(x, 1.7, 0), Vector3(4, 3.4, 180), theme.wall, true)
            for z in [-62.0, 62.0]:
                _box("Range_Target_Bank", Vector3(0, 2.2, z), Vector3(165, 4.4, 7), theme.accent.darkened(0.3), true)
        "bunker":
            _box("Bunker_Main_Tunnel", Vector3(0, 3.2, 0), Vector3(170, 6.4, 18), theme.wall, true)
            _box("Bunker_Cross_Tunnel", Vector3(0, 3.2, 0), Vector3(18, 6.4, 170), theme.wall, true)
            for z in [-58.0, 58.0]:
                _box("Bunker_Side_Chamber", Vector3(0, 2.5, z), Vector3(70, 5, 24), theme.accent.darkened(0.3), true)
        "oil_rig":
            _box("OilRig_Main_Deck", Vector3(0, 0.4, 0), Vector3(165, 0.8, 110), theme.wall, true)
            for x in [-58.0, 58.0]:
                _box("OilRig_Pipe_Rack", Vector3(x, 5, 0), Vector3(7, 10, 95), theme.accent.darkened(0.25), true)
            for z in [-42.0, 42.0]:
                _box("OilRig_Catwalk", Vector3(0, 2.0, z), Vector3(155, 0.5, 7), theme.accent, true)
        "monastery":
            for side in [-1.0, 1.0]:
                _box("Monastery_Cloister_Wing", Vector3(side * 62.0, 5, 0), Vector3(18, 10, 112), theme.wall, true)
                _box("Monastery_Courtyard_Arcade", Vector3(side * 28.0, 3.5, 0), Vector3(5, 7, 86), theme.accent.darkened(0.28), true)
            _box("Monastery_Courtyard", Vector3(0, 0.12, 0), Vector3(45, 0.24, 60), theme.ground.lightened(0.12), false)
        "station":
            for z in [-58.0, -20.0, 20.0, 58.0]:
                _box("Station_Rail_Bed", Vector3(0, 0.15, z), Vector3(170, 0.3, 5), theme.wall.darkened(0.25), true)
                _box("Station_Platform", Vector3(0, 0.6, z + 9.0), Vector3(165, 1.2, 8), theme.accent.darkened(0.35), true)
            _box("Station_Concourse", Vector3(0, 6, 0), Vector3(32, 12, 75), theme.wall, true)
        "jungle":
            for i in range(6):
                var x := -68.0 + float(i) * 27.0
                var z := -45.0 if i % 2 == 0 else 45.0
                _box("Jungle_Research_Block", Vector3(x, 3, z), Vector3(18, 6, 24), theme.wall, true)
            _box("Jungle_Central_Trail", Vector3(0, 0.1, 0), Vector3(14, 0.2, 170), theme.ground.lightened(0.18), false)
        "dam":
            _box("Dam_Crest_Wall", Vector3(0, 14, -66), Vector3(180, 28, 12), theme.wall, true)
            _box("Dam_Service_Deck", Vector3(0, 2.5, 0), Vector3(155, 0.8, 18), theme.accent.darkened(0.25), true)
            for x in [-48.0, 48.0]:
                _box("Dam_Turbine_Gallery", Vector3(x, 4, 25), Vector3(28, 8, 24), theme.wall, true)
        "cyber_lab":
            for x in [-60.0, 60.0]:
                _box("CyberLab_Clean_Room", Vector3(x, 4, 0), Vector3(30, 8, 88), theme.wall, true)
            for z in [-42.0, 42.0]:
                _box("CyberLab_Glass_Corridor", Vector3(0, 3, z), Vector3(92, 6, 8), theme.accent.darkened(0.28), true)
        "old_town":
            for x in [-68.0, -28.0, 28.0, 68.0]:
                _box("OldTown_Street_Block", Vector3(x, 7, 0), Vector3(24, 14, 56), theme.wall, true)
            for z in [-56.0, 56.0]:
                _box("OldTown_Cross_Street", Vector3(0, 0.1, z), Vector3(170, 0.2, 12), theme.ground.lightened(0.15), false)
        "airport":
            _box("Airport_Terminal_Wing", Vector3(0, 8, -66), Vector3(160, 16, 25), theme.wall, true)
            _box("Airport_Runway", Vector3(0, 0.12, 38), Vector3(180, 0.24, 42), theme.ground.lightened(0.12), false)
            for x in [-55.0, 55.0]:
                _box("Airport_Hangar", Vector3(x, 7, 5), Vector3(26, 14, 34), theme.accent.darkened(0.3), true)
        "chemical":
            for x in [-66.0, -22.0, 22.0, 66.0]:
                _prop_cylinder("Chemical_Process_Tank", Vector3(x, 7, -30), 10, 14, theme.wall)
                _box("Chemical_Containment_Bund", Vector3(x, 0.7, -30), Vector3(25, 1.4, 25), theme.accent.darkened(0.32), true)
            _box("Chemical_Pipe_Rack", Vector3(0, 12, 42), Vector3(160, 2, 5), theme.accent, true)
        "stadium":
            for side in [-1.0, 1.0]:
                _box("Stadium_Grandstand", Vector3(side * 70.0, 8, 0), Vector3(24, 16, 145), theme.wall, true)
            _box("Stadium_Pitch", Vector3(0, 0.12, 0), Vector3(92, 0.24, 112), Color("#315c43"), false)
            for z in [-62.0, 62.0]:
                _box("Stadium_End_Stand", Vector3(0, 6, z), Vector3(105, 12, 16), theme.accent.darkened(0.3), true)
        "sawmill":
            _box("Sawmill_Main_Shed", Vector3(0, 7, -62), Vector3(100, 14, 32), theme.wall, true)
            for x in [-68.0, -42.0, 42.0, 68.0]:
                _box("Sawmill_Log_Stack", Vector3(x, 2.5, 30), Vector3(18, 5, 34), theme.accent.darkened(0.28), true)
            _box("Sawmill_Sorting_Conveyor", Vector3(0, 2, 0), Vector3(9, 0.8, 155), theme.wall, true)
        "citadel":
            for x in [-70.0, 70.0]:
                _box("Citadel_Curtain_Wall", Vector3(x, 9, 0), Vector3(12, 18, 140), theme.wall, true)
            for z in [-62.0, 62.0]:
                _box("Citadel_Cross_Wall", Vector3(0, 8, z), Vector3(145, 16, 10), theme.wall, true)
            _box("Citadel_Keep", Vector3(0, 12, 0), Vector3(34, 24, 34), theme.accent.darkened(0.3), true)
        _:
            _build_lane("MID", Vector3.ZERO, Vector3(0, 0, -1), theme, 44, 12)
            _build_lane("ALPHA_FLANK", Vector3(-58, 0, 0), Vector3(0, 0, -1), theme, 20, 7)
            _build_lane("BRAVO_FLANK", Vector3(58, 0, 0), Vector3(0, 0, -1), theme, 20, 7)


func _architectural_detail_pass(theme: Dictionary) -> void:
    # Perimeter service infrastructure adds readable scale and material layering
    # without obstructing the canonical combat lanes or objective approaches.
    for index in range(4):
        var side_x := -1.0 if index % 2 == 0 else 1.0
        var side_z := -1.0 if index < 2 else 1.0
        var anchor := Vector3(side_x * 88.0, 0.0, side_z * 78.0)
        var console := PropKit.build_interior_console()
        console.name = "Arena_Service_Console_%02d" % index
        console.position = anchor
        console.rotation.y = 0.0 if side_x < 0.0 else PI
        console.scale = Vector3(0.72, 0.72, 0.72)
        console.set_meta("environment_role", "perimeter_utility")
        add_child(console)
        var pipe := PropKit.build_pipe_run(7.5, 0.085)
        pipe.name = "Arena_Utility_Pipe_%02d" % index
        pipe.position = anchor + Vector3(0.0, 2.45, side_z * 2.6)
        pipe.rotation.y = PI * 0.5 if index % 2 == 0 else 0.0
        pipe.set_meta("environment_role", "perimeter_service_pipe")
        add_child(pipe)
        var junction := MeshInstance3D.new()
        junction.name = "Arena_Conduit_Junction_%02d" % index
        var junction_mesh := BoxMesh.new()
        junction_mesh.size = Vector3(0.42, 0.36, 0.24)
        junction.mesh = junction_mesh
        var junction_material := StandardMaterial3D.new()
        junction_material.albedo_color = theme.wall.darkened(0.32)
        junction_material.metallic = 0.68
        junction_material.roughness = 0.42
        junction.material_override = junction_material
        junction.position = anchor + Vector3(-side_x * 1.2, 2.45, side_z * 2.6)
        add_child(junction)
        var status_light := OmniLight3D.new()
        status_light.name = "Arena_Service_Status_Light_%02d" % index
        status_light.position = anchor + Vector3(-side_x * 1.2, 3.0, side_z * 2.6)
        status_light.light_color = theme.accent
        status_light.light_energy = 0.42
        status_light.omni_range = 5.5
        status_light.shadow_enabled = false
        add_child(status_light)
        var marker := Label3D.new()
        marker.name = "Arena_Service_Marker_%02d" % index
        marker.text = "UTILITY / 0%d" % (index + 1)
        marker.font_size = 24
        marker.pixel_size = 0.012
        marker.modulate = theme.accent.lightened(0.2)
        marker.position = anchor + Vector3(0.0, 2.05, side_z * 2.9)
        marker.rotation.y = PI if side_x > 0.0 else 0.0
        add_child(marker)
        # Compact service gantry: load-bearing uprights, a cross member and a
        # cable tray make the perimeter read as built infrastructure, not props.
        for post_side in [-1.0, 1.0]:
            _box("Arena_Gantry_Column_%02d_%s" % [index, str(post_side)], anchor + Vector3(post_side * 3.2, 3.1, side_z * 4.2), Vector3(0.34, 6.2, 0.34), theme.wall.darkened(0.24), true)
            _box("Arena_Gantry_BaseFoot_%02d_%s" % [index, str(post_side)], anchor + Vector3(post_side * 3.2, 0.18, side_z * 4.2), Vector3(0.72, 0.36, 0.72), theme.accent.darkened(0.38), true)
        _box("Arena_Gantry_CrossBeam_%02d" % index, anchor + Vector3(0.0, 6.15, side_z * 4.2), Vector3(7.0, 0.42, 0.42), theme.wall.darkened(0.18), true)
        _box("Arena_Gantry_CableTray_%02d" % index, anchor + Vector3(0.0, 5.65, side_z * 4.2), Vector3(6.6, 0.12, 0.28), theme.accent.darkened(0.34), true)
        var cable_run := PropKit.build_pipe_run(5.8, 0.045)
        cable_run.name = "Arena_Gantry_CableRun_%02d" % index
        cable_run.position = anchor + Vector3(0.0, 5.42, side_z * 4.2)
        cable_run.rotation.y = PI * 0.5
        cable_run.set_meta("environment_role", "overhead_cable_tray")
        add_child(cable_run)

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
    for i in range(6):
        var side := -1.0 if i % 2 == 0 else 1.0
        var cover := PropKit.build_cover_wall(3.8 if i % 3 == 0 else 3.2, 1.35 + float(i % 2) * 0.18, i)
        cover.name = "AuthoredCover_%s_%02d" % [str(at.x), i]
        cover.add_to_group("destructible")
        cover.set_meta("destructible_kind", "cover")
        cover.set_meta("destructible_hp", 72.0)
        cover.position = at + Vector3(side * float(5 + (i / 2) * 4), 0.0, float((i % 3) * 5 - 5))
        cover.rotation.y = deg_to_rad(90.0 if i % 2 == 0 else 0.0)
        add_child(cover)
    var console := PropKit.build_interior_console()
    console.name = "TacticalConsole_%s" % str(at.x)
    console.position = at + Vector3(0, 0, 9.0)
    add_child(console)
    var pipe := PropKit.build_pipe_run(3.4, 0.075)
    pipe.name = "ServicePipe_%s" % str(at.x)
    pipe.position = at + Vector3(-8.0, 2.4, 6.0)
    add_child(pipe)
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
    var surface_role := label.to_lower()
    # Distinct PBR response for coated steel, glass, concrete, rubberized cover and wayfinding.
    if surface_role.contains("glass") or surface_role.contains("window") or surface_role.contains("glazing"):
        mat.roughness = 0.16
        mat.metallic = 0.34
        mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
        mat.albedo_color.a = 0.72
    elif surface_role.contains("rail") or surface_role.contains("pipe") or surface_role.contains("crane") or surface_role.contains("track"):
        mat.roughness = 0.32
        mat.metallic = 0.82
    elif surface_role.contains("sandbag") or surface_role.contains("cover") or surface_role.contains("ground") or surface_role.contains("road"):
        mat.roughness = 0.94
        mat.metallic = 0.02
    elif surface_role.contains("mark") or surface_role.contains("beacon") or surface_role.contains("shield"):
        mat.roughness = 0.38
        mat.metallic = 0.28
        mat.emission_enabled = true
        mat.emission = color
        mat.emission_energy_multiplier = 0.22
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

func _unique_landmarks(theme: Dictionary) -> void:
    match map_id:
        "harbor":
            for i in range(3):
                _box("DockContainer",Vector3(-70.0+i*70.0,2.4,-72),Vector3(26,4.8,9),theme.accent.darkened(0.35),true)
                _box("CraneMast",Vector3(-72.0+i*70.0,15,-72),Vector3(2,30,2),theme.wall,true)
                _box("CraneBoom",Vector3(-57.0+i*70.0,29,-72),Vector3(32,1.4,1.4),theme.accent,true)
        "desert":
            for x in [-65.0,65.0]:
                _box("SandstoneArchPillar",Vector3(x,6,-45),Vector3(5,12,5),theme.wall,true)
            _box("SandstoneArchLintel",Vector3(0,12,-45),Vector3(135,3,5),theme.wall,true)
            _box("MarketCanopy",Vector3(0,4,70),Vector3(38,0.5,24),theme.accent,true)
        "snow":
            _box("IcebreakerHull",Vector3(0,3,-80),Vector3(54,6,14),theme.wall,true)
            for x in [-20.0,0.0,20.0]:
                _box("PolarResearchModule",Vector3(x,5,-58),Vector3(16,10,12),theme.accent.darkened(0.3),true)
        "rooftops":
            _box("HelipadDeck",Vector3(0,0.25,-75),Vector3(42,0.5,42),theme.wall,true)
            _box("HelipadH",Vector3(0,0.65,-75),Vector3(12,0.1,3),theme.accent,false)
            _box("Skybridge",Vector3(0,9,0),Vector3(14,1,62),theme.accent.darkened(0.25),true)
        "factory":
            for x in [-55.0,55.0]:
                _prop_cylinder("FoundryStack",Vector3(x,17,-70),5,34,theme.wall)
            _box("OverheadCrane",Vector3(0,22,10),Vector3(150,1.4,2),theme.accent,true)
        "night_dock":
            for index in range(2):
                var x := -65.0 if index == 0 else 65.0
                var light := OmniLight3D.new()
                light.name = "NightDock_SodiumLight_%02d" % index
                light.position = Vector3(x,12,-55)
                light.light_color = theme.accent
                light.light_energy = 5.0
                light.omni_range = 38.0
                add_child(light)
        "range":
            _box("TrainingTrench",Vector3(0,-0.1,0),Vector3(110,1.8,9),theme.wall.darkened(0.25),true)
            for x in [-75.0,75.0]:
                _box("WatchTower",Vector3(x,10,0),Vector3(6,20,6),theme.accent.darkened(0.3),true)
        "bunker":
            for z in [-60.0,0.0,60.0]:
                _box("BlastDoor",Vector3(0,5,z),Vector3(18,10,1.2),theme.accent.darkened(0.35),true)
        "oil_rig":
            for x in [-55.0,55.0]:
                for z in [-55.0,55.0]:
                    _prop_cylinder("OilRigLeg",Vector3(x,13,z),2.2,26,theme.wall)
            _box("DrillDeck",Vector3(0,26,0),Vector3(145,2,100),theme.accent.darkened(0.3),true)
        "monastery":
            _box("BellTower",Vector3(0,18,-65),Vector3(13,36,13),theme.wall,true)
            _box("StoneBridge",Vector3(0,1,0),Vector3(24,2,100),theme.accent.darkened(0.3),true)
        "station":
            for z in [-48.0,0.0,48.0]:
                _box("RailTrack",Vector3(0,0.15,z),Vector3(160,0.3,4),theme.wall.darkened(0.3),true)
                _box("TrainCar",Vector3(0,3,z+8),Vector3(66,6,10),theme.accent.darkened(0.25),true)
            _box("StationConcourse",Vector3(0,13,0),Vector3(130,1,18),theme.wall,true)
        "jungle":
            for x in [-70.0,-25.0,25.0,70.0]:
                _prop_cylinder("PalmTrunk",Vector3(x,7,-60),0.8,14,Color("#725638"))
                _box("ResearchBunker",Vector3(x,3,50),Vector3(15,6,12),theme.wall,true)
        "dam":
            _box("HydroDamWall",Vector3(0,25,-78),Vector3(170,50,12),theme.wall,true)
            _prop_cylinder("TurbineHall",Vector3(0,7,-55),18,14,theme.accent.darkened(0.25))
        "cyber_lab":
            for x in [-45.0,-15.0,15.0,45.0]:
                for z in [-45.0,45.0]:
                    _box("ServerRack",Vector3(x,5,z),Vector3(8,10,5),theme.accent.darkened(0.4),true)
            _box("GlassTestCapsule",Vector3(0,6,0),Vector3(18,12,18),theme.accent.darkened(0.5),false)
        "old_town":
            _box("TownSquare",Vector3(0,0.1,0),Vector3(48,0.2,48),theme.accent.darkened(0.3),false)
            for x in [-60.0,60.0]:
                _box("CafeAwning",Vector3(x,4,0),Vector3(18,0.6,12),theme.accent,true)
        "airport":
            _box("AirportTerminal",Vector3(0,9,-70),Vector3(120,18,24),theme.wall,true)
            _box("ControlTower",Vector3(70,20,-55),Vector3(12,40,12),theme.accent.darkened(0.25),true)
            _box("AircraftFuselage",Vector3(-45,5,55),Vector3(62,5,10),theme.wall,true)
        "chemical":
            for x in [-65.0,-20.0,25.0,70.0]:
                _prop_cylinder("ChemicalTank",Vector3(x,7,-55),9,14,theme.wall)
            _box("PipeRack",Vector3(0,14,30),Vector3(140,2,4),theme.accent,true)
        "stadium":
            for side in [-1.0,1.0]:
                _box("Grandstand",Vector3(side*72.0,10,0),Vector3(22,20,140),theme.wall,true)
            _box("Pitch",Vector3(0,0.1,0),Vector3(70,0.2,105),Color("#315c43"),false)
        "sawmill":
            for i in range(8):
                _prop_cylinder("LogStack",Vector3(-70.0+float(i)*20.0,2,55),2.0,24,Color("#986b43"))
            _box("TimberWarehouse",Vector3(0,8,-65),Vector3(90,16,30),theme.wall,true)
        "citadel":
            for x in [-75.0,75.0]:
                for z in [-70.0,70.0]:
                    _box("CitadelBastion",Vector3(x,13,z),Vector3(20,26,20),theme.wall,true)
            _box("KeepTower",Vector3(0,20,0),Vector3(28,40,28),theme.accent.darkened(0.3),true)
func _instantiate_authored_map_interior() -> void:
    var module_id := ""
    var instance_name := ""
    var world_position := Vector3.ZERO
    match map_id:
        "harbor":
            module_id = "harbor_warehouse_interior"
            instance_name = "BLACK_TIDE_Harbor_Warehouse_Interior"
            world_position = Vector3(-72.0, 0.0, 62.0)
        "bunker":
            module_id = "bunker_command_interior"
            instance_name = "BLACK_TIDE_Bunker_Command_Interior"
            world_position = Vector3(0.0, 0.0, 76.0)
        "cyber_lab":
            module_id = "cyber_lab_interior"
            instance_name = "BLACK_TIDE_Cyber_Lab_Interior"
            world_position = Vector3(0.0, 0.0, 76.0)
    if module_id.is_empty():
        return
    var module_path := "res://assets/models/environment/modular/%s.glb" % module_id
    if not ResourceLoader.exists(module_path):
        push_warning("BLACK TIDE authored map interior is missing: " + module_path)
        return
    var packed := load(module_path) as PackedScene
    if packed == null:
        push_warning("BLACK TIDE authored map interior could not be loaded: " + module_path)
        return
    var instance := packed.instantiate() as Node3D
    if instance == null:
        push_warning("BLACK TIDE authored map interior root is not Node3D: " + module_path)
        return
    instance.name = instance_name
    instance.position = world_position
    instance.set_meta("art_pipeline", "Blender-authored modular interior")
    instance.set_meta("module_id", module_id)
    add_child(instance)
    _build_authored_module_collisions(instance)

func _build_authored_module_collisions(parent: Node) -> void:
    for child in parent.get_children():
        if child is MeshInstance3D and child.mesh != null:
            var body := StaticBody3D.new()
            body.name = "%s_CollisionBody" % child.name
            var shape_node := CollisionShape3D.new()
            shape_node.shape = child.mesh.create_trimesh_shape()
            if shape_node.shape != null:
                body.add_child(shape_node)
                child.add_child(body)
        _build_authored_module_collisions(child)

func _prop_cylinder(label: String, at: Vector3, radius: float, height: float, color: Color) -> void:
    var node := MeshInstance3D.new()
    node.name = label
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = height
    node.mesh = mesh
    var mat := StandardMaterial3D.new()
    mat.albedo_color = color
    mat.roughness = 0.72
    mat.metallic = 0.28
    mat.uv1_triplanar = true
    node.material_override = mat
    node.position = at
    add_child(node)

func _combat_details(theme: Dictionary) -> void:
    for sector in [["A",Vector3(-55,0,0)],["B",Vector3(55,0,0)]]:
        var label := str(sector[0])
        var center: Vector3 = sector[1]
        for index in range(7):
            var angle := TAU*float(index)/7.0
            var radius := 7.0+rng.randf_range(-1.0,2.0)
            var cover_at := center+Vector3(cos(angle)*radius,1.0,sin(angle)*radius)
            var cover_size := Vector3(rng.randf_range(2.0,4.2),rng.randf_range(1.3,2.2),rng.randf_range(1.4,2.5))
            _box("Sector_%s_Cover_%02d" % [label,index],cover_at,cover_size,theme.wall.darkened(rng.randf_range(0.08,0.28)),true)
        for side in [-1.0,1.0]:
            _box("Sector_%s_Sandbag_%s" % [label,str(side)],center+Vector3(side*12.0,0.7,side*3.0),Vector3(5.5,1.4,2.0),theme.ground.darkened(0.16),true)
        var beacon := OmniLight3D.new()
        beacon.name = "Sector_%s_Floodlight" % label
        beacon.position = center+Vector3(0,7,0)
        beacon.light_color = theme.accent
        beacon.light_energy = 1.6
        beacon.omni_range = 24.0
        beacon.shadow_enabled = false
        add_child(beacon)
        var dust := GPUParticles3D.new()
        dust.name = "Sector_%s_Atmosphere" % label
        dust.amount = 22
        dust.lifetime = 4.5
        dust.emitting = true
        dust.visibility_aabb = AABB(Vector3(-12,-2,-12),Vector3(24,12,24))
        var particle_material := ParticleProcessMaterial.new()
        particle_material.direction = Vector3(0.15,0.25,0.0)
        particle_material.spread = 55.0
        particle_material.initial_velocity_min = 0.12
        particle_material.initial_velocity_max = 0.55
        particle_material.gravity = Vector3(0,0.025,0)
        particle_material.scale_min = 0.035
        particle_material.scale_max = 0.09
        particle_material.color = Color(theme.accent.r,theme.accent.g,theme.accent.b,0.28)
        dust.process_material = particle_material
        var particle_mesh := SphereMesh.new()
        particle_mesh.radius = 0.12
        particle_mesh.height = 0.24
        dust.draw_pass_1 = particle_mesh
        dust.position = center+Vector3(0,0.5,0)
        add_child(dust)
    for index in range(4):
        var lamp := OmniLight3D.new()
        lamp.name = "Arena_Perimeter_Light_%d" % index
        lamp.position = Vector3(-82.0+float(index%2)*164.0,9.0,-72.0+float(index/2)*144.0)
        lamp.light_color = theme.accent.lightened(0.15)
        lamp.light_energy = 1.15
        lamp.omni_range = 26.0
        add_child(lamp)

func _barrel(at: Vector3, theme: Dictionary) -> void:
    var barrel := StaticBody3D.new()
    barrel.name = "ExplosiveFuelDrum"
    barrel.position = at
    barrel.add_to_group("destructible")
    barrel.set_meta("destructible_kind", "barrel")
    barrel.set_meta("destructible_hp", 42.0)
    var mesh := MeshInstance3D.new()
    var cylinder := CylinderMesh.new()
    cylinder.top_radius = 0.38
    cylinder.bottom_radius = 0.38
    cylinder.height = 1.3
    mesh.mesh = cylinder
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color("#A64B32")
    mat.metallic = 0.68
    mat.roughness = 0.42
    mesh.material_override = mat
    barrel.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := CylinderShape3D.new()
    shape.radius = 0.38
    shape.height = 1.3
    collision.shape = shape
    barrel.add_child(collision)
    add_child(barrel)
