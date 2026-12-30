extends Node3D
class_name BlackTideVehicleManager
const Vehicle=preload("res://scripts/vehicles/VehicleController.gd")
var player: CharacterBody3D
var vehicles: Array[BlackTideVehicle]=[]
var active_vehicle: BlackTideVehicle
var nearest_vehicle: BlackTideVehicle
var gas=0.0
var steer=0.0
var braking=false
var horn=false
func setup(p: CharacterBody3D) -> void:
    player=p
    _spawn("suv",Vector3(12,1.1,16))
    _spawn("motorcycle",Vector3(-12,0.8,16))
func _spawn(kind: String,at: Vector3) -> void:
    var vehicle: BlackTideVehicle=Vehicle.new()
    vehicle.vehicle_type=kind
    vehicle.name="Vehicle_"+kind
    vehicle.position=at
    add_child(vehicle)
    vehicles.append(vehicle)
func _process(_delta: float) -> void:
    if is_instance_valid(active_vehicle):
        active_vehicle.set_mobile_controls(gas,steer,braking,horn)
        horn=false
        return
    nearest_vehicle=null
    var best=4.8
    for vehicle in vehicles:
        var distance=player.global_position.distance_to(vehicle.global_position)
        if distance<best:
            best=distance
            nearest_vehicle=vehicle
func interact() -> bool:
    if is_instance_valid(active_vehicle):
        active_vehicle.exit_vehicle()
        active_vehicle=null
        return false
    if is_instance_valid(nearest_vehicle):
        active_vehicle=nearest_vehicle
        active_vehicle.enter(player)
        return true
    return false
func set_controls(g: float,s: float,b: bool,h: bool) -> void:
    gas=g
    steer=s
    braking=b
    horn=h
func get_vehicle_speed() -> float:
    return active_vehicle.speed_kmh if is_instance_valid(active_vehicle) else 0.0
func is_driving() -> bool:
    return is_instance_valid(active_vehicle)
