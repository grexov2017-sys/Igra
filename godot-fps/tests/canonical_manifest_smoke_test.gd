extends SceneTree
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
func _initialize() -> void:
    var weapons := WeaponCatalog.all()
    var attachments := WeaponCatalog.attachments()
    assert(weapons.size() == 120, "expected 120 weapons")
    assert(attachments.size() == 25, "expected 25 attachments")
    var ids := {}
    for item in weapons:
        assert(not ids.has(item.id), "duplicate weapon id")
        ids[item.id] = true
        assert(int(item.damage) > 0 and int(item.rpm) > 0)
    var maps = JSON.parse_string(FileAccess.get_file_as_string("res://data/map_geometry_manifest.json"))
    assert(typeof(maps) == TYPE_DICTIONARY and maps.get("maps", []).size() == 21)
    var map_ids := {}
    for map in maps.maps:
        assert(map.spawns.size() >= 4 and map.covers.size() >= 3)
        assert(map.sectors.has("A") and map.sectors.has("B"))
        assert(map.navigation_nodes.size() >= 4)
        map_ids[map.map_id] = true
    assert(map_ids.size() == 21)
    print("BLACK TIDE CANONICAL WEAPON AND MAP MANIFEST TESTS PASSED")
    quit(0)
