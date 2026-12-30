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
        world.environment = Environment.new()
        add_child(world)
        world.add_to_group("world_environment")
    sun = DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-48,-32,0)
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
        lamp.position = Vector3(float(i%4)*12.0-18.0,3.0,-float(i/4)*24.0)
        lamp.light_energy = 0.0
        lamp.omni_range = 14.0
        add_child(lamp)
        lamps.append(lamp)
    set_weather(Preset.CLEAR_DAY)
func set_weather(value: int) -> void:
    preset = value
    var env := world.environment
    env.background_mode = Environment.BG_COLOR
    var old_bg := env.background_color
    var old_sun_color := sun.light_color
    var old_energy := sun.light_energy
    var target_bg := Color(0.35,0.62,0.82)
    var target_sun_color := Color(1.0,0.94,0.8)
    var target_energy := 1.4
    match preset:
        Preset.CLEAR_DAY:
            temperature_c = 18.0
        Preset.OB_SEA_SUNSET:
            temperature_c = 8.0
            target_bg = Color(0.65,0.27,0.18)
            target_sun_color = Color(1.0,0.42,0.22)
            target_energy = 0.75
        Preset.NIGHT:
            temperature_c = -4.0
            target_bg = Color(0.012,0.025,0.07)
            target_sun_color = Color(0.22,0.31,0.48)
            target_energy = 0.0
        Preset.SIBERIAN_WINTER:
            temperature_c = -18.0
            target_bg = Color(0.48,0.62,0.72)
            target_sun_color = Color(0.72,0.84,1.0)
            target_energy = 0.8
    env.background_color = old_bg
    sun.light_color = old_sun_color
    sun.light_energy = old_energy
    var tw := create_tween().set_parallel(true)
    tw.tween_property(env,"background_color",target_bg,3.0)
    tw.tween_property(sun,"light_color",target_sun_color,3.0)
    tw.tween_property(sun,"light_energy",target_energy,3.0)
    for lamp in lamps:
        tw.tween_property(lamp,"light_energy",2.2 if preset == Preset.NIGHT else 0.0,2.5)
    snow.emitting = preset == Preset.SIBERIAN_WINTER
    _apply_snow_surfaces()
func _apply_snow_surfaces() -> void:
    for node in get_tree().get_nodes_in_group("winter_surface"):
        if not node is Node3D: continue
        var surface := node as Node3D
        var overlay := surface.get_node_or_null("WinterSnowOverlay") as MeshInstance3D
        if preset == Preset.SIBERIAN_WINTER and overlay == null:
            var source_mesh: MeshInstance3D = surface as MeshInstance3D
            if source_mesh == null and surface.get_child_count() > 0:
                source_mesh = surface.get_child(0) as MeshInstance3D
            if source_mesh == null or source_mesh.mesh == null: continue
            var bounds := source_mesh.get_aabb()
            var snow_mesh := BoxMesh.new()
            snow_mesh.size = Vector3(maxf(2.0,bounds.size.x),0.12,maxf(2.0,bounds.size.z))
            overlay = MeshInstance3D.new()
            overlay.name = "WinterSnowOverlay"
            overlay.mesh = snow_mesh
            var mat := StandardMaterial3D.new()
            mat.albedo_color = Color(0.82,0.9,0.96)
            mat.roughness = 0.96
            mat.uv1_triplanar = true
            overlay.material_override = mat
            surface.add_child(overlay)
            overlay.position = bounds.get_center() + Vector3(0.0,bounds.size.y*0.5+0.08,0.0)
        elif preset != Preset.SIBERIAN_WINTER and overlay:
            overlay.queue_free()
