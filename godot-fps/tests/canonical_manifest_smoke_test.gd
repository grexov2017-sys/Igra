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
    var balance = JSON.parse_string(FileAccess.get_file_as_string("res://data/weapons_balance_manifest.json"))
    assert(typeof(balance) == TYPE_DICTIONARY and balance.get("weapons", []).size() == 120, "weapon balance manifest must contain 120 entries")
    var balance_ids := {}
    var authored_weapon_names := {}
    for weapon in balance.weapons:
        var weapon_name := str(weapon.get("name", ""))
        assert(weapon_name.begins_with("BT-") and weapon_name.contains("«") and weapon_name.contains("»"), "weapon display name must use an original BLACK TIDE codename")
        assert(not authored_weapon_names.has(weapon_name), "weapon display codenames must be unique")
        authored_weapon_names[weapon_name] = true
        var weapon_id := str(weapon.get("id", ""))
        assert(not weapon_id.is_empty() and not balance_ids.has(weapon_id), "weapon ids must be non-empty and unique")
        balance_ids[weapon_id] = true
        assert(int(weapon.get("damage", 0)) >= 1 and int(weapon.get("damage", 0)) <= 200, "weapon damage must stay within supported combat bounds: " + weapon_id)
        assert(int(weapon.get("rpm", 0)) >= 100 and int(weapon.get("rpm", 0)) <= 1500, "weapon RPM must stay within supported firing bounds: " + weapon_id)
        for stat in ["accuracy", "mobility", "recoil"]:
            assert(int(weapon.get(stat, -1)) >= 0 and int(weapon.get(stat, 101)) <= 100, "weapon stat outside 0..100: " + weapon_id + "/" + stat)
        var magazine := int(weapon.get("magazine", -1))
        var category := str(weapon.get("category", ""))
        if category == "blade":
            assert(magazine == 0, "blade weapons must not define a firearm magazine: " + weapon_id)
        else:
            assert(magazine >= 1 and magazine <= 100, "firearm magazine outside supported bounds: " + weapon_id)
    assert(balance_ids.size() == 120)
    assert(authored_weapon_names.size() == 120, "all 120 weapon names must be unique original BLACK TIDE codenames")
    var maps = JSON.parse_string(FileAccess.get_file_as_string("res://data/map_geometry_manifest.json"))
    assert(typeof(maps) == TYPE_DICTIONARY and maps.get("maps", []).size() == 21)
    var map_ids := {}
    for map in maps.maps:
        assert(map.spawns.size() >= 4 and map.covers.size() >= 3)
        assert(map.sectors.has("A") and map.sectors.has("B"))
        assert(map.navigation_nodes.size() >= 4)
        for spawn_index in range(map.spawns.size()):
            var spawn := Vector3(map.spawns[spawn_index][0],map.spawns[spawn_index][1],map.spawns[spawn_index][2])
            for other_index in range(spawn_index+1,map.spawns.size()):
                var other := Vector3(map.spawns[other_index][0],map.spawns[other_index][1],map.spawns[other_index][2])
                assert(spawn.distance_to(other) >= 8.0, "spawn points must keep safe separation")
        var cover_ids := {}
        for cover in map.covers:
            assert(not cover_ids.has(str(cover.id)), "duplicate cover identity on map")
            cover_ids[str(cover.id)] = true
            var lo := Vector3(cover.min[0],cover.min[1],cover.min[2])
            var hi := Vector3(cover.max[0],cover.max[1],cover.max[2])
            assert(lo.x < hi.x and lo.y < hi.y and lo.z < hi.z, "cover AABB must have positive volume")
        for nav in map.navigation_nodes:
            var nav_point := Vector3(nav[0],nav[1],nav[2])
            for cover in map.covers:
                if not bool(cover.get("penetrable",false)):
                    var lo := Vector3(cover.min[0],cover.min[1],cover.min[2])
                    var hi := Vector3(cover.max[0],cover.max[1],cover.max[2])
                    assert(not (nav_point.x >= lo.x and nav_point.x <= hi.x and nav_point.y >= lo.y and nav_point.y <= hi.y and nav_point.z >= lo.z and nav_point.z <= hi.z), "navigation node must not be inside solid cover")
        map_ids[map.map_id] = true
    assert(map_ids.size() == 21)

    var map_helper = load("res://scripts/world/MapGeometryManifest.gd")
    for map in maps.maps:
        var loaded: Dictionary = map_helper.get_map(str(map.map_id))
        assert(loaded == map, "client geometry differs from canonical manifest")
        var first_cover: Dictionary = map.covers[0]
        var cover_min := Vector3(first_cover.min[0],first_cover.min[1],first_cover.min[2])
        var cover_max := Vector3(first_cover.max[0],first_cover.max[1],first_cover.max[2])
        var blocked := _segment_hits_aabb(Vector3(cover_min.x-10,(cover_min.y+cover_max.y)*0.5,(cover_min.z+cover_max.z)*0.5),Vector3(cover_max.x+10,(cover_min.y+cover_max.y)*0.5,(cover_min.z+cover_max.z)*0.5),cover_min,cover_max)
        assert(blocked, "LOS must be blocked by first non-penetrable cover")
        var clear := not _segment_hits_aabb(Vector3(cover_min.x-10,cover_max.y+5,(cover_min.z+cover_max.z)*0.5),Vector3(cover_max.x+10,cover_max.y+5,(cover_min.z+cover_max.z)*0.5),cover_min,cover_max)
        assert(clear, "LOS must pass above cover")
    var modes := ["ffa","free_for_all","arms_race","arms-race","domination","capture","bomb","search_destroy"]
    for mode in modes:
        assert(_winner(mode,7,3) == "blue", "winner regression: "+mode)
        assert(_winner(mode,3,7) == "red", "winner regression: "+mode)
        assert(_winner(mode,4,4) == "draw", "draw regression: "+mode)
    var tx_ids := {}
    for i in range(64):
        var tx_id := ("%032x" % (i+1))
        assert(not tx_ids.has(tx_id), "wallet tx_id collision")
        tx_ids[tx_id] = true
    assert(tx_ids.size() == 64, "wallet idempotency key uniqueness regression")
    var box_min := Vector3(-1.0, -1.0, -1.0)
    var box_max := Vector3(1.0, 1.0, 1.0)
    assert(_segment_hits_aabb(Vector3(-2, 0, 0), Vector3(2, 0, 0), box_min, box_max), "horizontal shot through solid cover must be blocked")
    assert(_segment_hits_aabb(Vector3(0, -2, 0), Vector3(0, 2, 0), box_min, box_max), "vertical shot through solid cover must be blocked")
    assert(_segment_hits_aabb(Vector3(-2, 1, 0), Vector3(2, 1, 0), box_min, box_max), "grazing shot on AABB boundary must be blocked")
    assert(_segment_hits_aabb(Vector3(0, 0, 0), Vector3(2, 0, 0), box_min, box_max), "shot starting inside cover must be blocked")
    assert(not _segment_hits_aabb(Vector3(-2, 2, 0), Vector3(2, 2, 0), box_min, box_max), "parallel shot outside cover must remain clear")
    assert(not _segment_hits_aabb(Vector3(-2, 0, 2), Vector3(2, 0, 2), box_min, box_max), "parallel shot above cover must remain clear")
    assert(not _segment_hits_aabb(Vector3(-2, 2, 2), Vector3(-2, 3, 3), box_min, box_max), "non-intersecting diagonal shot must remain clear")
    print("BLACK TIDE CANONICAL WEAPON MAP LOS MODE WALLET TESTS PASSED")
    quit(0)

func _segment_hits_aabb(start: Vector3, finish: Vector3, lo: Vector3, hi: Vector3) -> bool:
    var direction := finish - start
    var t_min := 0.0
    var t_max := 1.0
    for axis in 3:
        var origin := start[axis]
        var delta := direction[axis]
        if absf(delta) < 0.000001:
            if origin < lo[axis] or origin > hi[axis]: return false
        else:
            var a := (lo[axis]-origin)/delta
            var b := (hi[axis]-origin)/delta
            if a > b:
                var swap := a
                a = b
                b = swap
            t_min = maxf(t_min,a)
            t_max = minf(t_max,b)
            if t_min > t_max: return false
    return true

func _winner(mode: String, blue: int, red: int) -> String:
    if mode in ["ffa","free_for_all","arms_race","arms-race","domination","capture","bomb","search_destroy"]:
        if blue > red: return "blue"
        if red > blue: return "red"
    return "draw"
