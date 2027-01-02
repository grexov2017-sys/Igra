extends SceneTree

const VehicleManager = preload("res://scripts/vehicles/VehicleManager.gd")
const GPS = preload("res://scripts/ui/GPSMap.gd")
const MapCatalog = preload("res://scripts/world/MapCatalog.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var failures := 0
    var shlyuz := MapCatalog.get_map("shlyuz")
    if str(shlyuz.get("kind","")) != "osm" or int(shlyuz.get("size",0)) < 2000:
        push_error("Shlyuz map metadata is missing its open-world OSM bounds")
        failures += 1
    var player := CharacterBody3D.new()
    player.name = "GPSVehicleTestPlayer"
    var player_camera := Camera3D.new()
    player_camera.name = "PlayerCamera"
    player_camera.current = true
    player.add_child(player_camera)
    root.add_child(player)
    var manager := VehicleManager.new()
    manager.name = "ShlyuzVehicleManager"
    root.add_child(manager)
    manager.setup(player)
    await process_frame
    if manager.vehicles.size() != 2:
        push_error("Shlyuz must spawn its SUV and motorcycle")
        failures += 1
    for vehicle in manager.vehicles:
        if not is_instance_valid(vehicle.vehicle_camera):
            push_error("Shlyuz vehicle has no third-person camera")
            failures += 1
            continue
        var spring := vehicle.vehicle_camera.get_parent() as SpringArm3D
        if spring == null or spring.spring_length < 4.5:
            push_error("Shlyuz vehicle is missing its third-person spring-arm camera")
            failures += 1
    var gps := GPS.new()
    gps.name = "ShlyuzGPSRegression"
    root.add_child(gps)
    await process_frame
    gps._build_route()
    if gps.route_points.size() < 2:
        push_error("Shlyuz GPS did not create a navigable route")
        failures += 1
    if failures == 0:
        print("BLACK TIDE SHLYUZ THIRD-PERSON VEHICLE AND GPS TESTS PASSED")
        quit(0)
    else:
        quit(1)
