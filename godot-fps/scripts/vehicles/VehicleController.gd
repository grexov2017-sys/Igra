extends VehicleBody3D
class_name BlackTideVehicle
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
@export var vehicle_type="suv"
@export var motor_power=1800.0
@export var steering_limit=0.42
var speed_kmh=0.0
var occupant
var driver_visual: Node3D
var vehicle_camera: Camera3D
var mobile_throttle=0.0
var mobile_steer=0.0
var mobile_brake=false
var mobile_horn=false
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
    if mobile_horn:
        mobile_horn=false
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_ui_tone(440,0.28)
    if absf(throttle)>0.1 and Engine.get_physics_frames()%45==0:
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_ui_tone(90+speed_kmh,0.07)
