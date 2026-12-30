extends Node3D
class_name BlackTideWeather
enum Preset { CLEAR_DAY, OB_SEA_SUNSET, NIGHT, SIBERIAN_WINTER }
var preset := Preset.CLEAR_DAY
var world: WorldEnvironment
var sun: DirectionalLight3D
var snow: GPUParticles3D
var lamps: Array[OmniLight3D] = []
var temperature_c := 18.0
func _ready() -> void:
    world = get_tree().get_first_node_in_group("world_environment") as WorldEnvironment
    if world == null:
        world = WorldEnvironment.new()
        world.add_to_group("world_environment")
        world.environment = Environment.new()
        add_child(world)
    sun = DirectionalLight3D.new()
    add_child(sun)
    snow = GPUParticles3D.new()
    snow.amount = 500
    snow.lifetime = 5.0
    snow.emitting = false
    var pm := ParticleProcessMaterial.new()
    pm.direction = Vector3(0,-1,0)
    pm.spread = 12.0
    pm.initial_velocity_min = 2.0
    pm.initial_velocity_max = 5.0
    pm.gravity = Vector3(0,-1.5,0)
    snow.process_material = pm
    var flake := SphereMesh.new()
    flake.radius = 0.025
    flake.height = 0.05
    snow.draw_pass_1 = flake
    snow.position.y = 12.0
    add_child(snow)
    for i in range(8):
        var lamp := OmniLight3D.new()
        lamp.position = Vector3((i%4)*12-18,3.0,-(i/4)*24)
        lamp.light_energy = 0.0
        lamp.omni_range = 14.0
        add_child(lamp)
        lamps.append(lamp)
    set_weather(Preset.CLEAR_DAY)
func set_weather(value: int) -> void:
    preset = value
    var env := world.environment
    env.background_mode = Environment.BG_COLOR
    match preset:
        Preset.CLEAR_DAY:
            temperature_c = 18.0
            env.background_color = Color(0.35,0.62,0.82)
            sun.light_color = Color(1.0,0.94,0.8)
            sun.light_energy = 1.4
        Preset.OB_SEA_SUNSET:
            temperature_c = 8.0
            env.background_color = Color(0.65,0.27,0.18)
            sun.light_color = Color(1.0,0.42,0.22)
            sun.light_energy = 0.75
        Preset.NIGHT:
            temperature_c = -4.0
            env.background_color = Color(0.012,0.025,0.07)
            sun.light_energy = 0.0
        Preset.SIBERIAN_WINTER:
            temperature_c = -18.0
            env.background_color = Color(0.48,0.62,0.72)
            sun.light_color = Color(0.72,0.84,1.0)
            sun.light_energy = 0.8
    for lamp in lamps: lamp.light_energy = 2.2 if preset == Preset.NIGHT else 0.0
    snow.emitting = preset == Preset.SIBERIAN_WINTER
    _tween_environment()
func _tween_environment() -> void:
    var target := sun.light_energy
    sun.light_energy = 0.0
    var tw := create_tween()
    tw.tween_property(sun,"light_energy",target,2.0)
