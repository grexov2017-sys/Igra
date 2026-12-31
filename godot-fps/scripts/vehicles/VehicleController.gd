extends VehicleBody3D
class_name BlackTideVehicle
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
@export var vehicle_type="suv"
@export var motor_power=1800.0
@export var steering_limit=0.42
var speed_kmh=0.0
var last_impact_speed_kmh := 0.0
var last_impact_target_name := ""
var occupant
var driver_visual: Node3D
var vehicle_camera: Camera3D
var mobile_throttle=0.0
var mobile_steer=0.0
var mobile_brake=false
var mobile_horn=false
var vehicle_hp := 500.0
var vehicle_destroyed := false
var is_burning := false
var _impact_cooldown := 0.0
var _engine_fire: Node3D
func _ready() -> void:
    mass=1250.0 if vehicle_type=="suv" else 360.0
    var spring=SpringArm3D.new()
    spring.name="ThirdPersonSpringArm"
    spring.spring_length=6.5 if vehicle_type=="suv" else 5.0
    spring.position=Vector3(0,2.2,0)
    spring.collision_mask=1
    add_child(spring)
    vehicle_camera=Camera3D.new()
    spring.add_child(vehicle_camera)
    _build_body()
    _build_wheels()
    MeshGen.decorate_vehicle(self,vehicle_type)
    contact_monitor = true
    max_contacts_reported = 8
    continuous_cd = true
    body_entered.connect(_on_collision_body_entered)
    _build_damageable_parts()
func _build_body() -> void:
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var model=loader.instantiate_model_or_fallback("vehicle_suv" if vehicle_type=="suv" else "motorcycle")
        if model.has_meta("external_asset"):
            model.rotation.y=PI
            model.scale=Vector3.ONE
            add_child(model)
            var imported_collision=CollisionShape3D.new()
            var imported_box=BoxShape3D.new()
            imported_box.size=Vector3(2.0,1.5,4.5) if vehicle_type=="suv" else Vector3(0.8,1.0,2.2)
            imported_collision.shape=imported_box
            imported_collision.position.y=0.75
            add_child(imported_collision)
            return
    var mesh=MeshInstance3D.new()
    var shape=BoxMesh.new()
    shape.size=Vector3(2,0.75,4.1) if vehicle_type=="suv" else Vector3(0.8,0.42,2.1)
    mesh.mesh=shape
    var mat=StandardMaterial3D.new()
    mat.albedo_color=Color(0.16,0.24,0.17) if vehicle_type=="suv" else Color(0.12,0.14,0.13)
    mat.metallic=0.35
    mesh.material_override=mat
    mesh.position.y=0.55
    add_child(mesh)
    var collision=CollisionShape3D.new()
    var box=BoxShape3D.new()
    box.size=shape.size
    collision.shape=box
    collision.position.y=0.55
    add_child(collision)
    if vehicle_type=="suv":
        var cabin=MeshInstance3D.new()
        var cab=BoxMesh.new()
        cab.size=Vector3(1.65,0.8,1.9)
        cabin.mesh=cab
        cabin.position=Vector3(0,1.25,-0.2)
        cabin.material_override=mat
        add_child(cabin)
    else:
        var tank=MeshInstance3D.new()
        var sphere=SphereMesh.new()
        sphere.radius=0.34
        sphere.height=0.42
        tank.mesh=sphere
        tank.position=Vector3(0,0.95,-0.15)
        tank.material_override=mat
        add_child(tank)
func _build_wheels() -> void:
    var positions=[Vector3(-0.88,-0.08,-1.35),Vector3(0.88,-0.08,-1.35),Vector3(-0.88,-0.08,1.35),Vector3(0.88,-0.08,1.35)] if vehicle_type=="suv" else [Vector3(0,-0.05,-0.72),Vector3(0,-0.05,0.78)]
    for i in range(positions.size()):
        var wheel=VehicleWheel3D.new()
        wheel.position=positions[i]
        wheel.wheel_radius=0.42 if vehicle_type=="suv" else 0.34
        wheel.wheel_rest_length=0.22
        wheel.use_as_traction=true
        wheel.use_as_steering=(i<2) if vehicle_type=="suv" else (i==1)
        add_child(wheel)
func enter(player) -> void:
    if is_instance_valid(occupant): return
    occupant=player
    var operator=player.get_node_or_null("OperatorCustomizer")
    if is_instance_valid(operator):
        player.remove_child(operator)
        add_child(operator)
        driver_visual=operator
        driver_visual.position=Vector3(-0.42,0.72,-0.22) if vehicle_type=="suv" else Vector3(0,0.62,0.12)
        driver_visual.rotation.y=PI
        driver_visual.show()
    player.set_physics_process(false)
    player.set_process_unhandled_input(false)
    player.collision_layer=0
    player.collision_mask=0
    player.hide()
    player.camera.current=false
    vehicle_camera.current=true
