extends SceneTree

const OSMBuilder = preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const AssetLoader = preload("res://scripts/world/AssetLoader.gd")
const LevelBuilder = preload("res://scripts/world/LevelBuilder.gd")
const ArenaBuilder = preload("res://scripts/world/TacticalArenaBuilder.gd")

func _initialize() -> void:
    call_deferred("_run")

func _count_building_bodies(parent: Node) -> int:
    var count := 0
    for child in parent.get_children():
        if child is StaticBody3D and str(child.name).begins_with("ApartmentBlock"):
            count += 1
        count += _count_building_bodies(child)
    return count

func _count_collision_bodies(parent: Node) -> int:
    var count := 0
    for child in parent.get_children():
        if child is StaticBody3D and str(child.name).ends_with("_CollisionBody"):
            count += 1
        count += _count_collision_bodies(child)
    return count

func _count_authored_static_shapes(parent: Node) -> int:
    var count := 0
    for child in parent.get_children():
        if child is StaticBody3D:
            for shape_node in child.get_children():
                if shape_node is CollisionShape3D and shape_node.shape != null:
                    count += 1
        count += _count_authored_static_shapes(child)
    return count

func _has_static_collision(node: Node) -> bool:
    if not node is StaticBody3D:
        return false
    for child in node.get_children():
        if child is CollisionShape3D and child.shape != null:
            return true
    return false

func _count_valid_collision_shapes(parent: Node) -> int:
    var count := 0
    for child in parent.get_children():
        if child is StaticBody3D and str(child.name).ends_with("_CollisionBody"):
            for shape_node in child.get_children():
                if shape_node is CollisionShape3D and shape_node.shape != null:
                    count += 1
        count += _count_valid_collision_shapes(child)
    return count

func _count_geometry_with_range(parent: Node, expected_begin: float, expected_end: float) -> int:
    var count := 0
    for child in parent.get_children():
        if child is GeometryInstance3D and is_equal_approx(child.visibility_range_begin, expected_begin) and is_equal_approx(child.visibility_range_end, expected_end):
            count += 1
        count += _count_geometry_with_range(child, expected_begin, expected_end)
    return count

func _find_named_node(parent: Node, target_name: String) -> Node:
    for child in parent.get_children():
        if str(child.name) == target_name:
            return child
        var nested := _find_named_node(child, target_name)
        if nested != null:
            return nested
    return null

func _count_road_nodes(parent: Node) -> int:
    var count := 0
    for child in parent.get_children():
        var node_name := str(child.name)
        if node_name.begins_with("Balt") or node_name.begins_with("Siren") or node_name.begins_with("Сирен") or node_name.begins_with("Truz"):
            count += 1
        count += _count_road_nodes(child)
    return count

