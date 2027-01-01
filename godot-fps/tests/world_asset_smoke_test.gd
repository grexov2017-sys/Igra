extends SceneTree

const OSMBuilder = preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const AssetLoader = preload("res://scripts/world/AssetLoader.gd")
const LevelBuilder = preload("res://scripts/world/LevelBuilder.gd")

func _initialize() -> void:
    call_deferred("_run")

func _count_named_nodes(parent: Node, prefix: String, expected_type: Variant) -> int:
    var count := 0
    for child in parent.get_children():
        if str(child.name).begins_with(prefix) and is_instance_of(child, expected_type):
            count += 1
        count += _count_named_nodes(child, prefix, expected_type)
    return count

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
    var fallback_buildings := _count_named_nodes(fallback, "ApartmentBlock", StaticBody3D)
    var fallback_roads := _count_road_nodes(fallback)
    print("SHLYUZ FALLBACK COUNTS: buildings=%d roads=%d children=%d" % [fallback_buildings, fallback_roads, fallback.get_child_count()])
    if fallback_buildings < 15 or fallback_roads < 3:
        push_error("Shlyuz fallback must build a compact city grid, not an empty ground plane (buildings=%d roads=%d)" % [fallback_buildings, fallback_roads])
        quit(1)
        return
    fallback.free()

    var loader := AssetLoader.new()
    root.add_child(loader)
    var material := loader.load_pbr_material("brick")
    if material.albedo_texture == null:
        push_error("Imported PBR albedo texture was not loaded through ResourceLoader")
        quit(1)
        return
    print("BLACK TIDE OSM AND PBR RESOURCE TESTS PASSED")
    quit(0)