func exit_vehicle() -> void:
    if not is_instance_valid(occupant): return
    var player=occupant
    occupant=null
    vehicle_camera.current=false
    if is_instance_valid(driver_visual):
        remove_child(driver_visual)
        player.add_child(driver_visual)
        driver_visual.position=Vector3.ZERO
        driver_visual.rotation=Vector3.ZERO
        driver_visual.show()
        driver_visual=null
    player.show()
    player.global_position=global_position+global_transform.basis.x*2.0+Vector3.UP
    player.collision_layer=1
    player.collision_mask=1
    player.set_process_unhandled_input(true)
    player.set_physics_process(true)
    player.camera.current=true
func set_mobile_controls(gas: float,steer: float,braking: bool,horn: bool) -> void:
    mobile_throttle=clampf(gas,-1,1)
    mobile_steer=clampf(steer,-1,1)
    mobile_brake=braking
    mobile_horn=horn
func _physics_process(_delta: float) -> void:
    _impact_cooldown = maxf(0.0, _impact_cooldown - _delta)
    if not is_instance_valid(occupant):
        engine_force=0
        brake=8
        return
    var throttle=mobile_throttle if absf(mobile_throttle)>0.01 else Input.get_action_strength("vehicle_accelerate")-Input.get_action_strength("vehicle_brake")
    var steer=mobile_steer if absf(mobile_steer)>0.01 else Input.get_action_strength("vehicle_right")-Input.get_action_strength("vehicle_left")
    engine_force=throttle*motor_power
    brake=24 if mobile_brake or Input.is_action_pressed("vehicle_brake") else 0
    steering=steer*steering_limit
    speed_kmh=linear_velocity.length()*3.6
    if speed_kmh > 15.0:
        _check_front_bumper_impact(speed_kmh)
    if mobile_horn:
        mobile_horn=false
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_ui_tone(440,0.28)
    if absf(throttle)>0.1 and Engine.get_physics_frames()%45==0:
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_ui_tone(90+speed_kmh,0.07)


func _build_damageable_parts() -> void:
    var is_suv: bool = str(vehicle_type) == "suv"
    for side in [-1.0, 1.0]:
        var glass := Area3D.new()
        glass.name = "BreakableSideGlass_" + str(side)
        glass.position = Vector3(side * (0.91 if is_suv else 0.39), 1.15 if is_suv else 0.92, -0.15)
        glass.add_to_group("destructible")
        glass.set_meta("destructible_kind", "glass")
        glass.set_meta("destructible_hp", 1.0)
        var pane := MeshInstance3D.new()
        var pane_mesh := BoxMesh.new()
        pane_mesh.size = Vector3(0.035, 0.52, 1.05) if is_suv else Vector3(0.025, 0.28, 0.55)
        pane.mesh = pane_mesh
        var glass_mat := StandardMaterial3D.new()
        glass_mat.albedo_color = Color(0.25, 0.68, 0.76, 0.34)
        glass_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
        glass_mat.roughness = 0.12
        pane.material_override = glass_mat
        glass.add_child(pane)
        var collision := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = pane_mesh.size
        collision.shape = shape
        glass.add_child(collision)
        add_child(glass)
        _add_vehicle_part("DoorPanel_" + str(side), Vector3(side * 1.0, 0.58, 0.0), Vector3(0.08, 0.62, 1.0), 70.0)
    var windshield := Area3D.new()
    windshield.name = "BreakableWindshield"
    windshield.position = Vector3(0,1.2,-1.82) if is_suv else Vector3(0,0.82,-0.9)
    windshield.add_to_group("destructible")
    windshield.set_meta("destructible_kind","glass")
    windshield.set_meta("destructible_hp",1.0)
    var glass_mesh := MeshInstance3D.new()
    var glass_box := BoxMesh.new()
    glass_box.size = Vector3(1.55,0.48,0.035) if is_suv else Vector3(0.42,0.28,0.025)
    glass_mesh.mesh = glass_box
    var windshield_material := StandardMaterial3D.new()
    windshield_material.albedo_color = Color(0.25,0.68,0.76,0.34)
    windshield_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    windshield_material.roughness = 0.12
    glass_mesh.material_override = windshield_material
    windshield.add_child(glass_mesh)
    var windshield_collision := CollisionShape3D.new()
    var windshield_shape := BoxShape3D.new()
    windshield_shape.size = glass_box.size
    windshield_collision.shape = windshield_shape
    windshield.add_child(windshield_collision)
    add_child(windshield)
    for side in [-1.0,1.0]:
        _add_vehicle_part("Headlamp_" + ("-1.0" if side < 0.0 else "1.0"),Vector3(side*(0.62 if is_suv else 0.22),0.72,-2.02 if is_suv else -1.02),Vector3(0.34,0.2,0.09) if is_suv else Vector3(0.28,0.16,0.07),24.0)
    _add_vehicle_part("HoodPanel", Vector3(0,0.94,-1.45), Vector3(1.65,0.08,1.0), 95.0)

