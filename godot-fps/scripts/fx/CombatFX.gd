extends Node3D
class_name BlackTideCombatFX

var _rng := RandomNumberGenerator.new()
var _impact_material: StandardMaterial3D
var _dust_material: StandardMaterial3D
var _spark_material: StandardMaterial3D

func _ready() -> void:
    _rng.randomize()
    _impact_material = _make_material(Color("#d4a36a"), 0.0, 0.88)
    _dust_material = _make_material(Color("#8c9697"), 0.0, 1.0)
    _spark_material = _make_material(Color("#ffb34e"), 0.15, 0.35, true)

func spawn_impact(position: Vector3, normal: Vector3 = Vector3.UP, surface: String = "concrete") -> void:
    var effect := _particle_burst(12 if surface == "metal" else 8, 0.42, 0.8 if surface == "metal" else 0.42, _spark_material if surface == "metal" else _impact_material)
    effect.name = "Impact_" + surface
    effect.global_position = position
    effect.look_at(position + normal, Vector3.UP if absf(normal.dot(Vector3.UP)) < 0.95 else Vector3.FORWARD)
    effect.process_material = _particle_material(1.2, 4.0 if surface == "metal" else 1.8)
    _schedule_free(effect, 1.4)
    _play_impact_sound(surface)

func spawn_dust(position: Vector3, radius: float = 1.0) -> void:
    var effect := _particle_burst(22, 1.2, 0.65, _dust_material)
    effect.name = "CoverDust"
    effect.global_position = position
    effect.process_material = _particle_material(radius * 0.35, radius * 1.2)
    _schedule_free(effect, 2.4)

func spawn_muzzle(position: Vector3, forward: Vector3 = Vector3.FORWARD) -> void:
    var flash := MeshInstance3D.new()
    var sphere := SphereMesh.new()
    sphere.radius = 0.13
    sphere.height = 0.26
    sphere.radial_segments = 12
    sphere.rings = 6
    flash.mesh = sphere
    flash.material_override = _spark_material
    add_child(flash)
    flash.global_position = position
    var light := OmniLight3D.new()
    light.light_color = Color("#ffb45c")
    light.light_energy = 2.8
    light.omni_range = 3.8
    light.position = position
    add_child(light)
    light.global_position = position
    var direction := forward.normalized()
    flash.position += direction * 0.08
    flash.scale = Vector3(1.0, 0.65, 1.8)
    var tween := create_tween()
    tween.tween_property(flash, "scale", Vector3(0.05, 0.05, 0.05), 0.075)
    tween.parallel().tween_property(light, "light_energy", 0.0, 0.09)
    tween.tween_callback(flash.queue_free)
    tween.tween_callback(light.queue_free)

func spawn_destruction(position: Vector3, dimensions: Vector3, material: Material = null) -> void:
    var debris_material := material if material != null else _dust_material
    for index in range(9):
        var shard := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(_rng.randf_range(0.07, 0.2), _rng.randf_range(0.06, 0.18), _rng.randf_range(0.07, 0.22))
        shard.mesh = mesh
        shard.material_override = debris_material
        shard.position = position + Vector3(_rng.randf_range(-dimensions.x * 0.3, dimensions.x * 0.3), _rng.randf_range(0.0, dimensions.y * 0.5), _rng.randf_range(-dimensions.z * 0.3, dimensions.z * 0.3))
        add_child(shard)
        var target := shard.position + Vector3(_rng.randf_range(-1.4, 1.4), _rng.randf_range(0.15, 1.8), _rng.randf_range(-1.4, 1.4))
        var tween := create_tween()
        tween.tween_property(shard, "position", target, _rng.randf_range(0.28, 0.55)).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
        tween.parallel().tween_property(shard, "rotation", Vector3(_rng.randf_range(-3,3), _rng.randf_range(-3,3), _rng.randf_range(-3,3)), 0.5)
        tween.tween_property(shard, "scale", Vector3.ZERO, 0.35)
        tween.tween_callback(shard.queue_free)
    spawn_dust(position, maxf(dimensions.length() * 0.18, 0.8))
    _play_impact_sound("debris")

func _particle_burst(amount: int, lifetime: float, speed: float, material: Material) -> GPUParticles3D:
    var particles := GPUParticles3D.new()
    var budget := clampf(float(get_meta("particle_budget", 1.0)), 0.2, 1.0)
    particles.amount = maxi(1, int(round(float(amount) * budget)))
    particles.one_shot = true
    particles.explosiveness = 0.94
    particles.lifetime = lifetime
    var mesh := SphereMesh.new()
    mesh.radius = 0.035
    mesh.height = 0.07
    mesh.radial_segments = 6
    mesh.rings = 3
    mesh.material = material
    particles.draw_pass_1 = mesh
    particles.emitting = true
    return particles

func _particle_material(min_speed: float, max_speed: float) -> ParticleProcessMaterial:
    var process := ParticleProcessMaterial.new()
    process.direction = Vector3(0, 0.5, 1)
    process.spread = 180.0
    process.initial_velocity_min = min_speed
    process.initial_velocity_max = max_speed
    process.gravity = Vector3(0, -3.2, 0)
    process.scale_min = 0.45
    process.scale_max = 1.25
    process.color = Color.WHITE
    return process

func _make_material(color: Color, metallic: float, roughness: float, glow: bool = false) -> StandardMaterial3D:
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = metallic
    material.roughness = roughness
    if glow:
        material.emission_enabled = true
        material.emission = color
        material.emission_energy_multiplier = 2.0
    return material

func _schedule_free(node: Node, seconds: float) -> void:
    add_child(node)
    get_tree().create_timer(seconds).timeout.connect(node.queue_free)

func _play_impact_sound(surface: String) -> void:
    var player := AudioStreamPlayer3D.new()
    var stream := AudioStreamGenerator.new()
    stream.mix_rate = 22050.0
    stream.buffer_length = 0.16
    player.stream = stream
    player.volume_db = -13.0
    add_child(player)
    player.play()
    var playback := player.get_stream_playback() as AudioStreamGeneratorPlayback
    if playback == null:
        player.queue_free()
        return
    var samples := PackedVector2Array()
    var count := 2205
    var tone := 165.0 if surface == "metal" else (92.0 if surface == "debris" else 118.0)
    for index in range(count):
        var t := float(index) / stream.mix_rate
        var envelope := exp(-t * (24.0 if surface == "metal" else 17.0))
        var grit := _rng.randf_range(-1.0, 1.0) * 0.22
        var value := (sin(TAU * tone * t) * 0.58 + grit) * envelope * 0.32
        samples.append(Vector2(value, value))
    playback.push_buffer(samples)
    get_tree().create_timer(0.24).timeout.connect(player.queue_free)
