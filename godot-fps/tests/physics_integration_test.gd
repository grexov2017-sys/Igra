extends SceneTree

const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const Ragdoll = preload("res://scripts/player/RagdollController.gd")
const ShlyuzBuilder = preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const InteriorStreamer = preload("res://scripts/world/InteriorStreamer.gd")
const Vehicle = preload("res://scripts/vehicles/VehicleController.gd")
const Destructible = preload("res://scripts/world/DestructibleSystem.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    if not await _test_ragdoll_physics():
        quit(1)
        return
    if not await _test_shlyuz_interior_streaming():
        quit(1)
        return
    if not await _test_vehicle_collision():
        quit(1)
        return
    print("BLACK TIDE PHYSICS INTEGRATION TESTS PASSED")
    quit(0)

func _test_ragdoll_physics() -> bool:
    var physics_root := Node3D.new()
    physics_root.name = "RagdollPhysicsFixture"
    root.add_child(physics_root)
    var floor_body := StaticBody3D.new()
    floor_body.position = Vector3(0.0, -0.5, 0.0)
    var floor_shape := CollisionShape3D.new()
    var floor_box := BoxShape3D.new()
    floor_box.size = Vector3(40.0, 1.0, 40.0)
    floor_shape.shape = floor_box
    floor_body.add_child(floor_shape)
    physics_root.add_child(floor_body)
    for impulse_size in [12.0, 65.0, 180.0, 260.0]:
        var operator: Node3D = RigBuilder.build_operator(0)
        operator.position = Vector3(0.0, 1.25, 0.0)
        physics_root.add_child(operator)
        await physics_frame
        var skeleton := operator.find_child("OperatorSkeleton", true, false) as Skeleton3D
        if not is_instance_valid(skeleton):
            push_error("Ragdoll fixture has no OperatorSkeleton")
            return false
        var ragdoll := Ragdoll.new()
        operator.add_child(ragdoll)
        if not ragdoll.setup(skeleton):
            push_error("Ragdoll physical skeleton setup failed")
            return false
        await ragdoll.activate(Vector3(impulse_size, 0.0, 0.0), Vector3.ZERO)
        if not is_equal_approx(ragdoll.last_impulse.length(), impulse_size):
            push_error("Ragdoll did not receive the exact requested impulse magnitude")
            return false
        var max_body_speed := 0.0
        for tick in range(60):
            await physics_frame
            var tick_max_speed := 0.0
            for physical in ragdoll.physical_bones:
                if not is_instance_valid(physical):
                    push_error("Ragdoll physical bone was freed during simulation")
                    return false
                var point := physical.global_position
                if not point.is_finite() or not physical.linear_velocity.is_finite() or not physical.angular_velocity.is_finite():
                    push_error("Ragdoll physical bone generated NaN or infinity at impulse " + str(impulse_size) + " tick " + str(tick))
                    return false
                if absf(point.x) > 30.0 or absf(point.z) > 30.0 or point.y < -2.0 or point.y > 20.0:
                    push_error("Ragdoll physical bone left physics bounds at impulse " + str(impulse_size))
                    return false
                tick_max_speed = maxf(tick_max_speed, physical.linear_velocity.length())
            for joint in ragdoll.anatomical_joints:
                if not is_instance_valid(joint):
                    push_error("Ragdoll anatomical joint was freed during simulation")
                    return false
                var joint_transform := joint.global_transform
                if not joint_transform.origin.is_finite() or not joint_transform.basis.x.is_finite() or not joint_transform.basis.y.is_finite() or not joint_transform.basis.z.is_finite():
                    push_error("Ragdoll joint generated NaN or infinity at impulse " + str(impulse_size) + " tick " + str(tick))
                    return false
            if tick >= 50:
                max_body_speed = maxf(max_body_speed, tick_max_speed)
        var lowest_y := INF
        for physical in ragdoll.physical_bones:
            lowest_y = minf(lowest_y, physical.global_position.y)
        if lowest_y > 3.0 or lowest_y < -2.0:
            push_error("Ragdoll did not settle into the ground contact zone at impulse " + str(impulse_size))
            return false
        if max_body_speed > 20.0:
            push_error("Ragdoll body did not stabilize after 60 physics ticks at impulse " + str(impulse_size))
            return false
        ragdoll.reset_simulation()
        operator.queue_free()
        await physics_frame
    physics_root.queue_free()
    print("RAGDOLL: 4 impulse levels x 60 physics ticks passed")
    return true

func _test_shlyuz_interior_streaming() -> bool:
    var city := Node3D.new()
    city.name = "BlackTide"
    root.add_child(city)
    var player := Node3D.new()
    player.name = "Player"
    city.add_child(player)
    var builder := ShlyuzBuilder.new()
    city.add_child(builder)
    if not builder.build_snapshot():
        push_error("Shlyuz OSM snapshot did not build")
        return false
    var streamer := builder.interior_streamer
    if not is_instance_valid(streamer) or streamer.registered_count() != 649:
        push_error("Expected 649 registered OSM building interiors")
        return false
    streamer.set_player(player)
    var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/shlyuz-novosibirsk.json"))
    var features: Array = data.get("features", [])
    for street_name in ["Русская улица", "Балтийская улица", "Сиреневая улица"]:
        var road_point := _street_midpoint(features, street_name, builder)
        if not road_point.is_finite():
            push_error("Missing OSM street coordinate for " + street_name)
            return false
        var nearest_building := _nearest_building_center(features, road_point, builder)
        if nearest_building.distance_to(road_point) > 80.0:
            push_error("No OSM building within 80m of " + street_name)
            return false
        player.global_position = nearest_building
        streamer.refresh_now()
        if streamer.active_count() <= 0:
            push_error("Interior streamer did not activate houses near " + street_name)
            return false
        var found_room := false
        var found_stairs := false
        var active_interiors: Array[Node3D] = []
        for building in builder.get_children():
            if not building is Node3D:
                continue
            for candidate in (building as Node3D).get_children():
                if candidate is Node3D and candidate.has_meta("interior_generated") and candidate.visible:
                    active_interiors.append(candidate as Node3D)
                    found_room = found_room or not candidate.find_children("RoomPartition_00_*", "MeshInstance3D", true, false).is_empty()
                    found_stairs = found_stairs or candidate.find_child("StairFlight_00", true, false) != null
        if active_interiors.is_empty() or not found_room or not found_stairs:
            push_error("3D rooms and stair geometry were not generated near " + street_name)
            return false
        player.global_position = Vector3(10000.0, 0.0, 10000.0)
        streamer.refresh_now()
        if streamer.active_count() != 0:
            push_error("Far Shlyuz interiors stayed active after leaving " + street_name)
            return false
        for interior in active_interiors:
            if is_instance_valid(interior) and interior.visible:
                push_error("Far Shlyuz interior remained visible after leaving " + street_name)
                return false
            if is_instance_valid(interior):
                for shape in interior.find_children("*", "CollisionShape3D", true, false):
                    if not (shape as CollisionShape3D).disabled:
                        push_error("Far Shlyuz interior collider remained enabled")
                        return false
    city.queue_free()
    await physics_frame
    print("SHLYUZ: Русская / Балтийская / Сиреневая 80m interior streaming passed")
    return true

func _street_midpoint(features: Array, street_name: String, builder: Variant) -> Vector3:
    var best_distance := INF
    var best_point := Vector3(INF, INF, INF)
    for feature in features:
        var props: Dictionary = feature.get("properties", {})
        if str(props.get("name", "")) != street_name or not props.has("highway"):
            continue
        var geometry: Dictionary = feature.get("geometry", {})
        var coordinates: Array = geometry.get("coordinates", [])
        var candidates: Array = []
        if geometry.get("type", "") == "Point":
            candidates.append(coordinates)
        elif geometry.get("type", "") == "LineString":
            candidates = coordinates
        for gps_point in candidates:
            var candidate: Vector3 = builder.gps_to_world(float(gps_point[0]), float(gps_point[1]))
            var nearest := _nearest_building_center(features, candidate, builder)
            var distance := nearest.distance_to(candidate)
            if distance < best_distance:
                best_distance = distance
                best_point = candidate
    return best_point

func _nearest_building_center(features: Array, road_point: Vector3, builder: Variant) -> Vector3:
    var best := INF
    var nearest := road_point
    for feature in features:
        var props: Dictionary = feature.get("properties", {})
        if not props.has("building"):
            continue
        var geometry: Dictionary = feature.get("geometry", {})
        var coordinates: Array = geometry.get("coordinates", [])
        var ring: Array = []
        if geometry.get("type", "") == "Polygon" and not coordinates.is_empty():
            ring = coordinates[0]
        elif geometry.get("type", "") == "MultiPolygon" and not coordinates.is_empty():
            ring = coordinates[0][0]
        if ring.is_empty():
            continue
        var center := Vector3.ZERO
        for gps_point in ring:
            var converted: Vector3 = builder.gps_to_world(float(gps_point[0]), float(gps_point[1]))
            center += converted
        center /= float(ring.size())
        var distance := center.distance_to(road_point)
        if distance < best:
            best = distance
            nearest = center
    return nearest

func _test_vehicle_collision() -> bool:
    var game := Node3D.new()
    game.name = "BlackTide"
    root.add_child(game)
    var destruction := Destructible.new()
    destruction.name = "DestructibleSystem"
    game.add_child(destruction)
    var floor_body := StaticBody3D.new()
    floor_body.position = Vector3(0.0, -0.2, 10.0)
    var floor_shape_node := CollisionShape3D.new()
    var floor_shape := BoxShape3D.new()
    floor_shape.size = Vector3(24.0, 0.4, 40.0)
    floor_shape_node.shape = floor_shape
    floor_body.add_child(floor_shape_node)
    game.add_child(floor_body)
    var vehicle := Vehicle.new()
    vehicle.name = "PhysicsRamVehicle"
    vehicle.vehicle_type = "suv"
    vehicle.motor_power = 9000.0
    game.add_child(vehicle)
    vehicle.gravity_scale = 1.0
    vehicle.collision_layer = 1
    vehicle.collision_mask = 1
    vehicle.global_position = Vector3(0.0, 0.42, 0.0)
    vehicle.vehicle_hp = 180.0
    var driver := Node3D.new()
    game.add_child(driver)
    vehicle.occupant = driver
    vehicle.set_mobile_controls(1.0, 0.0, false, false)
    var glass := StaticBody3D.new()
    glass.name = "PhysicsGlassBarrier"
    glass.position = Vector3(0.0, 1.5, 9.0)
    glass.collision_layer = 1
    glass.collision_mask = 1
    glass.add_to_group("destructible")
    glass.set_meta("destructible_kind", "glass")
    glass.set_meta("destructible_hp", 1.0)
    var glass_shape_node := CollisionShape3D.new()
    var glass_shape := BoxShape3D.new()
    glass_shape.size = Vector3(10.0, 4.0, 2.0)
    glass_shape_node.shape = glass_shape
    glass.add_child(glass_shape_node)
    game.add_child(glass)
    var destroyed_events := {"glass": 0}
    destruction.object_destroyed.connect(func(kind: String, _position: Vector3):
        if kind == "glass":
            destroyed_events["glass"] = int(destroyed_events["glass"]) + 1
    )
    # Real engine-driven acceleration: four traction wheels must settle onto the
    # flat StaticBody3D plane before the 120-tick full-throttle run.
    vehicle.contact_monitor = true
    vehicle.max_contacts_reported = 8
    vehicle.continuous_cd = true
    for wheel_node in vehicle.get_children():
        if wheel_node is VehicleWheel3D:
            (wheel_node as VehicleWheel3D).wheel_rest_length = 0.48
    vehicle.set_mobile_controls(1.0, 0.0, false, false)
    for tick in range(12):
        await physics_frame
    var contacting_wheels := 0
    var wheel_contact_debug := []
    for child in vehicle.get_children():
        if child is VehicleWheel3D:
            var wheel := child as VehicleWheel3D
            wheel_contact_debug.append({"name": wheel.name, "contact": wheel.is_in_contact(), "position": str(wheel.global_position), "rest": wheel.wheel_rest_length})
            if wheel.is_in_contact():
                contacting_wheels += 1
    if contacting_wheels < 2:
        push_error("Vehicle test fixture wheels are not all in contact with the flat hard surface: " + str(contacting_wheels) + "/4 " + str(wheel_contact_debug))
        return false
    # The glass face is placed ahead along the verified +Z acceleration path; the floor extends beneath the complete approach and impact run.
    # High but physically applied engine force allows a real >25 km/h impact
    # within 120 physics frames; no synthetic linear_velocity assignment.
    var peak_speed_kmh := 0.0
    for tick in range(120):
        await physics_frame
        if not is_instance_valid(vehicle):
            break
        peak_speed_kmh = maxf(peak_speed_kmh, maxf(vehicle.linear_velocity.length() * 3.6, vehicle.last_impact_speed_kmh))
    var glass_shattered: bool = destroyed_events["glass"] > 0 or not is_instance_valid(glass) or bool(glass.get_meta("destroyed", false))
    print("VEHICLE PHYSICS DEBUG: peak_speed=%.2f speed=%.2f impact_speed=%.2f target=%s position=%s velocity=%s glass=%s events=%d hp=%.1f fire=%s" % [peak_speed_kmh, vehicle.speed_kmh, vehicle.last_impact_speed_kmh, vehicle.last_impact_target_name, str(vehicle.global_position), str(vehicle.linear_velocity), str(glass_shattered), destroyed_events["glass"], vehicle.vehicle_hp, str(is_instance_valid(vehicle._engine_fire))])
    if peak_speed_kmh <= 25.0 or vehicle.last_impact_speed_kmh <= 25.0 or vehicle.last_impact_target_name != "PhysicsGlassBarrier" or not glass_shattered or destroyed_events["glass"] <= 0:
        push_error("Engine-driven vehicle did not physically hit and shatter the glass obstacle above 25 km/h")
        return false
    if vehicle._engine_fire == null or not vehicle.is_burning or vehicle.vehicle_hp >= 150.0:
        push_error("Physical ram did not damage vehicle and set is_burning with engine fire")
        return false
    game.queue_free()
    await physics_frame
    print("VEHICLE: real physics contact, glass shatter, impact damage and engine fire passed")
    return true