func _add_vehicle_part(label: String, at: Vector3, dimensions: Vector3, hp: float) -> void:
    var part := Area3D.new()
    part.name = label
    part.position = at
    part.add_to_group("destructible")
    part.set_meta("destructible_kind", "vehicle_part")
    part.set_meta("destructible_hp", hp)
    part.set_meta("destructible_max_hp", hp)
    var visual := MeshInstance3D.new()
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    visual.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = Color("#25343A")
    material.metallic = 0.62
    material.roughness = 0.38
    if label.begins_with("Headlamp"):
        material.albedo_color = Color("#d6e8ed")
        material.emission_enabled = true
        material.emission = Color("#bfeeff")
        material.emission_energy_multiplier = 1.4
    visual.material_override = material
    part.add_child(visual)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = dimensions
    collision.shape = shape
    part.add_child(collision)
    add_child(part)

func _check_front_bumper_impact(measured_speed_kmh: float) -> void:
    if vehicle_destroyed or _impact_cooldown > 0.0 or measured_speed_kmh <= 15.0:
        return
    var direction := linear_velocity.normalized()
    if direction.length_squared() < 0.01:
        return
    var query_shape := BoxShape3D.new()
    query_shape.size = Vector3(1.85, 1.15, 1.05)
    var query := PhysicsShapeQueryParameters3D.new()
    query.shape = query_shape
    query.transform = Transform3D(global_transform.basis, global_position + direction * 2.25 + Vector3.UP * 0.45)
    query.collision_mask = collision_mask
    query.collide_with_bodies = true
    query.collide_with_areas = true
    query.exclude = [get_rid()]
    for hit in get_world_3d().direct_space_state.intersect_shape(query, 12):
        var collider: Variant = hit.get("collider")
        if not collider is Node3D:
            continue
        var target := collider as Node3D
        if target == self or is_ancestor_of(target) or not target.is_in_group("destructible"):
            continue
        _handle_ram_impact(target, measured_speed_kmh)
        return

func _on_collision_body_entered(body: Node) -> void:
    if body is Node3D:
        _handle_ram_impact(body as Node3D, maxf(linear_velocity.length() * 3.6, speed_kmh))

func _handle_ram_impact(target: Node3D, measured_speed_kmh: float) -> void:
    if not is_instance_valid(target) or target == self or is_ancestor_of(target):
        return
    if target.is_in_group("glass_debris"):
        return
    if vehicle_destroyed or _impact_cooldown > 0.0 or measured_speed_kmh <= 15.0:
        return
    if target == occupant or target == driver_visual:
        return
    speed_kmh = maxf(speed_kmh, measured_speed_kmh)
    last_impact_speed_kmh = measured_speed_kmh
    last_impact_target_name = target.name
    var momentum := mass * maxf(linear_velocity.length(), measured_speed_kmh / 3.6)
    var impact_point := target.global_position
    var destructibles := get_node_or_null("/root/BlackTide/DestructibleSystem")
    var handled := false
    if is_instance_valid(destructibles) and destructibles.has_method("apply_impact"):
        handled = bool(destructibles.call("apply_impact", target, momentum, impact_point, "vehicle"))
    if not handled and target.has_method("apply_damage"):
        target.call("apply_damage", clampf(momentum * 0.025, 8.0, 180.0))
        handled = true
    if handled:
        _impact_cooldown = 0.45
        apply_damage(clampf(momentum * 0.04, 35.0, 115.0))
        var fx := get_node_or_null("/root/BlackTide/CombatFX")
        if fx and fx.has_method("spawn_impact"):
            fx.call("spawn_impact", impact_point, (global_position - impact_point).normalized(), "metal")

func _start_engine_fire() -> void:
    is_burning = true
    if is_instance_valid(_engine_fire):
        return
    _engine_fire = Node3D.new()
    _engine_fire.name = "EngineFireAndSmoke"
    _engine_fire.position = Vector3(0,0.9,-1.45)
    add_child(_engine_fire)
    var flame := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = 0.24
    mesh.height = 0.6
    flame.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(1.0,0.32,0.04,0.82)
    material.emission_enabled = true
    material.emission = Color(1.0,0.18,0.015)
    material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    flame.material_override = material
    _engine_fire.add_child(flame)
    var light := OmniLight3D.new()
    light.light_color = Color(1.0,0.28,0.04)
    light.light_energy = 2.4
    light.omni_range = 5.0
    _engine_fire.add_child(light)

func apply_damage(amount: float) -> void:
    if vehicle_destroyed:
        return
    vehicle_hp = maxf(0.0, vehicle_hp - maxf(0.0, amount))
    if vehicle_hp <= 150.0:
        _start_engine_fire()
    if vehicle_hp > 0.0:
        return
    vehicle_destroyed = true
    var fx := get_node_or_null("/root/BlackTide/CombatFX")
    if fx and fx.has_method("spawn_destruction"):
        fx.call("spawn_destruction", global_position + Vector3.UP, Vector3(2.2,1.4,4.6))
    var fire_at := global_position
    var destructibles := get_node_or_null("/root/BlackTide/DestructibleSystem")
    if destructibles and destructibles.has_method("blast"):
        destructibles.call("blast", global_position, 6.0, 85.0)
    if is_instance_valid(occupant) and occupant.has_method("apply_damage"):
        occupant.call("apply_damage", 100.0)
    queue_free()