func _run() -> void:
    var builder := OSMBuilder.new()
    var height_from_number: float = builder._building_height({"height_m": 12.5}, PackedVector2Array())
    var height_from_unit: float = builder._building_height({"height": "18 m"}, PackedVector2Array())
    var height_from_levels: float = builder._building_height({"building:levels": "5"}, PackedVector2Array())
    if not is_equal_approx(height_from_number, 12.5):
        push_error("OSM numeric height parsing failed")
        quit(1)
        return
    if not is_equal_approx(height_from_unit, 18.0):
        push_error("OSM height with unit parsing failed")
        quit(1)
        return
    if not is_equal_approx(height_from_levels, 15.0):
        push_error("OSM building:levels parsing failed")
        quit(1)
        return

    var fallback := LevelBuilder.new()
    root.add_child(fallback)
    fallback.build("shlyuz")
    var fallback_buildings := _count_building_bodies(fallback)
    var fallback_roads := _count_road_nodes(fallback)
    print("SHLYUZ FALLBACK COUNTS: buildings=%d roads=%d children=%d" % [fallback_buildings, fallback_roads, fallback.get_child_count()])
    if fallback_buildings < 15 or fallback_roads < 3:
        push_error("Shlyuz fallback must build a compact city grid, not an empty ground plane (buildings=%d roads=%d)" % [fallback_buildings, fallback_roads])
        quit(1)
        return
    var shlyuz_interior := fallback.get_node_or_null("BLACK_TIDE_Shlyuz_Apartment_07")
    if shlyuz_interior == null or shlyuz_interior.get_meta("art_pipeline","") != "Blender-authored modular interior":
        push_error("Shlyuz must instantiate its Blender-authored apartment interior")
        quit(1)
        return
    if _find_named_node(shlyuz_interior,"Kitchen_Counter") == null or _find_named_node(shlyuz_interior,"Bedroom_Bed_Frame") == null or _find_named_node(shlyuz_interior,"Apartment_Electrical_Cabinet") == null:
        push_error("Shlyuz apartment interior is missing authored kitchen, bedroom or electrical details")
        quit(1)
        return
    if _count_authored_static_shapes(shlyuz_interior) < 20:
        push_error("Shlyuz apartment interior collision coverage is incomplete")
        quit(1)
        return
    fallback.free()

    var factory := LevelBuilder.new()
    root.add_child(factory)
    factory.build("factory")
    var interior_path := "res://assets/models/environment/black_tide_industrial_interior.glb"
    if ResourceLoader.exists(interior_path):
        var authored_interior := factory.get_node_or_null("BLACK_TIDE_Authored_Industrial_Interior")
        if authored_interior == null or not str(authored_interior.get_meta("art_pipeline", "")).begins_with("Blender"):
            push_error("Factory arena did not instantiate the Blender-authored industrial interior")
            quit(1)
            return
        if not ResourceLoader.exists("res://assets/models/environment/black_tide_industrial_interior_lod1.glb") or not ResourceLoader.exists("res://assets/models/environment/black_tide_industrial_interior_collision.glb"):
            push_error("Factory interior LOD1 or collision asset is missing")
            quit(1)
            return
        if factory.get_node_or_null("BLACK_TIDE_Industrial_Interior_LOD1") == null:
            push_error("Factory runtime LOD1 scene was not instantiated")
            quit(1)
            return
        if _find_named_node(authored_interior, "Wall_Service_Panel_Frame") == null or _find_named_node(authored_interior, "Fire_Suppression_Cylinder") == null or _find_named_node(authored_interior, "Bay_Identification_Plate") == null:
            push_error("Factory authored interior is missing the new service-wall and safety dressing")
            quit(1)
            return
        if _count_collision_bodies(factory) < 1 or _count_valid_collision_shapes(factory) < 1:
            push_error("Factory collision GLB did not produce valid runtime StaticBody3D collision shapes")
            quit(1)
            return
        var lod0_geometry := _count_geometry_with_range(authored_interior, 0.0, 38.0)
        var lod1_geometry := _count_geometry_with_range(factory.get_node("BLACK_TIDE_Industrial_Interior_LOD1"), 38.0, 110.0)
        if lod0_geometry < 1 or lod1_geometry < 7:
            push_error("Factory LOD geometry/ranges are incomplete (LOD0=%d LOD1=%d)" % [lod0_geometry, lod1_geometry])
            quit(1)
            return
        var collision_root := factory.get_node_or_null("BLACK_TIDE_Industrial_Interior_Collision")
        if collision_root == null or (collision_root is Node3D and collision_root.visible):
            push_error("Factory collision source must remain hidden from rendering")
            quit(1)
            return
        if _find_named_node(collision_root, "COL_DoorOpening") != null:
            push_error("Factory collision must not contain the obsolete overlapping door-opening proxy")
            quit(1)
            return
        print("BLACK TIDE BLENDER INTERIOR, RUNTIME LOD RANGES AND COLLISION SHAPES PASSED")
    else:
        push_error("Blender-authored factory interior GLB was not generated")
        quit(1)
        return
    factory.free()

    var map_catalog := preload("res://scripts/world/MapCatalog.gd")
    if map_catalog.all_maps().size() != 21:
        push_error("BLACK TIDE map catalogue must expose all 21 planned locations")
        quit(1)
        return
    var specialized_landmarks := {
        "harbor":"Harbor_Cargo_Ship_Hull",
        "desert":"Desert_Aircraft_Hangar",
        "snow":"Snow_Research_Main",
        "rooftops":"Rooftops_Aerial_Skybridge",
        "night_dock":"NightDock_Warehouse",
        "range":"Range_Command_Building",
        "bunker":"Bunker_Main_Chamber",
        "oil_rig":"Rig_Drilling_Tower",
        "monastery":"Monastery_Chapel",
        "station":"Station_Concourse",
        "jungle":"Jungle_Research_Lab",
        "dam":"Dam_Main_Spillway",
        "cyber_lab":"CyberLab_White_Core",
        "old_town":"OldTown_Main_Square",
        "airport":"Airport_Terminal",
        "chemical":"Chemical_Main_Plant",
        "stadium":"Stadium_Field",
        "sawmill":"Sawmill_Main_Shed",
        "citadel":"Citadel_Keep"
    }
    for map_id in specialized_landmarks:
        var arena := ArenaBuilder.new()
        root.add_child(arena)
        arena.build(map_id)
        var landmark := _find_named_node(arena, str(specialized_landmarks[map_id]))
        if landmark == null:
            push_error("Specialized arena %s is missing its authored landmark %s" % [map_id, specialized_landmarks[map_id]])
            quit(1)
            return
        if arena.get_child_count() < 20:
            push_error("Specialized arena %s has insufficient authored environment geometry" % map_id)
            quit(1)
            return
        if _find_named_node(arena, "Arena_Service_Console_00") == null or _find_named_node(arena, "Arena_Utility_Pipe_00") == null or _find_named_node(arena, "Arena_Service_Status_Light_00") == null:
            push_error("Arena %s is missing perimeter utility dressing, service piping or status lighting" % map_id)
            quit(1)
            return
        if _find_named_node(arena, "Arena_Service_Marker_03") == null:
            push_error("Arena %s is missing its fourth environmental service marker" % map_id)
            quit(1)
            return
        for gantry_name in ["Arena_Gantry_Column_00_-1.0", "Arena_Gantry_BaseFoot_00_-1.0", "Arena_Gantry_CrossBeam_00", "Arena_Gantry_CableTray_00", "Arena_Gantry_CableRun_00"]:
            if _find_named_node(arena, gantry_name) == null:
                push_error("Arena %s is missing structural service gantry component %s" % [map_id, gantry_name])
                quit(1)
                return
        for physical_name in ["Arena_Gantry_Column_00_-1.0", "Arena_Gantry_BaseFoot_00_-1.0", "Arena_Gantry_CrossBeam_00", "Arena_Gantry_CableTray_00"]:
            var physical_part := _find_named_node(arena, physical_name)
            if physical_part == null or not _has_static_collision(physical_part):
                push_error("Arena %s structural gantry part %s is missing its physical collision shape" % [map_id, physical_name])
                quit(1)
                return
        var cable_tray := _find_named_node(arena, "Arena_Gantry_CableTray_00")
        var cable_mesh := cable_tray.find_child("*", true, false) as MeshInstance3D if cable_tray != null else null
        if cable_mesh == null or cable_mesh.material_override == null:
            push_error("Arena %s gantry cable tray is missing its authored PBR surface" % map_id)
            quit(1)
            return
        var arena_world := _find_named_node(arena, "WorldEnvironment") as WorldEnvironment
        if arena_world == null or arena_world.environment == null or not arena_world.environment.glow_enabled:
            push_error("Arena %s is missing its configured cinematic PBR environment and restrained glow" % map_id)
            quit(1)
            return
        if arena_world != null and arena_world.get_parent() != arena:
            push_error("Arena %s must own an isolated WorldEnvironment instead of borrowing another map's lighting" % map_id)
            quit(1)
            return
        for fill_index in range(4):
            if _find_named_node(arena, "Arena_Architectural_Fill_%02d" % fill_index) == null:
                push_error("Arena %s is missing architectural fill light %d" % [map_id, fill_index])
                quit(1)
                return
        if _find_named_node(arena, "Arena_Objective_Rim_Light") == null:
            push_error("Arena %s is missing objective rim lighting" % map_id)
            quit(1)
            return
        if _count_authored_static_shapes(arena) < 10:
            push_error("Specialized arena %s is missing physical collision for its authored environment" % map_id)
            quit(1)
            return
        var module_name := ""
        if map_id == "harbor":
            module_name = "BLACK_TIDE_Harbor_Warehouse_Interior"
        elif map_id == "bunker":
            module_name = "BLACK_TIDE_Bunker_Command_Interior"
        elif map_id == "cyber_lab":
            module_name = "BLACK_TIDE_Cyber_Lab_Interior"
        if not module_name.is_empty():
            var module_node := arena.get_node_or_null(module_name)
            if module_node == null:
                push_error("Map %s did not instantiate its Blender-authored interior" % map_id)
                quit(1)
                return
            if _count_authored_static_shapes(module_node) < 20:
                push_error("Map %s Blender interior collision coverage is incomplete" % map_id)
                quit(1)
                return
        arena.free()
    print("BLACK TIDE 21-MAP CATALOGUE AND 19 SPECIALIZED ARENA LAYOUTS PASSED")

    var loader := AssetLoader.new()
    root.add_child(loader)
    var material := loader.load_pbr_material("brick")
    if material.albedo_texture == null:
        push_error("Imported PBR albedo texture was not loaded through ResourceLoader")
        quit(1)
        return
    print("BLACK TIDE OSM AND PBR RESOURCE TESTS PASSED")
    quit(0)
