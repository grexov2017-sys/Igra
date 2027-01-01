extends SceneTree

const OSMBuilder = preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const AssetLoader = preload("res://scripts/world/AssetLoader.gd")
const LevelBuilder = preload("res://scripts/world/LevelBuilder.gd")

func _initialize() -> void:
    call_deferred("_run")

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
    var fallback_buildings := 0
    var fallback_roads := 0
    for child in fallback.get_children():
        if str(child.name).begins_with("ApartmentBlock") and child is StaticBody3D:
            fallback_buildings += 1
        if str(child.name).begins_with("Balt") or str(child.name).begins_with("Сирен") or str(child.name).begins_with("Truz"):
            fallback_roads += 1
    if fallback_buildings < 15 or fallback_roads < 3:
        push_error("Shlyuz fallback must build a compact city grid, not an empty ground plane")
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
