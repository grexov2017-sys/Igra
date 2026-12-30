extends VehicleBody3D
class_name BlackTideVehicle
@export var motor_power=1800.0
@export var steering_limit=0.42
var speed_kmh=0.0
func _ready() -> void:
    mass=1250
    var spring=SpringArm3D.new()
    spring.spring_length=7
    spring.position=Vector3(0,2.4,0)
    add_child(spring)
    spring.add_child(Camera3D.new())
    for x in [-0.95,0.95]:
        for z in [-1.35,1.35]:
            var wheel=VehicleWheel3D.new()
            wheel.position=Vector3(x,-0.35,z)
            wheel.wheel_radius=0.42
            wheel.wheel_rest_length=0.22
            wheel.use_as_traction=z<0
            wheel.use_as_steering=z>0
            add_child(wheel)
func _physics_process(_delta: float) -> void:
    var throttle=Input.get_action_strength("vehicle_accelerate")-Input.get_action_strength("vehicle_brake")
    var steer=Input.get_action_strength("vehicle_right")-Input.get_action_strength("vehicle_left")
    engine_force=throttle*motor_power
    brake=18 if Input.is_action_pressed("vehicle_brake") else 0
    steering=steer*steering_limit
    speed_kmh=linear_velocity.length()*3.6
