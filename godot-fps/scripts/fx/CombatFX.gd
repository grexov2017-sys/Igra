extends Node3D
class_name BlackTideCombatFX

var _rng := RandomNumberGenerator.new()
var _impact_material: StandardMaterial3D
var _dust_material: StandardMaterial3D
var _spark_material: StandardMaterial3D
var _impact_marks: Array[Node3D] = []
var _max_impact_marks := 64
var _live_casings := 0
var _max_live_casings := 28
var _live_destruction_shards := 0
var _max_live_destruction_shards := 36

func _ready() -> void:
    _rng.randomize()
    _impact_material = _make_material(Color("#d4a36a"), 0.0, 0.88)
    _dust_material = _make_material(Color("#8c9697"), 0.0, 1.0)
    _spark_material = _make_material(Color("#ffb34e"), 0.15, 0.35, true)

func spawn_impact(position: Vector3, normal: Vector3 = Vector3.UP, surface: String = "concrete") -> void:
    var effect := _particle_burst(12 if surface == "metal" else 8, 0.42, 0.8 if surface == "metal" else 0.42, _spark_material if surface == "metal" else _impact_material)
    effect.name = "Impact_" + surface
    _set_effect_surface_transform(effect, position, normal)
    effect.process_material = _particle_material(1.2, 4.0 if surface == "metal" else 1.8)
    _schedule_free(effect, 1.4)
    _spawn_impact_mark(position, normal, surface)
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
    _spawn_casing(position, direction)
    flash.scale = Vector3(1.0, 0.65, 1.8)
    var tween := create_tween()
    tween.tween_property(flash, "scale", Vector3(0.05, 0.05, 0.05), 0.075)
    tween.parallel().tween_property(light, "light_energy", 0.0, 0.09)
    tween.tween_callback(flash.queue_free)
    tween.tween_callback(light.queue_free)

func spawn_destruction(position: Vector3, dimensions: Vector3, material: Material = null) -> void:
    var debris_material := material if material != null else _dust_material
    var budget := clampf(float(get_meta("particle_budget", 1.0)), 0.2, 1.0)
    var requested := maxi(1, int(round(9.0 * budget)))
    var available := maxi(0, _max_live_destruction_shards - _live_destruction_shards)
    var shard_count := mini(requested, available)
    for index in range(shard_count):
        var shard := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(_rng.randf_range(0.07, 0.2), _rng.randf_range(0.06, 0.18), _rng.randf_range(0.07, 0.22))
        shard.mesh = mesh
        shard.material_override = debris_material
        shard.position = position + Vector3(_rng.randf_range(-dimensions.x * 0.3, dimensions.x * 0.3), _rng.randf_range(0.0, dimensions.y * 0.5), _rng.randf_range(-dimensions.z * 0.3, dimensions.z * 0.3))
        add_child(shard)
        _live_destruction_shards += 1
        var target := shard.position + Vector3(_rng.randf_range(-1.4, 1.4), _rng.randf_range(0.15, 1.8), _rng.randf_range(-1.4, 1.4))
        var tween := create_tween()
        tween.tween_property(shard, "position", target, _rng.randf_range(0.28, 0.55)).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
        tween.parallel().tween_property(shard, "rotation", Vector3(_rng.randf_range(-3,3), _rng.randf_range(-3,3), _rng.randf_range(-3,3)), 0.5)
        tween.tween_property(shard, "scale", Vector3.ZERO, 0.35)
        tween.tween_callback(func():
            if is_instance_valid(shard):
                shard.queue_free()
            _live_destruction_shards = maxi(0, _live_destruction_shards - 1)
        )
    if shard_count > 0:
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
    # Add particles before assigning global transforms or calling Node3D look_at().
    add_child(particles)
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
    if node.get_parent() != self:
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


func _set_effect_surface_transform(node: Node3D, world_position: Vector3, world_normal: Vector3) -> void:
    var normal := world_normal.normalized()
    if normal.length_squared() < 0.0001:
        normal = Vector3.UP
    var up := Vector3.UP if absf(normal.dot(Vector3.UP)) < 0.95 else Vector3.FORWARD
    if is_inside_tree():
        node.global_position = world_position
        var local_normal := global_basis.inverse() * normal
        var local_up := global_basis.inverse() * up
        node.basis = Basis.looking_at(local_normal, local_up)
    else:
        # Keep construction safe for off-tree preview/test instances; local
        # transforms are valid before the parent enters the SceneTree.
        node.position = world_position
        node.basis = Basis.looking_at(normal, up)

func _spawn_impact_mark(at: Vector3, normal: Vector3, surface: String) -> void:
    var mark := MeshInstance3D.new()
    mark.name = "PersistentBulletMark"
    var disc := PlaneMesh.new()
    disc.size = Vector2(0.11,0.11) if surface == "metal" else Vector2(0.16,0.16)
    mark.mesh = disc
    var material := StandardMaterial3D.new()
    material.albedo_color = Color("#171B1D") if surface != "metal" else Color("#4A3B2C")
    material.roughness = 0.96
    material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    mark.material_override = material
    add_child(mark)
    _set_effect_surface_transform(mark, at + normal.normalized() * 0.012, normal)
    _impact_marks.append(mark)
    var decal_budget := clampf(float(get_meta("decal_budget", 1.0)), 0.2, 1.0)
    var active_limit := maxi(12, int(round(float(_max_impact_marks) * decal_budget)))
    while _impact_marks.size() > active_limit:
        var oldest: Node3D = _impact_marks.pop_front()
        if is_instance_valid(oldest):
            oldest.queue_free()

func _spawn_casing(at: Vector3, forward: Vector3) -> void:
    if _live_casings >= _max_live_casings:
        return
    var casing := RigidBody3D.new()
    casing.name = "SpentBrassCasing"
    casing.mass = 0.012
    casing.gravity_scale = 1.0
    var mesh := MeshInstance3D.new()
    var cylinder := CylinderMesh.new()
    cylinder.top_radius = 0.014
    cylinder.bottom_radius = 0.014
    cylinder.height = 0.055
    mesh.mesh = cylinder
    mesh.material_override = _make_material(Color("#B98A3C"),0.72,0.28)
    casing.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := CylinderShape3D.new()
    shape.radius = 0.014
    shape.height = 0.055
    collision.shape = shape
    casing.add_child(collision)
    add_child(casing)
    casing.global_position = at + Vector3(0.08,0.02,0)
    casing.apply_central_impulse(Vector3(0.9,1.3,0.2) + forward.cross(Vector3.UP)*0.45)
    _live_casings += 1
    get_tree().create_timer(7.0).timeout.connect(func():
        if is_instance_valid(casing):
            casing.queue_free()
        _live_casings = maxi(0,_live_casings-1)
    )
