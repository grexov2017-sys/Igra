extends SceneTree

const Streamer = preload("res://scripts/world/InteriorStreamer.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var parsed = JSON.parse_string(FileAccess.get_file_as_string("res://data/shlyuz-novosibirsk.json"))
    if not parsed is Dictionary:
        push_error("Shlyuz OSM snapshot is not readable")
        quit(1)
        return
    var features: Array = parsed.get("features",[])
    var building_features: Array = []
    for feature in features:
        if feature is Dictionary and feature.get("properties",{}).has("building"):
            building_features.append(feature)
    if building_features.size() != 649:
        push_error("Expected 649 OSM building footprints, got " + str(building_features.size()))
        quit(1)
        return
    var city := Node3D.new()
    city.name = "BlackTide"
    root.add_child(city)
    var player := Node3D.new()
    player.name = "Player"
    city.add_child(player)
    var streamer := Streamer.new()
    city.add_child(streamer)
    streamer.set_player(player)
    for i in range(building_features.size()):
        var building := Node3D.new()
        building.name = "Building_%03d" % i
        building.position = Vector3.ZERO
        city.add_child(building)
        var props: Dictionary = building_features[i].get("properties",{})
        var base_x := 12.0 if i == 0 else 180.0 + float(i)*90.0
        var footprint := PackedVector2Array([Vector2(base_x-9,-7),Vector2(base_x+9,-7),Vector2(base_x+9,7),Vector2(base_x-9,7)])
        streamer.register_building(building,footprint,12.0,props)
    if streamer.registered_count() != 649:
        push_error("Not every Shlyuz building was registered for interior streaming")
        quit(1)
        return
    streamer._process(0.31)
    if streamer.active_count() != 1:
        push_error("80m streamer did not activate only the nearby building")
        quit(1)
        return
    var near_interior := city.get_node_or_null("Building_000/GeneratedInterior_" + str(building_features[0].get("properties",{}).get("addr:housenumber",building_features[0].get("properties",{}).get("osm_id","OSM"))))
    var active_interior: Node3D = null
    for child in city.get_node("Building_000").get_children():
        if child is Node3D and child.has_meta("interior_generated"):
            active_interior = child
    if not is_instance_valid(active_interior) or not active_interior.visible:
        push_error("Near building did not generate and activate its interior")
        quit(1)
        return
    player.global_position = Vector3(1000000,0,0)
    streamer.refresh_now()
    if streamer.active_count() != 0 or active_interior.visible:
        push_error("Far interiors were not deactivated")
        quit(1)
        return
    for collision in active_interior.find_children("*","CollisionShape3D",true,false):
        if not (collision as CollisionShape3D).disabled:
            push_error("Far interior collision remained enabled")
            quit(1)
            return
    city.queue_free()
    await process_frame
    print("BLACK TIDE ALL 649 SHLYUZ INTERIOR STREAMING TESTS PASSED")
    quit(0)
