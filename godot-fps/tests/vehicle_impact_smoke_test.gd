extends SceneTree

const Vehicle = preload("res://scripts/vehicles/VehicleController.gd")
const Destructible = preload("res://scripts/world/DestructibleSystem.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game := Node3D.new()
    game.name = "BlackTide"
    root.add_child(game)
    var destruction := Destructible.new()
    destruction.name = "DestructibleSystem"
    game.add_child(destruction)
    var fx := Node3D.new()
    fx.name = "CombatFX"
    game.add_child(fx)
    var vehicle := Vehicle.new()
    vehicle.name = "TestSUV"
    game.add_child(vehicle)
    await process_frame
    await physics_frame
    var windshield := vehicle.get_node_or_null("BreakableWindshield")
    var left_headlamp := vehicle.get_node_or_null("Headlamp_-1_0")
    var right_headlamp := vehicle.get_node_or_null("Headlamp_1_0")
    var hood := vehicle.get_node_or_null("HoodPanel")
    if windshield == null or left_headlamp == null or right_headlamp == null or hood == null:
        var child_names: PackedStringArray = []
        for child in vehicle.get_children():
            child_names.append(str(child.name))
        push_error("Vehicle damageable parts missing: windshield=%s left_headlamp=%s right_headlamp=%s hood=%s children=%s" % [windshield != null, left_headlamp != null, right_headlamp != null, hood != null, ", ".join(child_names)])
        quit(1)
        return
    var wall := StaticBody3D.new()
    wall.name = "BreakableTestWall"
    wall.add_to_group("destructible")
    wall.set_meta("destructible_kind","cover")
    wall.set_meta("destructible_hp",5000.0)
    wall.set_meta("destructible_max_hp",5000.0)
    game.add_child(wall)
    vehicle.speed_kmh = 36.0
    vehicle.linear_velocity = Vector3(0,0,-10)
    var original_vehicle_hp := vehicle.vehicle_hp
    var original_wall_hp := float(wall.get_meta("destructible_hp"))
    vehicle._on_collision_body_entered(wall)
    if float(wall.get_meta("destructible_hp")) >= original_wall_hp or vehicle.vehicle_hp >= original_vehicle_hp:
        push_error("Vehicle ram did not damage both wall and vehicle")
        quit(1)
        return
    for i in range(5):
        vehicle._impact_cooldown = 0.0
        vehicle._on_collision_body_entered(wall)
    if vehicle._engine_fire == null:
        push_error("Vehicle engine fire did not start at critical HP")
        quit(1)
        return
    vehicle.apply_damage(10000.0)
    if not vehicle.vehicle_destroyed:
        push_error("Vehicle did not enter destroyed state at zero HP")
        quit(1)
        return
    var bot := CharacterBody3D.new()
    bot.add_to_group("bots")
    var bot_damage := 0.0
    bot.set_meta("damage_probe",0.0)
    bot.set_script(load("res://tests/helpers/ImpactProbe.gd"))
    game.add_child(bot)
    destruction.apply_impact(bot,260.0,Vector3.ZERO,"vehicle")
    var bot_damage_total: float = float(bot.get("damage_total"))
    var bot_last_impulse: Vector3 = bot.get("last_impulse")
    if bot_damage_total <= 0.0 or not bot_last_impulse.is_finite():
        push_error("Vehicle ram did not damage/impulse the bot target")
        quit(1)
        return
    print("BLACK TIDE VEHICLE KINETIC COLLISION TESTS PASSED")
    quit(0)
