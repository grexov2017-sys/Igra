extends SceneTree

const OSMBuilder = preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const AssetLoader = preload("res://scripts/world/AssetLoader.gd")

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

    var loader := AssetLoader.new()
    root.add_child(loader)
    var material := loader.load_pbr_material("brick")
    if material.albedo_texture == null:
        push_error("Imported PBR albedo texture was not loaded through ResourceLoader")
        quit(1)
        return
    print("BLACK TIDE OSM AND PBR RESOURCE TESTS PASSED")
    quit(0)
